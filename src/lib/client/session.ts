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
import type { Claim, Lesson, QuizResult, RouteError, Utterance } from "@/lib/types";
import { isRouteError, postReport } from "./api";
import { readJson, writeStored } from "./storage";
import { browserTeachDeps, isSavedTeach } from "./teach-browser";
import { TeachCore, type TeachSnapshot } from "./teach-core";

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

export function useTeachSession(lesson: Lesson, studentName: string): TeachSession {
  const core = useMemo(
    () => new TeachCore(lesson, studentName, browserTeachDeps),
    // By id: a parent that rebuilds the lesson object must not restart the session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lesson.id, studentName],
  );
  const sent = useRef<{ id: string; result: Promise<{ ok: true } | RouteError> } | null>(null);

  useEffect(() => {
    const key = `cavang.session.${lesson.id}.${studentName}`;
    core.hydrate(readJson(key, isSavedTeach));
    const stopSaving = core.subscribe(() => {
      const saved = core.save();
      writeStored(key, saved.session.utterances.length > 0 ? JSON.stringify(saved) : null);
    });
    return () => {
      stopSaving();
      core.dispose();
    };
  }, [core, lesson.id, studentName]);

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
