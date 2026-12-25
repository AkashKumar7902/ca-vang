// The voices of a room over Agora RTC. Never throws at its caller: a class must
// be able to go on by text, so every failure lands in the status instead.
//
// The RTC user id is the member id itself, a string. Agora recommends numbers,
// but a number would need a second table from numbers to members (or a hash that
// can collide) just to show who is speaking. The price is Agora's rule that ALL
// users of a channel use the same type, so nothing may join with a number.
import type { IAgoraRTC, IAgoraRTCClient, IMicrophoneAudioTrack } from "agora-rtc-sdk-ng";
import { AgoraRoomError, describe, VOICE_OFF, type StatusStore } from "./agora-status";

/** The SDK's own documentation: "Usually a user with volume above 60 is a speaking user" (0 to 100). */
const SPEAKING_LEVEL = 60;
/** AgoraRTC log level 2 is warnings and errors; the default prints everything. */
const LOG_WARNINGS = 2;

function micError(cause: unknown): AgoraRoomError {
  const code = (cause as { code?: unknown } | null)?.code;
  if (code === "PERMISSION_DENIED") return new AgoraRoomError("mic_blocked", "The microphone is blocked in this browser.");
  if (code === "WEB_SECURITY_RESTRICT") return new AgoraRoomError("mic_blocked", "The microphone needs a secure (https) page.");
  if (code === "DEVICE_NOT_FOUND") return new AgoraRoomError("mic_missing", "No microphone was found.");
  return new AgoraRoomError("mic_failed", `The microphone could not be used (${describe(cause)}).`);
}

export class Voice {
  private sdk: IAgoraRTC | null = null;
  private client: IAgoraRTCClient | null = null;
  private track: IMicrophoneAudioTrack | null = null;
  private joined = false;
  private closed = false;
  private micTurn: Promise<void> = Promise.resolve();

  constructor(
    private readonly status: StatusStore,
    private micWanted: boolean,
    private readonly tokenEnding: () => void,
  ) {}

  async open(appId: string, channel: string, token: string | null, memberId: string): Promise<void> {
    this.patch({ ...VOICE_OFF, voice: "connecting", mic: this.micWanted ? "starting" : "off" });
    try {
      const { default: AgoraRTC } = await import("agora-rtc-sdk-ng");
      if (this.closed) return;
      if (!AgoraRTC.checkSystemRequirements()) throw new Error("this browser is not supported");
      this.sdk = AgoraRTC;
      AgoraRTC.setLogLevel(LOG_WARNINGS);
      AgoraRTC.onAutoplayFailed = () => this.patch({ playbackBlocked: true });
      const client = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });
      this.client = client;
      this.listen(client);
      client.enableAudioVolumeIndicator();
      await client.join(appId, channel, token, memberId);
      if (this.closed) return;
      this.joined = true;
      this.patch({ voice: "connected" });
    } catch (cause) {
      this.fail(`Voices are not connected (${describe(cause)}).`);
      return;
    }
    await this.setMic(this.micWanted);
  }

  /** Remembers the wish while still connecting. Resolves when done; look at the status for the outcome. */
  setMic(on: boolean): Promise<void> {
    this.micWanted = on;
    // One at a time: a quick on-off-on must end as "on".
    this.micTurn = this.micTurn.then(() => this.applyMic());
    return this.micTurn;
  }

  /** Call from a click. */
  resumePlayback(): void {
    for (const user of this.client?.remoteUsers ?? []) user.audioTrack?.play();
    this.patch({ playbackBlocked: false });
  }

  async renew(token: string): Promise<void> {
    if (this.joined) await this.client?.renewToken(token);
  }

  async close(): Promise<void> {
    this.closed = true;
    this.joined = false;
    if (this.sdk) this.sdk.onAutoplayFailed = undefined;
    this.dropTrack();
    // Also ends a join still under way; its error is ignored because closed is set.
    await this.client?.leave().catch(() => {});
    this.client?.removeAllListeners();
  }

  private listen(client: IAgoraRTCClient): void {
    client.on("user-published", async (user, mediaType) => {
      if (mediaType !== "audio") return;
      try {
        const track = await client.subscribe(user, "audio");
        if (!this.closed) track.play();
      } catch (cause) {
        this.patch({ voiceError: new AgoraRoomError("voice_failed", `One member cannot be heard (${describe(cause)}).`) });
      }
    });
    client.on("volume-indicator", (volumes) => {
      const ids = volumes.filter((v) => v.level > SPEAKING_LEVEL).map((v) => String(v.uid));
      const before = this.status.getSnapshot().speakingIds;
      if (ids.length !== before.length || ids.some((id) => !before.includes(id))) this.patch({ speakingIds: ids });
    });
    client.on("connection-state-change", (now, _before, reason) => {
      if (!this.joined) return; // open() reports the first connection
      if (now === "CONNECTED") this.patch({ voice: "connected" });
      if (now === "RECONNECTING") this.patch({ voice: "reconnecting", speakingIds: [] });
      if (now === "DISCONNECTED") this.fail(`Voices were disconnected (${reason ?? "no reason given"}).`);
    });
    client.on("token-privilege-will-expire", () => this.tokenEnding());
    client.on("token-privilege-did-expire", () => this.fail("Voices were disconnected: the pass for this room ran out."));
  }

  private async applyMic(): Promise<void> {
    if (this.closed || this.micWanted === (this.track !== null)) return;
    const { client, sdk } = this;
    if (!this.joined || !client || !sdk) {
      const { voice, voiceError } = this.status.getSnapshot();
      if (voice === "failed") this.patch({ mic: this.micWanted ? "failed" : "off", micError: this.micWanted ? voiceError : null });
      else this.patch({ mic: this.micWanted ? "starting" : "off", micError: null }); // open() comes back here
      return;
    }
    if (!this.micWanted) {
      const track = this.track!;
      this.track = null;
      await client.unpublish(track).catch(() => {});
      track.close(); // also puts out the browser's recording light
      this.patch({ mic: "off", micError: null });
      return;
    }
    this.patch({ mic: "starting", micError: null });
    let track: IMicrophoneAudioTrack | null = null;
    try {
      // Echo cancelling matters: speech recognition listens in the same room as the loudspeaker.
      track = await sdk.createMicrophoneAudioTrack({ encoderConfig: "speech_standard", AEC: true, ANS: true, AGC: true });
      // The permission question can stay open for minutes; the person may be gone by now.
      if (!this.closed && this.joined && this.micWanted) await client.publish(track);
      if (this.closed || !this.joined || !this.micWanted) {
        track.close();
        this.patch({ mic: "off" });
        return;
      }
    } catch (cause) {
      track?.close();
      this.micWanted = false;
      this.patch({ mic: "failed", micError: micError(cause) });
      return;
    }
    this.track = track;
    track.on("track-ended", () => {
      if (this.track !== track) return;
      this.micWanted = false;
      this.track = null;
      void client.unpublish(track).catch(() => {});
      track.close();
      this.patch({ mic: "failed", micError: new AgoraRoomError("mic_failed", "The microphone was unplugged or taken away.") });
    });
    this.patch({ mic: "on" });
  }

  private dropTrack(): void {
    const track = this.track;
    this.track = null;
    track?.close();
  }

  private fail(message: string): void {
    if (this.closed) return;
    this.joined = false;
    this.dropTrack();
    const error = new AgoraRoomError("voice_failed", message);
    const mic = this.micWanted ? { mic: "failed" as const, micError: error } : { mic: "off" as const, micError: null };
    this.patch({ ...VOICE_OFF, voice: "failed", voiceError: error, ...mic });
  }

  private patch(change: Parameters<StatusStore["patch"]>[0]): void {
    if (!this.closed) this.status.patch(change);
  }
}
