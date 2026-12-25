import { expect, test } from "vitest";
import { countSyllables, guessLang, planBlips } from "./blip-plan";

test("Vietnamese: one per word, punctuation alone is none", () => {
  expect(countSyllables("Nước bay hơi, rồi sao nữa ?", "vi")).toBe(6);
  expect(countSyllables("  ", "vi")).toBe(0);
});

test("English: vowel groups, at least one per word", () => {
  expect(countSyllables("Water goes up", "en")).toBe(4);
  expect(countSyllables("hmm 42", "en")).toBe(2);
});

test("language guess", () => {
  expect(guessLang("Nước đi đâu?")).toBe("vi");
  expect(guessLang("Where does it go?")).toBe("en");
});

test("plan: one blip per syllable, 60 to 90 ms, longer gap after punctuation", () => {
  const [a, b, c] = planBlips("một hai, ba", "curious", "vi", () => 0.5);
  expect(a.length).toBeGreaterThanOrEqual(0.06);
  expect(a.length).toBeLessThanOrEqual(0.09);
  expect(c.at - b.at).toBeGreaterThan(b.at - a.at);
  expect(planBlips("", "idle", "vi", () => 0.5)).toEqual([]);
});
