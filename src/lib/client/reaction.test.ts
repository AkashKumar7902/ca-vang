import { expect, test } from "vitest";
import { runQuiz } from "../engine/quiz";
import { remark, t } from "../i18n/strings";
import type { Claim, Session } from "../types";
import { reaction } from "./reaction";
import { claim, twoPoints } from "./test-kit";

const session: Session = {
  id: "s",
  lessonId: twoPoints.id,
  studentName: "An",
  utterances: [{ id: "u1", speakerId: "me", speakerName: "An", text: "nước bay hơi", at: 1, via: "typed" }],
  claims: [],
  replies: [],
  attempt: 1,
  startedAt: 0,
};
const after = (...claims: Claim[]) => reaction(runQuiz(twoPoints, { ...session, claims }));

test("all right", () => {
  expect(after(claim("right"), claim("right", "live", "k2"))).toEqual({ key: "fish.allright", mood: "delighted" });
});

test("something taught wrong, with or without blanks", () => {
  expect(after(claim("wrong"), claim("right", "live", "k2")).key).toBe("fish.wrong");
  expect(after(claim("wrong")).key).toBe("fish.wrong");
  expect(t("en", "fish.wrong", { n: 1 })).toContain("1 marked wrong");
});

test("nothing wrong, some never taught: no talk of mistakes", () => {
  expect(after(claim("right"))).toEqual({ key: "fish.blank", mood: "curious" });
  expect(after().key).toBe("fish.blank");
  expect(t("vi", "fish.blank")).not.toMatch(/sai/);
  expect(t("en", "fish.blank")).not.toMatch(/wrong/);
});

test("the only blanks are lines it crossed out itself: it says so", () => {
  const paper = (...claims: Claim[]) => runQuiz(twoPoints, { ...session, claims });
  const crossed = (pointId: string) => ({ pointId, quote: "nước bay hơi", utteranceId: "u1" });
  expect(reaction(paper(claim("right")), { crossedOut: [crossed("k2")] })).toEqual({ key: "fish.crossed", mood: "curious" });
  expect(reaction(paper(), { crossedOut: [crossed("k1"), crossed("k2")] }).key).toBe("fish.crossed");
  // One idea crossed out, another never taught.
  expect(reaction(paper(), { crossedOut: [crossed("k2")] }).key).toBe("fish.blank");
  // Something marked wrong comes first, and a full paper has nothing to own up to.
  expect(reaction(paper(claim("wrong")), { crossedOut: [crossed("k2")] }).key).toBe("fish.wrong");
  expect(reaction(paper(claim("right"), claim("right", "live", "k2")), { crossedOut: [crossed("k2")] }).key).toBe("fish.allright");
});

test("a line it could not write down while it was taught: it never claims it wrote just what it was told", () => {
  const paper = (...claims: Claim[]) => runQuiz(twoPoints, { ...session, claims });
  const late = { addedLate: ["k2"] };
  expect(reaction(paper(claim("right"), claim("wrong", "audit", "k2")), late)).toEqual({ key: "fish.wrong.added", mood: "confused" });
  expect(reaction(paper(claim("right", "audit", "k2")), late)).toEqual({ key: "fish.blank.added", mood: "curious" });
  expect(reaction(paper(claim("right"), claim("right", "audit", "k2")), late)).toEqual({ key: "fish.allright.added", mood: "delighted" });
  expect(reaction(paper(claim("wrong")), { addedLate: [] }).key).toBe("fish.wrong");
  expect(t("vi", "fish.wrong.added", { n: 2 })).not.toContain("y chang");
  for (const lang of ["vi", "en"] as const) {
    for (const [added, plain] of [["fish.wrong.added", "fish.wrong"], ["fish.blank.added", "fish.blank"], ["fish.allright.added", "fish.allright"]] as const) {
      expect(t(lang, added).length).toBeLessThan(t(lang, plain).length + 50);
    }
  }
});

test("the remark counts a crossed-out line apart from an idea nobody taught", () => {
  const quiz = { rows: [], right: 2, wrong: 1, unknown: 3, total: 6 };
  expect(remark("en", quiz, 1)).toBe("Cá Vàng got 2 of 6 right: 1 wrong, 2 never taught, 1 crossed out.");
  expect(remark("vi", quiz, 3)).toBe("Cá Vàng làm đúng 2/6 câu, 1 câu sai, 3 câu đã gạch.");
  expect(remark("vi", quiz)).toBe("Cá Vàng làm đúng 2/6 câu, 1 câu sai, 3 câu chưa ai dạy.");
});
