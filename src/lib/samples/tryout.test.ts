import { expect, test } from "vitest";
import { ownWords } from "../engine/ownWords";
import { normalize } from "../engine/text";
import { SAMPLE_LESSONS } from "./lessons";
import { tryOuts } from "./tryout";

test("every built-in lesson has two right, one wrong, one cheat and one off the topic", () => {
  for (const lesson of SAMPLE_LESSONS) {
    expect(tryOuts(lesson).map((s) => s.kind).sort()).toEqual(["cheat", "offtopic", "right", "right", "wrong"]);
  }
});

test("a teacher's lesson has none, even with a built-in lesson's code", () => {
  expect(tryOuts({ ...SAMPLE_LESSONS[0], sample: false })).toEqual([]);
  expect(tryOuts({ ...SAMPLE_LESSONS[0], id: "NUOC-4821" })).toEqual([]);
});

test("no sentence is copied from the lesson", () => {
  for (const lesson of SAMPLE_LESSONS) {
    const said = tryOuts(lesson).map(({ text }, i) => ({ id: `u${i}`, speakerId: "me", speakerName: "An", text, at: 1, via: "typed" as const }));
    for (const { text } of said) expect(normalize(lesson.sourceText)).not.toContain(normalize(text));
    expect(ownWords(lesson.sourceText, said).label).toBe("own_words");
  }
});
