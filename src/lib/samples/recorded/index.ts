// Sessions recorded from the real model by scripts/capture-session.mts. Do not edit the
// JSON by hand: capture again when the try-out sentences or the lesson change.
import type { Recording } from "@/lib/client/replay";
import type { Lang, Lesson } from "@/lib/types";
import plants from "./PLANT-1002.json";
import water from "./NUOC-1001.json";

// JSON carries no literal types ("right" is read as string); replay.test.ts checks the content.
export const RECORDINGS = [water, plants] as unknown as Recording[];

export function recordingOf(lessonId: string): Recording | undefined {
  return RECORDINGS.find((r) => r.lessonId === lessonId);
}

/** The recording to offer beside this lesson: its own, or the one in its language. */
export function recordedLessonFor(lesson: Lesson): string {
  const byLang: Record<Lang, string> = { vi: "NUOC-1001", en: "PLANT-1002" };
  return recordingOf(lesson.id)?.lessonId ?? byLang[lesson.lang];
}
