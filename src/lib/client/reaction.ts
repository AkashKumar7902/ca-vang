// What the goldfish says about its marked paper, chosen by code from the marks.
import type { StringKey } from "@/lib/i18n/strings";
import type { Mood, QuizResult } from "@/lib/types";

/** `key` takes {n}, the number of wrong answers. A blank is never called a mistake. */
export function reaction(quiz: QuizResult): { key: StringKey; mood: Mood } {
  if (quiz.wrong > 0) return { key: "fish.wrong", mood: "confused" };
  if (quiz.unknown > 0) return { key: "fish.blank", mood: "curious" };
  return { key: "fish.allright", mood: "delighted" };
}
