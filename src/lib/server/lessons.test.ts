import { describe, expect, it } from "vitest";
import type { Lesson } from "../types";
import { lessonFinder, SAMPLE_KEY } from "./lessons";
import { memoryStore, type Store } from "./store";

const lesson = (id: string): Lesson => ({
  id,
  title: "T",
  grade: "",
  lang: "en",
  sourceText: "x",
  keyPoints: [],
  createdAt: 1,
  sample: false,
});

/** A store that counts how often it is asked for a lesson. */
function counted(): { store: Store; asks: () => number } {
  const inner = memoryStore();
  let n = 0;
  const store: Store = { ...inner, getLesson: (id) => (n++, inner.getLesson(id)) };
  return { store, asks: () => n };
}

describe("lessonFinder", () => {
  it("serves a built-in lesson without asking the store", async () => {
    const { store, asks } = counted();
    const found = await lessonFinder(() => store).find("NUOC-1001");
    expect(found?.teacherKey).toBe(SAMPLE_KEY);
    expect(asks()).toBe(0);
  });

  it("asks the store once for a stored lesson, however often it is looked up", async () => {
    const { store, asks } = counted();
    await store.addLesson({ lesson: lesson("ABC-1234"), teacherKey: "k" });
    const finder = lessonFinder(() => store);
    expect((await finder.find("ABC-1234"))?.teacherKey).toBe("k");
    expect((await finder.find("ABC-1234"))?.teacherKey).toBe("k");
    expect(asks()).toBe(1);
  });

  it("remembers an unknown code for half a minute, then asks again", async () => {
    const { store, asks } = counted();
    let now = 0;
    const finder = lessonFinder(() => store, () => now);
    expect(await finder.find("NEW-0001")).toBeNull();
    await store.addLesson({ lesson: lesson("NEW-0001"), teacherKey: "k" });
    now = 10_000;
    expect(await finder.find("NEW-0001")).toBeNull(); // still believed unknown
    now = 31_000;
    expect((await finder.find("NEW-0001"))?.teacherKey).toBe("k");
    expect(asks()).toBe(2);
  });

  it("finds a lesson at once when it was stored here, though its code was just checked as free", async () => {
    const { store } = counted();
    const finder = lessonFinder(() => store);
    expect(await finder.find("NEW-0002")).toBeNull(); // the check that the code is free
    const stored = { lesson: lesson("NEW-0002"), teacherKey: "k" };
    await store.addLesson(stored);
    finder.remember(stored);
    expect((await finder.find("NEW-0002"))?.teacherKey).toBe("k");
  });
});
