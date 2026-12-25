// A live room between devices: messages over Agora Signaling (package agora-rtm,
// the 2.x API), voices over Agora RTC (agora-voice.ts).
//
//   const [transport] = useState(() => createAgoraTransport());
//   const room = useRoomGuest(lessonId, transport, me);   // as with broadcast.ts
//   const { voice, voiceError, mic, micError, speakingIds } =
//     useSyncExternalStore(transport.status.subscribe, transport.status.getSnapshot, transport.status.getSnapshot);
//   <button onClick={() => transport.setMic(true)}>
//
// join() resolves when MESSAGES flow and rejects with an AgoraRoomError when they
// cannot. Voices connect right after and never fail the join: the screen must
// read status.voice and say "voices are not connected" when it is "failed".
//
// The SDKs touch `window` when they load, and a transport is made while
// rendering (also on the server), so they are loaded inside join().
import type { RTMClient, RTMEvents } from "agora-rtm";
import type { RoomMember, RoomMessage } from "@/lib/types";
import { getAgoraToken, isRouteError } from "../api";
import { Outbox } from "./agora-outbox";
import { Reassembler } from "./agora-parts";
import { AgoraRoomError, describe, StatusStore, VOICE_OFF, type AgoraStatus } from "./agora-status";
import { Voice } from "./agora-voice";
import type { RoomTransport } from "./transport";

export { AgoraRoomError, type AgoraErrorCode, type AgoraStatus } from "./agora-status";

export interface AgoraTransport extends RoomTransport {
  /** For useSyncExternalStore. */
  readonly status: { getSnapshot(): AgoraStatus; subscribe(listener: () => void): () => void };
  /** Speak, or stop. May be called before joining. Never rejects: read status.mic and status.micError. */
  setMic(on: boolean): Promise<void>;
  /** Call from a click when status.playbackBlocked is true. */
  resumePlayback(): void;
}

/** Both of Agora's id rules at once: Signaling takes 64 characters, not starting with "_"; RTC channels under 64 bytes. */
const MEMBER_ID = /^[A-Za-z0-9-][A-Za-z0-9_-]{0,63}$/;
const CHANNEL = /^[A-Za-z0-9-][A-Za-z0-9_-]{0,62}$/;
/** A closed laptop leaves the room after this. Agora's own default is 300. */
const PRESENCE_TIMEOUT_S = 20;
/** Someone who just wrote is here, even if Agora's presence list is a moment behind. */
const HEARD_LATELY_MS = 5_000;
const GOODBYE_MS = 1_000;
const RENEW_AGAIN_MS = 5_000;

// Shared by all transports of the page, and on globalThis so a hot reload keeps it.
// Agora allows ONE Signaling client per App ID and user id for the life of a page:
// a second `new RTM` throws -10027 even after logout (tried with 2.3.0). So clients
// are kept and logged in again, and joins and leaves of all transports take turns.
const page = globalThis as typeof globalThis & { __cavangAgora?: { clients: Map<string, RTMClient>; turn: Promise<unknown> } };
const shared = () => (page.__cavangAgora ??= { clients: new Map(), turn: Promise.resolve() });

function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const done = shared().turn.then(work);
  shared().turn = done.catch(() => {});
  return done;
}

async function signalingClient(appId: string, memberId: string): Promise<RTMClient> {
  const key = `${appId}-${memberId}`;
  const known = shared().clients.get(key);
  if (known) return known;
  const { default: AgoraRTM } = await import("agora-rtm");
  const client = new AgoraRTM.RTM(appId, memberId, { presenceTimeout: PRESENCE_TIMEOUT_S, logLevel: "warn" });
  shared().clients.set(key, client);
  return client;
}

/** Agora's Signaling error table: -10005 invalid token, -10009 expired token, -10027 / SAME_UID_LOGIN id in use. */
function joinError(cause: unknown): AgoraRoomError {
  if (cause instanceof AgoraRoomError) return cause;
  const code = (cause as { errorCode?: unknown } | null)?.errorCode;
  const why = describe(cause);
  if (code === -10005 || code === -10009) return new AgoraRoomError("token_refused", `Agora refused the pass for this room (${why}).`);
  if (code === -10027) return new AgoraRoomError("same_member", "This member is already in the room in another window.");
  if (code === -10003 || code === -10012 || code === -10015) {
    return new AgoraRoomError("join_failed", `Agora refused the connection; is Signaling enabled for this project? (${why})`);
  }
  return new AgoraRoomError("join_failed", `Could not join the room (${why}).`);
}

async function fetchTokens(channel: string, memberId: string) {
  const answer = await getAgoraToken(channel, memberId);
  if (isRouteError(answer)) throw new AgoraRoomError(answer.code === "not_found" ? "not_configured" : "token_failed", answer.message);
  return answer;
}

/** The sender is who Agora says it is, so nobody can speak or leave in another member's name. */
function honest(value: unknown, sender: string): value is RoomMessage {
  if (typeof value !== "object" || value === null) return false;
  const msg = value as Partial<Record<string, unknown>> & { t?: unknown };
  const inner = (key: string) => (msg[key] ?? {}) as Record<string, unknown>;
  switch (msg.t) {
    case "hello":
      return inner("member").id === sender && typeof inner("member").name === "string";
    case "say":
      return inner("utterance").speakerId === sender && typeof inner("utterance").text === "string";
    case "bye":
    case "speaking":
      return msg.memberId === sender;
    case "state":
      return typeof inner("state").rev === "number";
    default:
      return false;
  }
}

/** One stay in one room, from join to leave. */
class Stay {
  private client: RTMClient | null = null;
  private open = false;
  private closing = false;
  private readonly outbox: Outbox;
  private readonly parts = new Reassembler();
  /** The last hello (guest) or state (host): sent again after a lost connection, since others may have missed it. */
  private lastWord: RoomMessage | null = null;
  private present = new Set<string>();
  private presenceKnown = false;
  private heardAt = new Map<string, number>();
  private renewing: Promise<void> | null = null;
  readonly voice: Voice;

  constructor(
    private readonly channel: string,
    private readonly me: RoomMember,
    micWanted: boolean,
    private readonly status: StatusStore,
    private readonly out: { message(msg: RoomMessage): void; peers(ids: string[]): void },
  ) {
    this.voice = new Voice(status, micWanted, this.renewTokens);
    this.outbox = new Outbox(
      (part) => this.client!.publish(this.channel, part, { channelType: "MESSAGE" }),
      (cause) => {
        if (cause !== null) {
          this.patch({ messagesError: new AgoraRoomError("send_failed", `A message did not go out (${describe(cause)}).`) });
        } else if (this.status.getSnapshot().messagesError?.code === "send_failed") {
          this.patch({ messagesError: null });
        }
      },
    );
  }

  /** `wanted` turns false when leave() or another join() overtakes this one. */
  async start(wanted: () => boolean): Promise<void> {
    const check = () => {
      if (!wanted()) throw new AgoraRoomError("left", "Left before the room was open.");
    };
    const { appId, rtcToken, rtmToken } = await fetchTokens(this.channel, this.me.id);
    check();
    const client = await signalingClient(appId, this.me.id);
    check();
    this.client = client;
    client.addEventListener("message", this.onMessage);
    client.addEventListener("presence", this.onPresence);
    client.addEventListener("linkState", this.onLink);
    client.addEventListener("tokenPrivilegeWillExpire", this.renewTokens);
    await client.login(rtmToken === null ? undefined : { token: rtmToken });
    check();
    await client.subscribe(this.channel, { withMessage: true, withPresence: true });
    check();
    this.open = true;
    this.patch({ messages: "connected", messagesError: null });
    void this.voice.open(appId, this.channel, rtcToken, this.me.id);
  }

  send(msg: RoomMessage): void {
    if (!this.open || this.closing) return;
    if (msg.t === "hello" || msg.t === "state") this.lastWord = msg;
    this.outbox.push(msg);
  }

  async stop(): Promise<void> {
    this.closing = true;
    const voiceClosed = this.voice.close();
    await this.outbox.close(GOODBYE_MS);
    const client = this.client;
    if (client) {
      client.removeEventListener("message", this.onMessage);
      client.removeEventListener("presence", this.onPresence);
      client.removeEventListener("linkState", this.onLink);
      client.removeEventListener("tokenPrivilegeWillExpire", this.renewTokens);
      // Logging out also ends the subscription.
      await client.logout().catch(() => {});
    }
    await voiceClosed;
  }

  private onMessage = (event: RTMEvents.MessageEvent): void => {
    const { publisher, message } = event;
    if (this.closing || event.channelName !== this.channel || publisher === this.me.id || typeof message !== "string") return;
    const text = this.parts.add(publisher, message);
    if (text === null) return;
    let msg: unknown;
    try {
      msg = JSON.parse(text);
    } catch {
      return;
    }
    if (!honest(msg, publisher)) return;
    if (msg.t === "bye") {
      this.gone(publisher);
      this.tellPeers();
    } else {
      this.heardAt.set(publisher, Date.now());
      if (!this.present.has(publisher)) {
        this.present.add(publisher);
        this.tellPeers();
      }
    }
    this.out.message(msg);
  };

  private onPresence = (event: RTMEvents.PresenceEvent): void => {
    if (this.closing || event.channelName !== this.channel) return;
    switch (event.eventType) {
      case "SNAPSHOT": {
        const lately = [...this.heardAt].filter(([, at]) => Date.now() - at < HEARD_LATELY_MS).map(([id]) => id);
        this.present = new Set([...(event.snapshot ?? []).map((user) => user.userId), ...lately]);
        this.presenceKnown = true;
        break;
      }
      case "REMOTE_JOIN":
        this.present.add(event.publisher);
        break;
      case "REMOTE_LEAVE":
      case "REMOTE_TIMEOUT":
        this.gone(event.publisher);
        break;
      case "INTERVAL": // instead of the three above when more than about 50 people are in the room
        for (const id of event.interval?.join.users ?? []) this.present.add(id);
        for (const id of [...(event.interval?.leave.users ?? []), ...(event.interval?.timeout.users ?? [])]) this.gone(id);
        break;
      default:
        return;
    }
    this.tellPeers();
  };

  private onLink = (event: RTMEvents.LinkStateEvent): void => {
    if (!this.open || this.closing) return; // start() reports the first connection
    switch (event.currentState) {
      case "CONNECTED":
        if (this.status.getSnapshot().messages !== "connected") void this.reconnected(event.unrestoredChannels ?? []);
        return;
      case "CONNECTING":
      case "DISCONNECTED":
      case "SUSPENDED":
        return this.patch({ messages: "reconnecting" });
      case "FAILED": {
        const why = event.reasonCode;
        const error =
          why === "SAME_UID_LOGIN"
            ? new AgoraRoomError("same_member", "This member joined the room in another window.")
            : why === "TOKEN_EXPIRED" || why === "INVALID_TOKEN"
              ? new AgoraRoomError("token_refused", "The pass for this room ran out. Join again.")
              : new AgoraRoomError("connection_lost", `The room was disconnected (${event.reason || why}).`);
        return this.patch({ messages: "failed", messagesError: error });
      }
    }
  };

  private async reconnected(unrestored: string[]): Promise<void> {
    try {
      if (unrestored.includes(this.channel)) {
        await this.client!.subscribe(this.channel, { withMessage: true, withPresence: true });
      }
    } catch (cause) {
      return this.patch({ messages: "failed", messagesError: new AgoraRoomError("connection_lost", `The room was lost (${describe(cause)}).`) });
    }
    if (this.closing) return;
    this.patch({ messages: "connected", messagesError: null });
    if (this.lastWord) this.outbox.push(this.lastWord);
  }

  /** Both SDKs warn 30 seconds ahead, at about the same time; one fetch serves both. */
  private renewTokens = (): void => {
    const renew = async () => {
      const { rtcToken, rtmToken } = await fetchTokens(this.channel, this.me.id);
      if (this.closing) return;
      await Promise.all([rtmToken && this.client?.renewToken(rtmToken), rtcToken && this.voice.renew(rtcToken)]);
    };
    this.renewing ??= renew()
      .catch(() => new Promise((resolve) => setTimeout(resolve, RENEW_AGAIN_MS)).then(() => (this.closing ? undefined : renew())))
      // Not hidden: when the old token runs out, both SDKs report it and the status turns "failed".
      .catch((cause: unknown) => console.warn("[agora] could not renew the room token:", describe(cause)))
      .finally(() => {
        this.renewing = null;
      });
  };

  private gone(id: string): void {
    this.present.delete(id);
    this.heardAt.delete(id);
    this.parts.forget(id);
  }

  /** Silent until Agora has sent the full list once: a half list would throw members out of the host's room. */
  private tellPeers(): void {
    if (this.presenceKnown) this.out.peers([...this.present].filter((id) => id !== this.me.id));
  }

  private patch(change: Partial<AgoraStatus>): void {
    if (!this.closing) this.status.patch(change);
  }
}

export function createAgoraTransport(options: { micOnJoin?: boolean } = {}): AgoraTransport {
  const status = new StatusStore();
  const messageListeners = new Set<(msg: RoomMessage) => void>();
  const peerListeners = new Set<(ids: string[]) => void>();
  let stay: Stay | null = null;
  let micWanted = options.micOnJoin ?? false;
  /** Bumped by every join and leave; a join that is no longer the newest gives up. */
  let latest = 0;

  const end = async () => {
    const old = stay;
    stay = null;
    await old?.stop();
  };

  return {
    status: { getSnapshot: status.getSnapshot, subscribe: status.subscribe },

    join(roomId, member) {
      const mine = ++latest;
      return inTurn(async () => {
        await end();
        const channel = `room-${roomId}`;
        const wanted = () => mine === latest;
        if (!wanted()) throw new AgoraRoomError("left", "Left before the room was open.");
        status.patch({ messages: "connecting", messagesError: null, ...VOICE_OFF });
        try {
          if (!CHANNEL.test(channel) || !MEMBER_ID.test(member.id)) {
            throw new AgoraRoomError("bad_room", "This room or member id cannot be used with Agora.");
          }
          stay = new Stay(channel, member, micWanted, status, {
            message: (msg) => {
              for (const listener of [...messageListeners]) listener(msg);
            },
            peers: (ids) => {
              for (const listener of [...peerListeners]) listener(ids);
            },
          });
          await stay.start(wanted);
        } catch (cause) {
          await end();
          const error = wanted() ? joinError(cause) : new AgoraRoomError("left", "Left before the room was open.");
          status.patch(error.code === "left" ? { messages: "off", ...VOICE_OFF } : { messages: "failed", messagesError: error, ...VOICE_OFF });
          throw error;
        }
      });
    },

    leave() {
      latest += 1;
      return inTurn(async () => {
        await end();
        status.patch({ messages: "off", messagesError: null, ...VOICE_OFF });
      });
    },

    send(msg) {
      stay?.send(msg);
    },

    onMessage(cb) {
      messageListeners.add(cb);
      return () => {
        messageListeners.delete(cb);
      };
    },

    onPeers(cb) {
      peerListeners.add(cb);
      return () => {
        peerListeners.delete(cb);
      };
    },

    async setMic(on) {
      micWanted = on;
      await stay?.voice.setMic(on);
    },

    resumePlayback() {
      stay?.voice.resumePlayback();
    },
  };
}
