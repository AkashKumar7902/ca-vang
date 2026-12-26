"use client";
// One child teaching the goldfish, saved in this browser per lesson and name.
//
//   const teach = useTeachSession(lesson, "An");
//   const speech = useSpeech({
//     lang: lesson.lang,
//     onInterim: teach.interim,                       // drives the "listening" mood
//     onFinal: (text) => teach.say(text, "voice"),
//   });
//   <Fish mood={teach.mood} says={teach.lastReply?.text} />
//   {teach.error && <CannotHear error={teach.error} onRetry={teach.retry} />}
//   async function quiz() {
//     await speech.stop();        // first: the last words arrive while stopping
//     await teach.startQuiz();    // then teach.quiz holds the marks
//     await teach.sendReport();
//   }
//
// Ask for the name before mounting: another name (or lesson id) is another session.
// `beliefs` is a Map from key point id to the claim the goldfish believes now.
// All functions keep the same identity between renders.
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { beliefs as beliefsOf } from "@/lib/engine/claims";
import { buildReport } from "@/lib/engine/report";
import { takeCarried, withCarried } from "@/lib/dare/carry";
import type { Claim, Lesson, QuizResult, RouteError, Utterance } from "@/lib/types";
import { isRouteError, postReport } from "./api";
import { randomId } from "./ids";
import { readingPause, replayListen, type Recording } from "./replay";
import { readJson, writeStored } from "./storage";
import { browserTeachDeps, isSavedTeach } from "./teach-browser";
import { TeachCore, type TeachDeps, type TeachSnapshot } from "./teach-core";

export interface TeachSession extends TeachSnapshot {
  beliefs: Map<string, Claim>;
  /** Ignored once the paper is marked, until teachAgain(). */
  say(text: string, via: Utterance["via"]): void;
  /** Call with every interim text from the microphone. */
  interim(text: string): void;
  /** Sends words the goldfish could not hear again. */
  retry(): void;
  startQuiz(): Promise<QuizResult>;
  /** Safe to call twice: a report already delivered is not sent again. */
  sendReport(): Promise<{ ok: true } | RouteError>;
  teachAgain(): void;
  reset(): void;
}

const storageKey = (lessonId: string, studentName: string) => `cavang.session.${lessonId}.${studentName}`;

/** Clears a session whose paper is already marked, so the lesson opens on an empty board. One in progress stays. */
export function clearIfMarked(lessonId: string, studentName: string): void {
  const key = storageKey(lessonId, studentName);
  if (readJson(key, isSavedTeach)?.quiz) writeStored(key, null);
}

function replayDeps(recording: Recording): TeachDeps {
  const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
  return { ...browserTeachDeps, listen: replayListen(recording, wait) };
}

/** With a `recording` (keep it the same object between renders) nothing is sent and nothing is saved. */
export function useTeachSession(lesson: Lesson, studentName: string, recording?: Recording): TeachSession {
  const core = useMemo(
    () => new TeachCore(lesson, studentName, recording ? replayDeps(recording) : browserTeachDeps),
    // By id: a parent that rebuilds the lesson object must not restart the session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lesson.id, studentName, recording],
  );
  const sent = useRef<{ id: string; result: Promise<{ ok: true } | RouteError> } | null>(null);

  useEffect(() => {
    if (recording) {
      core.hydrate(null);
      return () => core.dispose();
    }
    const key = storageKey(lesson.id, studentName);
    // A sentence brought from the first screen is on the board as if it had been typed here.
    const carried = takeCarried(lesson.id);
    if (carried) writeStored(key, JSON.stringify(withCarried(readJson(key, isSavedTeach), carried, lesson, studentName, randomId(), Date.now())));
    core.hydrate(readJson(key, isSavedTeach));
    const stopSaving = core.subscribe(() => {
      const saved = core.save();
      writeStored(key, saved.session.utterances.length > 0 ? JSON.stringify(saved) : null);
    });
    return () => {
      stopSaving();
      core.dispose();
    };
    // By id, as above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [core, lesson.id, studentName, recording]);

  const snapshot = useSyncExternalStore(core.subscribe, core.getSnapshot, core.getSnapshot);
  const beliefs = useMemo(() => beliefsOf(snapshot.session), [snapshot.session]);

  const actions = useMemo(
    () => ({
      say: (text: string, via: Utterance["via"]) => void core.say(text, via),
      interim: (text: string) => (text.trim() ? core.heardInterim() : core.quiet()),
      retry: () => core.retry(),
      startQuiz: () => core.startQuiz(),
      teachAgain: () => core.teachAgain(),
      reset: () => core.reset(),
    }),
    [core],
  );

  const report = useMemo(
    () => ({
      async sendReport(): Promise<{ ok: true } | RouteError> {
        const { session, quiz } = core.getSnapshot();
        if (!quiz) return { ok: false, code: "bad_request", message: "There is no marked quiz to send yet." };
        const id = `${session.id}-${session.attempt}`;
        if (sent.current?.id === id) return sent.current.result;
        const result = postReport(buildReport(lesson, session, quiz, Date.now(), id));
        sent.current = { id, result };
        const answer = await result;
        if (isRouteError(answer) && sent.current?.id === id) sent.current = null; // may be tried again
        return answer;
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [core],
  );

  return { ...snapshot, beliefs, ...actions, ...report };
}

/** Says the recorded sentences one after another, each when the last has been answered. True once all are said. */
export function useRecordedTeaching(teach: TeachSession, recording: Recording | undefined): boolean {
  const { ready, quiz, waiting, say } = teach;
  const said = teach.session.utterances.length;
  const lastLine = teach.lastReply?.text;
  const next = recording?.turns[said]?.text;
  const answered = ready && !quiz && waiting === 0;
  useEffect(() => {
    if (!answered || next === undefined) return;
    const timer = setTimeout(() => say(next, "typed"), readingPause(lastLine));
    return () => clearTimeout(timer);
  }, [answered, next, lastLine, say]);
  return recording !== undefined && answered && next === undefined;
}
