import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { buildBoard } from "../../../lib/engine/board";
import { SAMPLE_LESSONS } from "../../../lib/samples/lessons";
import { memoryStore, type Store } from "../../../lib/server/store";
import { POST } from "./route";

const report = {
  id: "r1", lessonId: "NONE-0000", studentName: "Lan", attempt: 1, turns: 1, words: 9, finishedAt: 1, sample: false,
  quiz: { rows: [], right: 0, wrong: 0, unknown: 0, total: 0 },
  ownWords: { overlap: 0, label: "no_source" },
};
const send = (body: object = report) =>
  POST(new Request("http://x.test/api/report", { method: "POST", body: JSON.stringify(body) }));

beforeEach(() => vi.stubEnv("CAVANG_STORE", "memory"));
afterEach(() => vi.unstubAllEnvs());

it("asks the guard before it looks anything up", async () => {
  expect((await send()).status).toBe(404); // let through, but there is no such lesson
  vi.stubEnv("CAVANG_CAP_REPORT", "0");
  const refused = await send();
  expect(refused.status).toBe(429);
  expect(await refused.json()).toMatchObject({ ok: false, code: "daily_cap" });
});

const { id: lessonId, keyPoints } = SAMPLE_LESSONS[0];
const blank = keyPoints.map((k) => ({ pointId: k.id, question: k.question, answer: null, mark: "unknown", quote: null, speakerId: null, speakerName: null, truth: k.text }));
/** A report on the first lesson: `first` changes the row of its first idea, `change` the report itself. */
const paper = (first: { mark?: string; quote?: string | null; [field: string]: unknown } = {}, change = {}) => {
  const rows = [{ ...blank[0], ...first }, ...blank.slice(1)];
  const count = (mark: string) => rows.filter((r) => r.mark === mark).length;
  return { ...report, lessonId, quiz: { rows, right: count("right"), wrong: count("wrong"), unknown: count("unknown"), total: rows.length }, ...change };
};
const taught = { mark: "right", answer: "Nước bay hơi.", quote: "nước bay hơi" };
const shared = globalThis as typeof globalThis & { __cavangStore?: Store };

it("keeps the stored lesson's question and truth, not the browser's", async () => {
  const before = shared.__cavangStore;
  const store = (shared.__cavangStore = memoryStore());
  try {
    expect((await send(paper({ ...taught, question: "FAKE Q", truth: "FAKE TRUTH" }))).status).toBe(200);
    const [kept] = await store.listReports(lessonId);
    expect(kept.quiz.rows[0]).toMatchObject({ ...taught, question: keyPoints[0].question, truth: keyPoints[0].text });
    expect(kept.quiz).toMatchObject({ right: 1, wrong: 0, unknown: keyPoints.length - 1, total: keyPoints.length });
  } finally {
    shared.__cavangStore = before;
  }
});

it("orders a pupil's reports by its own clock, not by the attempt or the time the browser sends", async () => {
  const before = shared.__cavangStore;
  const store = (shared.__cavangStore = memoryStore());
  const clock = vi.spyOn(Date, "now");
  try {
    clock.mockReturnValue(1_000);
    await send(paper({ ...taught, mark: "wrong" }, { id: "forged", attempt: 1000, finishedAt: 9e15 }));
    clock.mockReturnValue(2_000);
    await send(paper(taught, { id: "real", finishedAt: 5 }));
    const reports = await store.listReports(lessonId);
    expect(reports.map((r) => r.finishedAt)).toEqual([1_000, 2_000]);
    expect(buildBoard(SAMPLE_LESSONS[0], reports).students).toMatchObject([{ reportId: "real", right: 1 }]);
  } finally {
    clock.mockRestore();
    shared.__cavangStore = before;
  }
});

it.each([
  ["a right mark without a quote", paper({ ...taught, quote: null })],
  ["a wrong mark on one word", paper({ ...taught, mark: "wrong", quote: "“nước!”" })],
  ["a right mark without an answer", paper({ ...taught, answer: " " })],
  ["words under an idea nobody taught", paper({ ...taught, mark: "unknown" })],
  ["the id of a report from class", paper(taught, { id: "class-abcdefgh-seat-4" })],
])("refuses %s", async (_, body) => {
  expect((await send(body)).status).toBe(400);
});

it("answers within ten seconds when the write hangs", async () => {
  const good = paper();
  const before = shared.__cavangStore;
  const addReport = vi.fn(() => new Promise<boolean>(() => {}));
  shared.__cavangStore = { ...memoryStore(), addReport };
  vi.useFakeTimers();
  try {
    let status = 0;
    void send(good).then((r) => (status = r.status));
    await vi.advanceTimersByTimeAsync(9_999);
    expect([status, addReport.mock.calls.length]).toEqual([0, 1]);
    await vi.advanceTimersByTimeAsync(1);
    expect(status).toBe(502);
  } finally {
    vi.useRealTimers();
    shared.__cavangStore = before;
  }
});
