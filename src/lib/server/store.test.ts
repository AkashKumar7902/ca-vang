import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Lesson, SessionReport } from "../types";
import { fileStore, memoryStore, type Store } from "./store";

let dir: string;
beforeAll(async () => void (dir = await mkdtemp(path.join(tmpdir(), "cavang-store-"))));
afterAll(() => rm(dir, { recursive: true, force: true }));

const lesson = (id: string): Lesson => ({
  id, title: "Nước", lang: "vi", grade: "Lớp 4", sourceText: "", keyPoints: [], createdAt: 1, sample: false,
});
const report = (id: string, lessonId: string, studentName = "Lan"): SessionReport => ({
  id, lessonId, studentName, attempt: 1, turns: 1, words: 9, finishedAt: 1, sample: false,
  quiz: { rows: [], right: 0, wrong: 0, unknown: 0, total: 0 },
  ownWords: { overlap: 0, label: "no_source" },
});

describe.each<[string, () => Store]>([
  ["memory", () => memoryStore()],
  ["file", () => fileStore(dir)],
])("%s store", (kind, open) => {
  it("keeps a lesson and does not let a second one take its id", async () => {
    const store = open();
    expect(store.kind).toBe(kind);
    expect(await store.getLesson("NUOC-0001")).toBeNull();
    expect(await store.addLesson({ lesson: lesson("NUOC-0001"), teacherKey: "k" })).toBe(true);
    expect(await store.addLesson({ lesson: lesson("NUOC-0001"), teacherKey: "other" })).toBe(false);
    expect(await store.getLesson("NUOC-0001")).toEqual({ lesson: lesson("NUOC-0001"), teacherKey: "k" });
  });

  it("keeps every report sent at the same moment, replaces a repeated one, stops at the cap", async () => {
    const store = open();
    await Promise.all(["r1", "r2", "r3"].map((id) => store.addReport(report(id, "NUOC-0002"), 3)));
    expect(await store.addReport(report("r2", "NUOC-0002", "Đức"), 3)).toBe(true);
    expect(await store.addReport(report("r4", "NUOC-0002"), 3)).toBe(false);
    const names = (await store.listReports("NUOC-0002")).map((r) => `${r.id} ${r.studentName}`);
    expect(names.sort()).toEqual(["r1 Lan", "r2 Đức", "r3 Lan"]);
    expect(await store.listReports("NONE-0000")).toEqual([]);
  });

  it("counts by name and day, also when bumped at the same moment", async () => {
    const store = open();
    await Promise.all([1, 2, 3].map(() => store.bumpCounter("listen", "2026-12-25")));
    await store.bumpCounter("lesson", "2026-12-25");
    expect(await store.readCounter("listen", "2026-12-25")).toBe(3);
    expect(await store.readCounter("listen", "2026-12-26")).toBe(0);
  });

  it("does not follow an id out of its folder", async () => {
    const store = open();
    expect(await store.getLesson("../counters/2026-12-25")).toBeNull();
    await expect(store.addLesson({ lesson: lesson("../x"), teacherKey: "k" })).rejects.toThrow();
  });
});

it("the file store survives a restart and leaves no temp files", async () => {
  await fileStore(dir).addLesson({ lesson: lesson("NUOC-0009"), teacherKey: "k" });
  expect((await fileStore(dir).getLesson("NUOC-0009"))?.teacherKey).toBe("k");
  expect((await readdir(path.join(dir, "lessons"))).filter((f) => f.endsWith(".tmp"))).toEqual([]);
});
