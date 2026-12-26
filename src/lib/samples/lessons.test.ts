import { expect, test } from "vitest";
import { ownWords } from "../engine/ownWords";
import { lessonFinder } from "../server/lessons";
import type { Store } from "../server/store";
import { SAMPLE_LESSONS, sampleLesson } from "./lessons";

const water = sampleLesson("WATER-1004")!;

test("every key idea quotes its lesson's text word for word", () => {
  for (const lesson of [...SAMPLE_LESSONS, water]) {
    for (const k of lesson.keyPoints) expect(lesson.sourceText).toContain(k.sourceQuote);
  }
});

test("the English water cycle has as many ideas as the Vietnamese one and asks what clouds are made of", () => {
  expect(water.lang).toBe("en");
  expect(water.keyPoints.map((k) => k.id)).toEqual(sampleLesson("NUOC-1001")!.keyPoints.map((k) => k.id));
  expect(water.keyPoints[1].question).toBe("What are clouds made of?");
});

test("the English water cycle opens by its code, on the server too, and is in no list", async () => {
  const noStore = (): Store => {
    throw new Error("a built-in lesson is never looked up in the store");
  };
  expect((await lessonFinder(noStore).find("WATER-1004"))?.lesson).toBe(water);
  expect(SAMPLE_LESSONS.map((l) => l.id)).toEqual(["NUOC-1001", "PLANT-1002", "BACH-1003"]);
  expect([...SAMPLE_LESSONS]).not.toContain(water);
});

test("plain sentences a child would say about the water cycle do not count as read from the page", () => {
  const texts = ["clouds are made of cotton wool", "the sun warms the water and it goes up as vapour"];
  const said = texts.map((text, i) => ({ id: `u${i}`, speakerId: "me", speakerName: "Sam", text, at: i, via: "typed" as const }));
  expect(ownWords(water.sourceText, said).label).toBe("own_words");
});
