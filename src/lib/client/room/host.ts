"use client";
// The teacher's tab: the room's authority and the only caller of /api/listen.
// The room id is the lesson id.
//
//   const [transport] = useState(() => createBroadcastTransport());
//   const room = useRoomHost(lesson, transport, { id: teacherId, name: "Cô Lan", role: "teacher" });
//   room.state.members …  room.startTeaching()  await room.startQuiz()  room.finish()
//
// state.phase: "lobby" until startTeaching(); "quiz" from startQuiz() on (marks
// are in state.quiz once ready; quizRunning says it is still being marked);
// "done" after finish(); teachAgain() goes back to "teaching".
// Words count only while teaching. A reload of this tab keeps the session; a new
// tab starts an empty room. transport may be null while it is not chosen yet.
// Keep teacher.id the same across reloads.
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { beliefs as beliefsOf } from "@/lib/engine/claims";
import type { Claim, Lesson, QuizResult, RoomMember, Utterance } from "@/lib/types";
import { readJson, writeStored } from "../storage";
import { browserTeachDeps, isSavedTeach } from "../teach-browser";
import { useConnection, type Connection, type Side } from "./connect";
import { HostCore, type HostSnapshot, type SavedHost } from "./host-core";
import type { RoomTransport } from "./transport";

function isSavedHost(v: unknown): v is SavedHost {
  if (typeof v !== "object" || v === null) return false;
  const { teach, phase } = v as Partial<SavedHost>;
  return isSavedTeach(teach) && typeof phase === "string";
}

export interface RoomHost extends HostSnapshot, Connection {
  beliefs: Map<string, Claim>;
  startTeaching(): void;
  /** The teacher's own words, if they join in. */
  say(text: string, via: Utterance["via"]): void;
  interim(text: string): void;
  retry(): void;
  /** Takes a sentence off the board, before the quiz. */
  removeLine(utteranceId: string): void;
  startQuiz(): Promise<QuizResult>;
  finish(): void;
  teachAgain(): void;
  reset(): void;
}

export function useRoomHost(lesson: Lesson, transport: RoomTransport | null, teacher: RoomMember): RoomHost {
  const core = useMemo(
    () => new HostCore(lesson, teacher, browserTeachDeps),
    // By value: new but equal objects must not restart the room.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lesson.id, teacher.id, teacher.name],
  );
  const key = `cavang.room.${lesson.id}`;

  const side = useMemo<Side>(
    () => ({
      receive: core.receive,
      peers: core.peers,
      joined: core.announce,
      begin(send) {
        core.begin(readJson(key, isSavedHost, "session"), send);
        return () => core.stop();
      },
    }),
    [core, key],
  );
  useEffect(() => core.subscribe(() => writeStored(key, JSON.stringify(core.save()), "session")), [core, key]);

  const connection = useConnection(lesson.id, transport, teacher, side);
  const snapshot = useSyncExternalStore(core.subscribe, core.getSnapshot, core.getSnapshot);
  const { session } = snapshot.state;
  const beliefs = useMemo(() => beliefsOf(session), [session]);

  const actions = useMemo(
    () => ({
      startTeaching: () => core.startTeaching(),
      say: (text: string, via: Utterance["via"]) => core.say(text, via),
      interim: (text: string) => core.interim(text),
      retry: () => core.retry(),
      removeLine: (id: string) => core.removeLine(id),
      startQuiz: () => core.startQuiz(),
      finish: () => core.finish(),
      teachAgain: () => core.teachAgain(),
      reset: () => core.reset(),
    }),
    [core],
  );

  return { ...snapshot, ...connection, beliefs, ...actions };
}
