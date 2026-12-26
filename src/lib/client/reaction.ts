// What the goldfish says about its marked paper, chosen by code from the marks.
import type { StringKey } from "@/lib/i18n/strings";
import type { CrossedOut, Mood, QuizResult } from "@/lib/types";

/** `key` takes {n}, the number of wrong answers. A blank is never called a mistake. */
export function reaction(quiz: QuizResult, crossedOut: readonly CrossedOut[] = []): { key: StringKey; mood: Mood } {
  if (quiz.wrong > 0) return { key: "fish.wrong", mood: "confused" };
  const blanks = quiz.rows.filter((row) => row.mark === "unknown");
  // It was taught every one of these and dropped the line itself: not something nobody taught.
  if (blanks.length > 0 && blanks.every((row) => crossedOut.some((c) => c.pointId === row.pointId))) {
    return { key: "fish.crossed", mood: "curious" };
  }
  if (quiz.unknown > 0) return { key: "fish.blank", mood: "curious" };
  return { key: "fish.allright", mood: "delighted" };
}
