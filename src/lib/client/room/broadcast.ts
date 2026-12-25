// LOCAL TRIAL ONLY: a room between tabs of one browser on one computer.
// Screens must say so ("trial room, this browser only").
import type { RoomMessage } from "@/lib/types";
import type { RoomTransport } from "./transport";

export function createBroadcastTransport(): RoomTransport {
  const listeners = new Set<(msg: RoomMessage) => void>();
  let channel: BroadcastChannel | null = null;

  return {
    async join(roomId) {
      if (typeof BroadcastChannel === "undefined") throw new Error("This browser cannot open a trial room.");
      channel?.close();
      channel = new BroadcastChannel(`cavang-room-${roomId}`);
      channel.onmessage = (event: MessageEvent<RoomMessage>) => {
        for (const listener of [...listeners]) listener(event.data);
      };
    },
    async leave() {
      channel?.close();
      channel = null;
    },
    send(msg) {
      channel?.postMessage(msg);
    },
    onMessage(cb) {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
  };
}
