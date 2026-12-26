import { expect, it } from "vitest";
import { sampleLesson } from "../../samples/lessons";
import { ALL_ASKS, DARE } from "../config";
import { outcomeOf } from "../dare";
import { RECORDED_DARES, recordedDare } from "./index";

const chips = ALL_ASKS.filter((ask) => sampleLesson(ask.lessonId)).flatMap((ask) => ask.chips.map((chip) => [ask.opens + chip, ask] as const));

// After a change of question, chip or lesson: npx tsx scripts/capture-dare.mts
it.each(chips)("the chip “%s” has its recorded answer, and it gives a paper", (text, ask) => {
  const lesson = sampleLesson(ask.lessonId)!;
  const outcome = outcomeOf(lesson.lang, ask, text, recordedDare(ask.lessonId, text)!);
  expect(outcome).toMatchObject({ kind: "paper", quiz: { total: 1, unknown: 0 } });
  // Two wrong ideas and a right one, in this order.
  expect(outcome.kind === "paper" && outcome.quiz.right).toBe(ask.chips.indexOf(text.slice(ask.opens.length)) === 2 ? 1 : 0);
  expect(outcome.kind === "paper" && outcome.claim.pointId).toBe(ask.pointId);
});

it("plays for its own words and lesson only, and every question in use is covered", () => {
  const { reading, text } = RECORDED_DARES[0];
  expect(recordedDare(reading.lessonId, `${text}!`)).toBeNull();
  expect(recordedDare("BACH-1003", text)).toBeNull();
  for (const ask of Object.values(DARE.asks)) expect(ask.chips.every((chip) => recordedDare(ask.lessonId, ask.opens + chip))).toBe(true);
});
