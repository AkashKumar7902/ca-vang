// What the goldfish says about its marked paper, chosen by code from the marks.
import type { StringKey } from "@/lib/i18n/strings";
import type { Mood, QuizResult, Session } from "@/lib/types";

/**
 * `key` takes {n}, the number of wrong answers. A blank is never called a mistake.
 * `addedLate`: the goldfish had said it could not write those lines down, so it owns up instead of "I wrote what you taught me".
 */
export function reaction(
  quiz: QuizResult,
  { crossedOut = [], addedLate = [] }: Pick<Session, "crossedOut" | "addedLate"> = {},
): { key: StringKey; mood: Mood } {
  const added = addedLate.length > 0;
  if (quiz.wrong > 0) return { key: added ? "fish.wrong.added" : "fish.wrong", mood: "confused" };
  if (added) return quiz.unknown > 0 ? { key: "fish.blank.added", mood: "curious" } : { key: "fish.allright.added", mood: "delighted" };
  const blanks = quiz.rows.filter((row) => row.mark === "unknown");
  // It was taught every one of these and dropped the line itself: not something nobody taught.
  if (blanks.length > 0 && blanks.every((row) => crossedOut.some((c) => c.pointId === row.pointId))) {
    return { key: "fish.crossed", mood: "curious" };
  }
  if (quiz.unknown > 0) return { key: "fish.blank", mood: "curious" };
  return { key: "fish.allright", mood: "delighted" };
}
