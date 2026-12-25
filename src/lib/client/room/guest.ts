"use client";
// A student's tab in a live room. Speech is recognised on this device; only the
// text goes to the teacher's tab. roomId is the lesson id.
//
//   const room = useRoomGuest(lessonId, transport, { id: myId, name: "An", role: "student" });
//   if (!room.state) return <WaitingForTeacher error={room.joinError} />;
//   useSpeech({ lang, onInterim: room.interim, onFinal: (t) => room.say(t, "voice") });
//
// say() returns false when the room is not taking words (lobby, or already marked).
// unconfirmed: my words the teacher's tab has not confirmed; they are sent again
// a few times by themselves. Keep my id the same across reloads.
import { useMemo, useSyncExternalStore } from "react";
import type { RoomMember, Utterance } from "@/lib/types";
import { randomId } from "../ids";
import { realClock } from "../timers";
import { useConnection, type Connection, type Side } from "./connect";
import { GuestCore, type GuestSnapshot } from "./guest-core";
import type { RoomTransport } from "./transport";

export interface RoomGuest extends GuestSnapshot, Connection {
  say(text: string, via: Utterance["via"]): boolean;
  interim(text: string): void;
}

export function useRoomGuest(roomId: string, transport: RoomTransport | null, me: RoomMember): RoomGuest {
  const core = useMemo(
    () => new GuestCore(me, { clock: realClock, newId: randomId }),
    // By value, and a new room starts from nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roomId, me.id, me.name],
  );
  const side = useMemo<Side>(
    () => ({
      receive: core.receive,
      joined: core.hello,
      begin(send) {
        core.begin(send);
        return () => core.stop();
      },
    }),
    [core],
  );
  const connection = useConnection(roomId, transport, me, side);
  const snapshot = useSyncExternalStore(core.subscribe, core.getSnapshot, core.getSnapshot);
  const actions = useMemo(
    () => ({
      say: (text: string, via: Utterance["via"]) => core.say(text, via),
      interim: (text: string) => core.interim(text),
    }),
    [core],
  );
  return { ...snapshot, ...connection, ...actions };
}
