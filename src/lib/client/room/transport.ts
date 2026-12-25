// What a live room needs from a network. Drivers: broadcast.ts (tabs of one
// browser), agora.ts (words and room messages over Agora Signaling, voice over Agora RTC).
//
// Rules for a driver:
// - Making one touches no browser API, so it can be made while rendering:
//     const [transport] = useState(() => createBroadcastTransport());
// - React may call join, leave, join in quick succession. Apply them in that
//   order; a leave during an unfinished join must win over it.
// - Never hand a member their own messages back.
// - Only carry messages. The hooks send "hello" and "bye" themselves.
// - A lost "say" is sent again by the guest, and repeats are ignored by the host.
// - A "state" message carries the whole lesson and transcript: tens of kilobytes.
//   Split it if the network has a smaller limit.
import type { RoomMember, RoomMessage } from "@/lib/types";

export type Unsubscribe = () => void;

export interface RoomTransport {
  join(roomId: string, member: RoomMember): Promise<void>;
  leave(): Promise<void>;
  /** Drops the message when not joined. */
  send(msg: RoomMessage): void;
  onMessage(cb: (msg: RoomMessage) => void): Unsubscribe;
  /** Optional: ids of the OTHER members present, at every change. */
  onPeers?(cb: (memberIds: string[]) => void): Unsubscribe;
}
