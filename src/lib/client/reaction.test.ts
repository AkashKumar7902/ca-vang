import { expect, test } from "vitest";
import { runQuiz } from "../engine/quiz";
import { t } from "../i18n/strings";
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
  expect(reaction(paper(claim("right")), [crossed("k2")])).toEqual({ key: "fish.crossed", mood: "curious" });
  expect(reaction(paper(), [crossed("k1"), crossed("k2")]).key).toBe("fish.crossed");
  // One idea crossed out, another never taught.
  expect(reaction(paper(), [crossed("k2")]).key).toBe("fish.blank");
  // Something marked wrong comes first, and a full paper has nothing to own up to.
  expect(reaction(paper(claim("wrong")), [crossed("k2")]).key).toBe("fish.wrong");
  expect(reaction(paper(claim("right"), claim("right", "live", "k2")), [crossed("k2")]).key).toBe("fish.allright");
});
