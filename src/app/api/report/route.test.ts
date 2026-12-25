import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const report = {
  id: "r1", lessonId: "NONE-0000", studentName: "Lan", attempt: 1, turns: 1, words: 9, finishedAt: 1, sample: false,
  quiz: { rows: [], right: 0, wrong: 0, unknown: 0, total: 0 },
  ownWords: { overlap: 0, label: "no_source" },
};
const send = () => POST(new Request("http://x.test/api/report", { method: "POST", body: JSON.stringify(report) }));

beforeEach(() => vi.stubEnv("CAVANG_STORE", "memory"));
afterEach(() => vi.unstubAllEnvs());

it("asks the guard before it looks anything up", async () => {
  expect((await send()).status).toBe(404); // let through, but there is no such lesson
  vi.stubEnv("CAVANG_CAP_REPORT", "0");
  const refused = await send();
  expect(refused.status).toBe(429);
  expect(await refused.json()).toMatchObject({ ok: false, code: "daily_cap" });
});
