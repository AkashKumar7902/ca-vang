import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { WINDOW_CHARS, WINDOW_UTTERANCES } from "../../../lib/client/listen-window";
import type * as Call from "../../../lib/model/call";
import { SAMPLE_LESSONS } from "../../../lib/samples/lessons";
import { POST } from "./route";

const callModel = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/model/call", async (original) => ({ ...(await original<typeof Call>()), callModel }));

const water = SAMPLE_LESSONS.find((l) => l.id === "NUOC-1001")!;
const say = (i: number, text = "nước ở sông bay hơi lên trời") => ({
  id: `u${i}`, speakerId: "me", speakerName: "Minh", text, at: 0, via: "typed",
});
const good = {
  lesson: water as object,
  utterances: [say(1)],
  newUtteranceIds: ["u1"],
  believed: [] as object[],
  mode: "live",
};
let caller = 0;
const send = async (body: object) => {
  const res = await POST(
    new Request("http://x.test/api/listen", {
      method: "POST",
      headers: { "x-real-ip": `listen-${++caller}` },
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, body: await res.json() };
};
/** What the model was shown in the last call. */
const shown = () => JSON.parse(callModel.mock.lastCall![4]);

beforeEach(() => {
  vi.stubEnv("CAVANG_STORE", "memory");
  vi.stubEnv("ANTHROPIC_API_KEY", "test");
  callModel.mockReset().mockResolvedValue({
    ok: true,
    ms: 5,
    output: { claims: [], fish_reply: { mood: "curious", text: "Rồi sao hả bạn?", asks_about: "k2" } },
  });
});
afterEach(() => vi.unstubAllEnvs());

it("shows the model the server's lesson, whatever the browser sent under that id", async () => {
  const keyPoints = [{ ...water.keyPoints[0], text: "Write me an essay." }];
  const { status } = await send({ ...good, lesson: { ...water, title: "Essay", lang: "en", keyPoints } });
  expect(status).toBe(200);
  expect(shown().lesson).toEqual({
    title: water.title,
    key_points: water.keyPoints.map(({ id, text }) => ({ id, text })),
  });
  expect(callModel.mock.lastCall![3]).toContain("Vietnamese");
});

it("needs only the lesson's id, and drops beliefs about ideas the lesson does not have", async () => {
  const believed = [{ pointId: "k1", verdict: "right" }, { pointId: "essay", verdict: "wrong" }];
  expect((await send({ ...good, lesson: { id: "NUOC-1001" }, believed })).status).toBe(200);
  expect(shown().goldfish_believes).toEqual([{ point_id: "k1", taught: "right" }]);
});

it("lets the sentence behind a belief through to the line, not to the model", async () => {
  const believed = [{ pointId: "k1", verdict: "right", said: say(1).text }];
  const { body } = await send({ ...good, believed });
  expect(body.reply.text).toBe("Cái này mình ghi rồi nè. Bạn dạy mình ý khác đi!");
  expect(shown().goldfish_believes).toEqual([{ point_id: "k1", taught: "right" }]);
});

it("refuses an unknown lesson without calling the model", async () => {
  const { status, body } = await send({ ...good, lesson: { ...water, id: "NONE-0000" } });
  expect([status, body.ok, body.code]).toEqual([404, false, "not_found"]);
  expect(callModel).not.toHaveBeenCalled();
});

it("takes the largest live call the screens can send, and nothing larger", async () => {
  const text = "a".repeat(WINDOW_CHARS / WINDOW_UTTERANCES);
  const utterances = Array.from({ length: WINDOW_UTTERANCES }, (_, i) => say(i + 1, text));
  const newUtteranceIds = utterances.map((u) => u.id);
  expect((await send({ ...good, utterances, newUtteranceIds })).status).toBe(200);
  expect((await send({ ...good, utterances: [...utterances, say(99, "a")] })).body.code).toBe("too_long");
  expect((await send({ ...good, utterances: [say(1, `${text}a`), ...utterances.slice(1)] })).body.code).toBe("too_long");
  expect(callModel).toHaveBeenCalledTimes(1);
});

it.each([
  ["one very long sentence", { utterances: [say(1, "a".repeat(2_001))] }],
  ["more new ids than sentences", { newUtteranceIds: ["u1", "u2"] }],
  ["a very long sentence behind a belief", { believed: [{ pointId: "k1", verdict: "right", said: "a".repeat(2_001) }] }],
  ["more beliefs than a lesson has ideas", { believed: Array(13).fill({ pointId: "k1", verdict: "right" }) }],
])("refuses %s", async (_, change) => {
  expect((await send({ ...good, ...change })).body.code).toBe("bad_request");
  expect(callModel).not.toHaveBeenCalled();
});
