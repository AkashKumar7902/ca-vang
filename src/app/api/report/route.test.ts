import { afterEach, beforeEach, expect, it, vi } from "vitest";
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

it("answers within ten seconds when the write hangs", async () => {
  const { id: lessonId, keyPoints } = SAMPLE_LESSONS[0];
  const rows = keyPoints.map((k) => ({ pointId: k.id, question: k.question, answer: null, mark: "unknown", quote: null, speakerId: null, speakerName: null, truth: k.text }));
  const good = { ...report, lessonId, quiz: { rows, right: 0, wrong: 0, unknown: rows.length, total: rows.length } };
  const shared = globalThis as typeof globalThis & { __cavangStore?: Store };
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
