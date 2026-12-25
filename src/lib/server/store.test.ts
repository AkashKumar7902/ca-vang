import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Lesson, SessionReport } from "../types";
import { fileStore, memoryStore, storeKind, type Store } from "./store";
import {
  blobStore, BOARD_LIST_MS, FIRST_LOOK_MS, FLUSH_EVERY, FLUSH_GAP_MS, LIST_WAIT_MS, REFRESH_IDLE_MS, REFRESH_MS, type BlobCalls,
} from "./store-blob";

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

/** Blob in memory: refuses to overwrite as the service does, lists two at a time, and notes every call. */
function fakeBlob() {
  const held = new Map<string, { text: string; version: string }>();
  const log: string[] = [];
  let writes = 0;
  const calls: BlobCalls = {
    async put(key, text, overwrite) {
      log.push(`put ${key}`);
      if (!overwrite && held.has(key)) throw new Error("This blob already exists");
      held.set(key, { text, version: `v${++writes}` });
    },
    async get(key) {
      log.push(`get ${key}`);
      return held.get(key)?.text ?? null;
    },
    async list(prefix, cursor) {
      log.push(`list ${prefix}`);
      const all = [...held].filter(([key]) => key.startsWith(prefix));
      const from = Number(cursor ?? 0);
      const blobs = all.slice(from, from + 2).map(([key, { version }]) => ({ key, version }));
      return { blobs, cursor: from + 2 < all.length ? String(from + 2) : undefined };
    },
  };
  return { ...calls, held, log };
}

describe.each<[string, () => Store]>([
  ["memory", () => memoryStore()],
  ["file", () => fileStore(dir)],
  ["blob", () => blobStore(fakeBlob())],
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

describe("blob store with several server instances", () => {
  const DAY = "2026-12-25";
  /** Counter writes and later looks are not awaited by the store. */
  const settle = () => new Promise((done) => setTimeout(done, 0));
  const count = (log: string[], start: string) => log.filter((l) => l.startsWith(start)).length;

  it("gives a lesson id to one of two instances asking at once", async () => {
    const blob = fakeBlob();
    const [a, b] = [blobStore(blob), blobStore(blob)];
    const got = await Promise.all([
      a.addLesson({ lesson: lesson("NUOC-0001"), teacherKey: "a" }),
      b.addLesson({ lesson: lesson("NUOC-0001"), teacherKey: "b" }),
    ]);
    expect(got).toEqual([true, false]);
    expect((await b.getLesson("NUOC-0001"))?.teacherKey).toBe("a");
  });

  it("knows its own lesson when the write worked but the answer was lost, and reports a real failure", async () => {
    const blob = fakeBlob();
    const lost = blobStore({ ...blob, put: async (...args) => { await blob.put(...args); throw new Error("network"); } });
    expect(await lost.addLesson({ lesson: lesson("NUOC-0001"), teacherKey: "a" })).toBe(true);
    const down = blobStore({ ...blob, put: async () => { throw new Error("down"); } });
    await expect(down.addLesson({ lesson: lesson("NUOC-0002"), teacherKey: "a" })).rejects.toThrow("down");
  });

  it("finds a lesson the CDN still says is missing", async () => {
    const blob = fakeBlob();
    const store = blobStore({ ...blob, get: async (key, fresh) => (fresh ? blob.get(key, true) : null) });
    await store.addLesson({ lesson: lesson("NUOC-0001"), teacherKey: "a" });
    expect((await store.getLesson("NUOC-0001"))?.teacherKey).toBe("a");
  });

  it("keeps the reports two instances add at once, and shows a replaced one", async () => {
    const blob = fakeBlob();
    let time = 1_000_000;
    const [a, b] = [blobStore(blob, () => time), blobStore(blob, () => time)];
    await Promise.all([a.addReport(report("r1", "L"), 9), b.addReport(report("r2", "L"), 9), a.addReport(report("r3", "L"), 9)]);
    expect((await a.listReports("L")).map((r) => r.id).sort()).toEqual(["r1", "r2", "r3"]);
    await b.addReport(report("r1", "L", "Đức"), 9);
    time += BOARD_LIST_MS;
    blob.log.length = 0;
    expect((await a.listReports("L")).map((r) => r.studentName).sort()).toEqual(["Lan", "Lan", "Đức"]);
    expect(count(blob.log, "get")).toBe(1); // only the changed one is read again
  });

  it("lists a board once for a refreshing teacher, and again after a report or 15 seconds", async () => {
    const blob = fakeBlob();
    let time = 1_000_000;
    const [a, b] = [blobStore(blob, () => time), blobStore(blob, () => time)];
    const seen = async () => (await a.listReports("L")).length;
    await a.addReport(report("r1", "L"), 9);
    blob.log.length = 0;
    expect([await seen(), await seen()]).toEqual([1, 1]);
    expect(count(blob.log, "list")).toBe(1);
    await a.addReport(report("r2", "L"), 9);
    expect(await seen()).toBe(2); // its own report shows at once
    await b.addReport(report("r3", "L"), 9);
    expect(await seen()).toBe(2); // another instance's only when the list is old
    time += BOARD_LIST_MS;
    expect(await seen()).toBe(3);
  });

  it("holds the report cap against reports from another instance", async () => {
    const blob = fakeBlob();
    await blobStore(blob).addReport(report("r1", "L"), 1);
    expect(await blobStore(blob).addReport(report("r2", "L"), 1)).toBe(false);
    expect(await blobStore(blob).addReport(report("r1", "L"), 1)).toBe(true);
  });

  it("adds up the counters of two instances after a flush", async () => {
    const blob = fakeBlob();
    let time = 1_000_000;
    const [a, b] = [blobStore(blob, () => time), blobStore(blob, () => time)];
    expect(await b.bumpCounter("live", DAY)).toBe(1);
    for (let i = 1; i < FLUSH_EVERY; i++) await a.bumpCounter("live", DAY);
    await settle();
    expect(count(blob.log, "put")).toBe(0);
    await a.bumpCounter("audit", DAY); // the 20th, whatever its name
    await settle();
    expect(count(blob.log, "put")).toBe(1);
    expect(await blobStore(blob).readCounter("live", DAY)).toBe(FLUSH_EVERY - 1); // a new instance knows at once
    expect(await b.readCounter("live", DAY)).toBe(1); // too early to look again
    time += REFRESH_IDLE_MS;
    await b.readCounter("live", DAY);
    await settle();
    expect(await b.readCounter("live", DAY)).toBe(FLUSH_EVERY);
    expect(await b.readCounter("audit", DAY)).toBe(1);
    expect(await b.readCounter("live", "2026-12-26")).toBe(0);
  });

  it("writes at most once every few seconds and looks at the others at most once a minute", async () => {
    const blob = fakeBlob();
    let time = 1_000_000;
    const store = blobStore(blob, () => time);
    const bump = async (n: number) => {
      for (let i = 0; i < n; i++) await store.bumpCounter("live", DAY);
      await settle();
    };
    await bump(FLUSH_EVERY * 5);
    expect([count(blob.log, "put"), count(blob.log, "list")]).toEqual([1, 1]);
    time += FLUSH_GAP_MS;
    await bump(1);
    expect([count(blob.log, "put"), count(blob.log, "list")]).toEqual([2, 1]);
    expect(JSON.parse([...blob.held.values()][0].text)).toEqual({ live: FLUSH_EVERY * 5 + 1 });
    time += REFRESH_MS;
    await bump(1);
    expect(count(blob.log, "list")).toBe(2);
  });

  it("goes on counting when Blob does not answer", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const fail = async () => { throw new Error("down"); };
    const store = blobStore({ put: fail, get: fail, list: fail });
    for (let i = 1; i <= FLUSH_EVERY; i++) expect(await store.bumpCounter("live", DAY)).toBe(i);
    await settle();
    expect(quiet).toHaveBeenCalledTimes(2);
    quiet.mockRestore();
  });

  it("does not make a new instance wait long for the others' counters", async () => {
    const blob = fakeBlob();
    await blob.put(`counters/${DAY}/other.json`, JSON.stringify({ live: 7 }), true);
    let answer = () => {};
    const gate = new Promise<void>((done) => (answer = done));
    const store = blobStore({ ...blob, list: async (...args) => { await gate; return blob.list(...args); } });
    vi.useFakeTimers();
    try {
      let got: number | null = null;
      void store.bumpCounter("live", DAY).then((n) => (got = n));
      await vi.advanceTimersByTimeAsync(FIRST_LOOK_MS - 1);
      expect(got).toBeNull();
      await vi.advanceTimersByTimeAsync(1);
      expect(got).toBe(1); // its own count only
      expect(await store.readCounter("live", DAY)).toBe(1); // and nobody waits again
      answer();
      await vi.advanceTimersByTimeAsync(0);
      expect(await store.readCounter("live", DAY)).toBe(8);
    } finally {
      vi.useRealTimers();
    }
  });

  it("looks again a minute after a failed look", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const blob = fakeBlob();
    await blob.put(`counters/${DAY}/other.json`, JSON.stringify({ live: 7 }), true);
    let down = true;
    let time = 1_000_000;
    const list: BlobCalls["list"] = async (...args) => {
      if (down) throw new Error("down");
      return blob.list(...args);
    };
    const store = blobStore({ ...blob, list }, () => time);
    expect(await store.readCounter("live", DAY)).toBe(0);
    down = false;
    time += REFRESH_MS - 1;
    await store.readCounter("live", DAY);
    await settle();
    expect(await store.readCounter("live", DAY)).toBe(0);
    time += 1;
    await store.readCounter("live", DAY);
    await settle();
    expect(await store.readCounter("live", DAY)).toBe(7);
    quiet.mockRestore();
  });

  it.each(["hangs", "fails"])("stores a report when the listing %s", async (how) => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const blob = fakeBlob();
    const list: BlobCalls["list"] = () => (how === "hangs" ? new Promise(() => {}) : Promise.reject(new Error("down")));
    const store = blobStore({ ...blob, list });
    vi.useFakeTimers();
    try {
      const kept = store.addReport(report("r1", "L"), 9);
      await vi.advanceTimersByTimeAsync(LIST_WAIT_MS);
      expect(await kept).toBe(true);
      expect(blob.held.has("reports/L/r1.json")).toBe(true);
    } finally {
      vi.useRealTimers();
      quiet.mockRestore();
    }
  });

  it("tries a read once more after a network error or a 5xx, and not after anything else", async () => {
    const blob = fakeBlob();
    await blobStore(blob).addLesson({ lesson: lesson("NUOC-0001"), teacherKey: "a" });
    /** A store whose first reads fail with these errors. */
    const after = (...errors: Error[]) =>
      blobStore({ ...blob, get: async (...args) => { const e = errors.shift(); if (e) throw e; return blob.get(...args); } });
    const network = new TypeError("fetch failed");
    const unavailable = new Error("Vercel Blob: Failed to fetch blob: 503 Service Unavailable");
    for (const once of [network, unavailable]) expect((await after(once).getLesson("NUOC-0001"))?.teacherKey).toBe("a");
    await expect(after(network, unavailable).getLesson("NUOC-0001")).rejects.toThrow("503");
    const forbidden = new Error("Vercel Blob: Failed to fetch blob: 403 Forbidden");
    await expect(after(forbidden).getLesson("NUOC-0001")).rejects.toThrow("403");
  });

  it("skips a damaged blob, naming it once and without its contents", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const blob = fakeBlob();
    let time = 1_000_000;
    await blobStore(blob).addReport(report("r1", "L"), 9);
    await blob.put("reports/L/r2.json", '{"studentName":"secret', true);
    await blob.put("reports/L/r3.json", "null", true);
    await blob.put(`counters/${DAY}/bad.json`, "secret", true);
    await blob.put(`counters/${DAY}/good.json`, JSON.stringify({ live: 3 }), true);
    const store = blobStore(blob, () => time);
    for (let i = 0; i < 2; i++) {
      expect((await store.listReports("L")).map((r) => r.id)).toEqual(["r1"]);
      time += BOARD_LIST_MS;
    }
    expect(await store.readCounter("live", DAY)).toBe(3);
    expect(quiet).toHaveBeenCalledTimes(3);
    expect(JSON.stringify(quiet.mock.calls)).not.toContain("secret");
    quiet.mockRestore();
  });

  it("never lets a bad id reach Blob", async () => {
    const blob = fakeBlob();
    const store = blobStore(blob);
    for (const bad of ["../x", "a/b", "", "x".repeat(65)]) {
      expect(await store.getLesson(bad)).toBeNull();
      expect(await store.listReports(bad)).toEqual([]);
      await expect(store.addLesson({ lesson: lesson(bad), teacherKey: "k" })).rejects.toThrow("Unsafe");
      await expect(store.addReport(report(bad, "L"), 9)).rejects.toThrow("Unsafe");
      await expect(store.addReport(report("r1", bad), 9)).rejects.toThrow("Unsafe");
      // Counting itself never throws; the unsafe day is only logged.
      const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
      await store.bumpCounter("live", bad);
      quiet.mockRestore();
    }
    expect(blob.log).toEqual([]);
  });
});

it("uses Blob on Vercel only with a credential, and CAVANG_STORE wins", () => {
  expect(storeKind({})).toBe("file");
  expect(storeKind({ VERCEL: "1" })).toBe("memory");
  expect(storeKind({ VERCEL: "1", BLOB_STORE_ID: "store_x" })).toBe("blob");
  expect(storeKind({ VERCEL: "1", BLOB_READ_WRITE_TOKEN: "x" })).toBe("blob");
  expect(storeKind({ VERCEL: "1", BLOB_STORE_ID: "store_x", CAVANG_STORE: "memory" })).toBe("memory");
});
