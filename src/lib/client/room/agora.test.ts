// The driver's own rules against stand-ins for both SDKs. This proves nothing
// about Agora's servers or about how the real SDKs behave; see docs/AGORA.md.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RoomMember, RoomMessage, RoomState } from "@/lib/types";
import { splitMessage } from "./agora-parts";

type Handler = (event: unknown) => void;
const net = vi.hoisted(() => ({
  log: [] as string[],
  published: [] as string[],
  handlers: new Map<string, (event: never) => void>(),
  rtc: new Map<string, (...args: never[]) => void>(),
  made: 0,
  hold: null as Promise<void> | null,
  loginError: null as unknown,
  rtcError: null as unknown,
  micError: null as unknown,
}));

vi.mock("agora-rtm", () => ({
  default: {
    RTM: class {
      constructor() {
        // As the real one: a second client for the same id is refused.
        if (++net.made > 1) throw { errorCode: -10027, reason: "in use" };
      }
      addEventListener = (name: string, fn: Handler) => void net.handlers.set(name, fn);
      removeEventListener = (name: string) => void net.handlers.delete(name);
      login = async () => {
        net.log.push("login");
        if (net.loginError) throw net.loginError;
      };
      subscribe = async () => void net.log.push("subscribe");
      logout = async () => void net.log.push("logout");
      publish = async (_channel: string, text: string) => {
        await net.hold;
        net.published.push(text);
      };
    },
  },
}));
vi.mock("agora-rtc-sdk-ng", () => ({
  default: {
    checkSystemRequirements: () => true,
    setLogLevel: () => {},
    createMicrophoneAudioTrack: async () => {
      if (net.micError) throw net.micError;
      return { on: () => {}, close: () => net.log.push("track closed") };
    },
    createClient: () => ({
      on: (name: string, fn: Handler) => void net.rtc.set(name, fn),
      removeAllListeners: () => {},
      enableAudioVolumeIndicator: () => {},
      join: async () => {
        if (net.rtcError) throw net.rtcError;
      },
      leave: async () => {},
      publish: async () => void net.log.push("mic published"),
      unpublish: async () => {},
      remoteUsers: [],
    }),
  },
}));

import { createAgoraTransport } from "./agora";

const an: RoomMember = { id: "an", name: "An", role: "student" };
const state = (rev: number) => ({ t: "state", state: { rev } as RoomState }) satisfies RoomMessage;
const revs = () => net.published.map((p) => JSON.parse(p.split("|").slice(3).join("|"))).map((m) => m.state?.rev ?? m.t);
const deliver = (publisher: string, msg: RoomMessage) => {
  for (const message of splitMessage("m", JSON.stringify(msg))) {
    net.handlers.get("message")!({ channelName: "room-R1", publisher, message } as never);
  }
};
const presence = (event: object) => net.handlers.get("presence")!({ channelName: "room-R1", ...event } as never);

beforeEach(() => {
  delete (globalThis as { __cavangAgora?: unknown }).__cavangAgora;
  Object.assign(net, { log: [], published: [], made: 0, hold: null, loginError: null, rtcError: null, micError: null });
  net.handlers.clear();
  net.rtc.clear();
  vi.stubGlobal("fetch", async () => Response.json({ ok: true, appId: "app", rtcToken: "r", rtmToken: "m" }));
});

describe("createAgoraTransport", () => {
  it("lets leave win over an unfinished join, and can join again with the one client Agora allows", async () => {
    const t = createAgoraTransport();
    const first = t.join("R1", an);
    const left = t.leave();
    const second = t.join("R1", an);
    await expect(first).rejects.toMatchObject({ code: "left" });
    await left;
    await second;
    await t.leave();
    await t.join("R1", an);
    expect(net.made).toBe(1);
    expect(net.log).toEqual(["login", "subscribe", "logout", "login", "subscribe"]);
    expect(t.status.getSnapshot().messages).toBe("connected");
  });

  it("sends only the newest waiting state, and the bye before logging out", async () => {
    const t = createAgoraTransport();
    await t.join("R1", an);
    let release = () => {};
    net.hold = new Promise((resolve) => (release = resolve));
    for (const rev of [1, 2, 3]) t.send(state(rev));
    t.send({ t: "bye", memberId: "an" });
    const left = t.leave();
    release();
    await left;
    expect(revs()).toEqual([1, 3, "bye"]);
    expect(net.log.at(-1)).toBe("logout");
  });

  it("never hands back my own words, nor words in another member's name", async () => {
    const t = createAgoraTransport();
    const got: string[] = [];
    t.onMessage((m) => got.push(m.t));
    await t.join("R1", an);
    deliver("an", { t: "speaking", memberId: "an", on: true });
    deliver("binh", { t: "bye", memberId: "chi" });
    deliver("binh", { t: "speaking", memberId: "binh", on: true });
    expect(got).toEqual(["speaking"]);
  });

  it("reports peers only once the full list is known, and keeps one who just wrote", async () => {
    const t = createAgoraTransport();
    const seen: string[][] = [];
    t.onPeers!((ids) => seen.push(ids));
    await t.join("R1", an);
    deliver("chi", { t: "hello", member: { id: "chi", name: "Chi", role: "student" } });
    expect(seen).toEqual([]);
    presence({ eventType: "SNAPSHOT", snapshot: [{ userId: "an" }, { userId: "binh" }] });
    presence({ eventType: "REMOTE_LEAVE", publisher: "binh" });
    expect(seen).toEqual([["binh", "chi"], ["chi"]]);
  });

  it("keeps messages going when the microphone is blocked", async () => {
    net.micError = { code: "PERMISSION_DENIED" };
    const t = createAgoraTransport({ micOnJoin: true });
    await t.join("R1", an);
    await vi.waitFor(() => expect(t.status.getSnapshot().mic).toBe("failed"));
    expect(t.status.getSnapshot()).toMatchObject({ messages: "connected", voice: "connected", micError: { code: "mic_blocked" } });
    t.send({ t: "hello", member: an });
    await vi.waitFor(() => expect(revs()).toEqual(["hello"]));
  });

  it("says that voices are not connected when only they fail", async () => {
    net.rtcError = { code: "CAN_NOT_GET_GATEWAY_SERVER", message: "invalid token" };
    const t = createAgoraTransport();
    await t.join("R1", an);
    await vi.waitFor(() => expect(t.status.getSnapshot().voice).toBe("failed"));
    expect(t.status.getSnapshot()).toMatchObject({ messages: "connected", voiceError: { code: "voice_failed" } });
  });

  it("shows who speaks, and publishes the microphone when asked", async () => {
    const t = createAgoraTransport();
    await t.join("R1", an);
    await vi.waitFor(() => expect(t.status.getSnapshot().voice).toBe("connected"));
    await t.setMic(true);
    expect(t.status.getSnapshot().mic).toBe("on");
    net.rtc.get("volume-indicator")!([{ uid: "an", level: 5 }, { uid: "binh", level: 80 }] as never);
    expect(t.status.getSnapshot().speakingIds).toEqual(["binh"]);
    await t.leave();
    expect(net.log).toContain("track closed");
    expect(t.status.getSnapshot()).toMatchObject({ messages: "off", voice: "off", mic: "off", speakingIds: [] });
  });

  it("rejects the join with a code when the server has no App ID or Agora refuses the token", async () => {
    net.loginError = { errorCode: -10005, reason: "Invalid token." };
    const t = createAgoraTransport();
    await expect(t.join("R1", an)).rejects.toMatchObject({ code: "token_refused" });
    expect(t.status.getSnapshot()).toMatchObject({ messages: "failed", messagesError: { code: "token_refused" } });
    vi.stubGlobal("fetch", async () => Response.json({ ok: false, code: "not_found", message: "not set up" }, { status: 404 }));
    await expect(t.join("R1", an)).rejects.toMatchObject({ code: "not_configured", message: "not set up" });
  });

  it("sends the newest state again after a lost connection", async () => {
    const t = createAgoraTransport();
    await t.join("R1", an);
    t.send(state(7));
    await vi.waitFor(() => expect(revs()).toEqual([7]));
    net.handlers.get("linkState")!({ currentState: "DISCONNECTED" } as never);
    expect(t.status.getSnapshot().messages).toBe("reconnecting");
    net.handlers.get("linkState")!({ currentState: "CONNECTED", unrestoredChannels: [] } as never);
    await vi.waitFor(() => expect(revs()).toEqual([7, 7]));
  });
});
