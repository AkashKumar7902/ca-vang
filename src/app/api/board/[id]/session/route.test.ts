import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type * as Call from "../../../../../lib/model/call";
import { lesson } from "../../../../../lib/engine/fixtures";
import { dayKey } from "../../../../../lib/server/guard";
import { memoryStore, type Store } from "../../../../../lib/server/store";
import type { ClassBoard } from "../../../../../lib/types";
import { GET } from "../route";
import { POST } from "./route";

const callModel = vi.hoisted(() => vi.fn());
vi.mock("../../../../../lib/model/call", async (original) => ({ ...(await original<typeof Call>()), callModel }));

const shared = globalThis as typeof globalThis & { __cavangStore?: Store; __cavangLessons?: unknown };
const before = shared.__cavangStore;
let store: Store;
let caller = 0;

const claim = (point_id: string, quote: string, verdict = "taught_right") => ({ point_id, quote, verdict, fish_believes: `Mình tin ${quote}` });
/** What the re-read finds, call after call. */
const finds = (...claims: object[]) => callModel.mockResolvedValue({ ok: true, ms: 5, output: { claims } });

const good = {
  key: "secret",
  session: "session-0001",
  sentences: [
    { seat: 4, name: "Lan", text: "nước ở sông bốc hơi khi trời nắng" },
    { seat: 2, name: "Bảo", text: "mây là khói bay lên" },
    { seat: 7, name: "Chi", text: "hôm qua mình ăn phở" },
  ],
  madeUpNames: false,
};
const send = async (change: object = {}, id = lesson.id) => {
  const request = new Request(`http://x.test/api/board/${id}/session`, {
    method: "POST",
    headers: { "x-real-ip": `front-${++caller}` },
    body: JSON.stringify({ ...good, ...change }),
  });
  const res = await POST(request, { params: Promise.resolve({ id }) });
  return { status: res.status, body: await res.json() };
};
const board = async (more = ""): Promise<ClassBoard> => {
  const res = await GET(new Request(`http://x.test/api/board/${lesson.id}?key=secret${more}`), { params: Promise.resolve({ id: lesson.id }) });
  return (await res.json()).board;
};

beforeEach(async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test");
  store = shared.__cavangStore = memoryStore();
  shared.__cavangLessons = undefined;
  await store.addLesson({ lesson, teacherKey: "secret" });
  callModel.mockReset();
  finds(claim("k1", "nước ở sông bốc hơi"), claim("k2", "mây là khói", "taught_wrong"));
});
afterEach(() => {
  vi.unstubAllEnvs();
  shared.__cavangStore = before;
  shared.__cavangLessons = undefined;
});

it("stores one report for each pupil the goldfish learnt from, and the board shows them", async () => {
  expect(await send()).toEqual({ status: 200, body: { ok: true, pupils: 2, sentences: 2, wrong: 1 } });
  expect(callModel).toHaveBeenCalledTimes(1);
  const { students, perPoint } = await board();
  expect(students.map((s) => [s.name, s.inClass, s.right])).toEqual([["Bảo", true, 0], ["Lan", true, 1]]);
  expect(perPoint[1].wrongQuotes).toEqual([{ quote: "mây là khói", studentName: "Bảo" }]);
  // The model is shown sentences, not who said them.
  expect(JSON.stringify(callModel.mock.lastCall)).not.toMatch(/Lan|Bảo|Chi|seat/);
});

it.each([
  ["no key", { key: undefined }, lesson.id, 400],
  ["a wrong key", { key: "sample" }, lesson.id, 404],
  ["an unknown lesson", {}, "NONE-0000", 404],
  ["a built-in lesson", { key: "sample" }, "NUOC-1001", 400],
])("refuses %s, with no model call and nothing counted or stored", async (_, change, id, status) => {
  const answer = await send(change, id);
  expect([answer.status, answer.body.ok]).toEqual([status, false]);
  expect(callModel).not.toHaveBeenCalled();
  expect(await store.readCounter("report", dayKey(Date.now()))).toBe(0);
  expect(await store.listReports(id)).toEqual([]);
});

it("ignores claims and marks sent by the browser", async () => {
  finds();
  const claims = [{ pointId: "k1", verdict: "right", quote: "nước ở sông bốc hơi", speakerId: "seat-4" }];
  expect((await send({ claims, quiz: { right: 3 } })).body).toEqual({ ok: true, pupils: 0, sentences: 0, wrong: 0 });
  expect(await store.listReports(lesson.id)).toEqual([]);
});

it("replaces a session saved again, also for a pupil who is no longer in it", async () => {
  await send();
  await send();
  expect((await board()).students).toHaveLength(2);
  finds(claim("k1", "nước ở sông bốc hơi"));
  await send({ sentences: [good.sentences[0]] });
  expect((await board()).students.map((s) => s.name)).toEqual(["Lan"]);
  expect(JSON.stringify(await store.listReports(lesson.id))).not.toMatch(/khói|Bảo/);
  await send({ session: "session-0002", sentences: [{ ...good.sentences[0], name: "Mai" }] });
  expect((await board()).students.map((s) => s.name)).toEqual(["Lan", "Mai"]);
});

it("points out the session asked for, and no other", async () => {
  await send();
  await send({ session: "session-0002", sentences: [{ ...good.sentences[1], name: "Mai" }, good.sentences[0]] });
  const tagged = async (more?: string) => (await board(more)).students.filter((s) => s.justTaught).map((s) => s.name);
  expect(await tagged("&session=session-0002")).toEqual(["Lan", "Mai"]);
  expect((await board("&session=session-0002")).perPoint[1].wrongQuotes[0]).toEqual({ quote: "mây là khói", studentName: "Mai", justTaught: true });
  expect(await tagged()).toEqual([]);
  expect(await tagged("&session=")).toEqual([]);
});

it("takes a session as large as the re-read before the quiz, and nothing larger", async () => {
  finds();
  const many = (n: number, text: string) => Array.from({ length: n }, () => ({ seat: 1, name: "ệ".repeat(60), text }));
  expect((await send({ sentences: many(400, "ệ".repeat(100)) })).status).toBe(200);
  expect((await send({ sentences: many(401, "a") })).body.code).toBe("too_long");
  expect((await send({ sentences: many(21, "a".repeat(2_000)) })).body.code).toBe("too_long");
  expect((await send({ sentences: many(1, "a".repeat(2_001)) })).body.code).toBe("bad_request");
  expect((await send({ sentences: many(1, "a"), filler: "a".repeat(300_000) })).body.code).toBe("too_long");
  expect((await send({ sentences: [] })).body.code).toBe("bad_request");
  expect((await send({ session: "../../lessons" })).body.code).toBe("bad_request");
  expect(callModel).toHaveBeenCalledTimes(1);
});

it("counts one re-read and one report for each pupil, and stores nothing when the day has no room for all", async () => {
  await send();
  const today = dayKey(Date.now());
  expect([await store.readCounter("audit", today), await store.readCounter("report", today)]).toEqual([1, 2]);
  vi.stubEnv("CAVANG_CAP_REPORT", "3");
  expect((await send({ session: "session-0002" })).body.code).toBe("daily_cap");
  expect(await store.listReports(lesson.id)).toHaveLength(2);
  vi.stubEnv("CAVANG_CAP_REPORT", "9");
  vi.stubEnv("CAVANG_CAP_AUDIT", "1");
  callModel.mockClear();
  expect((await send()).body.code).toBe("daily_cap");
  expect(callModel).not.toHaveBeenCalled();
});

it("stores nothing when the re-read fails, and answers in time when it hangs", async () => {
  callModel.mockResolvedValue({ ok: false, code: "model_failed", message: "x" });
  expect((await send()).status).toBe(502);
  expect(await store.listReports(lesson.id)).toEqual([]);
  callModel.mockReturnValue(new Promise(() => {}));
  vi.useFakeTimers();
  try {
    let status = 0;
    void send().then((r) => (status = r.status));
    await vi.advanceTimersByTimeAsync(54_999);
    expect(status).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(status).toBe(502);
  } finally {
    vi.useRealTimers();
  }
});
