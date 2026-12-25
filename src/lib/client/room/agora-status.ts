// What a screen can know about an Agora room beyond the messages: is each half
// (messages, voices) really connected, is the microphone on, who is speaking.
import { Store } from "../store";

export type AgoraErrorCode =
  | "not_configured" // no App ID on the server
  | "token_failed" // our own server gave no token (offline, rate limit, ...)
  | "token_refused" // Agora did not accept the token, or it ran out
  | "bad_room" // room or member id has characters Agora does not take
  | "sdk_failed" // the SDK did not load, or this browser cannot run it
  | "join_failed" // Signaling login or subscribe failed: no messages
  | "same_member" // the same member id joined somewhere else
  | "connection_lost" // messages stopped after joining
  | "send_failed" // the last message did not go out
  | "voice_failed" // voices are not connected; messages may still be
  | "mic_blocked" // the person or the browser said no
  | "mic_missing"
  | "mic_failed" // busy, unplugged, ...
  | "left"; // leave() or a newer join() overtook this join

export class AgoraRoomError extends Error {
  constructor(
    readonly code: AgoraErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AgoraRoomError";
  }
}

export type Link = "off" | "connecting" | "connected" | "reconnecting" | "failed";

export interface AgoraStatus {
  messages: Link;
  messagesError: AgoraRoomError | null;
  voice: Link;
  /** May be set while voice is "connected": then one member could not be heard. */
  voiceError: AgoraRoomError | null;
  mic: "off" | "starting" | "on" | "failed";
  micError: AgoraRoomError | null;
  /** Member ids heard over the voice channel, own id included. Updated every two seconds by the SDK. */
  speakingIds: string[];
  /** The browser holds back sound until a click: show a button that calls resumePlayback(). */
  playbackBlocked: boolean;
}

export const VOICE_OFF = {
  voice: "off",
  voiceError: null,
  mic: "off",
  micError: null,
  speakingIds: [],
  playbackBlocked: false,
} satisfies Partial<AgoraStatus>;

export class StatusStore extends Store<AgoraStatus> {
  constructor() {
    super({ messages: "off", messagesError: null, ...VOICE_OFF });
  }

  patch(change: Partial<AgoraStatus>): void {
    this.set({ ...this.getSnapshot(), ...change });
  }
}

/** Text for a person or a bug report from whatever an SDK threw. */
export function describe(cause: unknown): string {
  if (typeof cause === "object" && cause !== null) {
    const { code, errorCode, reason, message } = cause as Record<string, unknown>;
    const text = [errorCode ?? code, reason ?? message].filter((part) => part !== undefined && part !== "").join(": ");
    if (text) return text;
  }
  return String(cause);
}
