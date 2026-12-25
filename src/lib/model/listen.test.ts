import { beforeEach, describe, expect, it, vi } from "vitest";
import { lesson, say } from "../engine/fixtures";
import { sampleLesson } from "../samples/lessons";
import type { ListenRequest, ListenResponse } from "../types";
import { listen } from "./listen";

const callModel = vi.hoisted(() => vi.fn());
vi.mock("./call", () => ({ callModel }));

const claim = (point_id: string, quote: string, verdict = "taught_right") => ({
  point_id, quote, verdict, fish_believes: `Mình nghĩ ${quote}`,
});
function modelSays(claims: object[], text: string, mood = "confused") {
  callModel.mockResolvedValue({ ok: true, ms: 7, output: { claims, fish_reply: { mood, text, asks_about: "k2" } } });
}
const request = (change: Partial<ListenRequest> = {}): ListenRequest => ({
  lesson,
  utterances: [say("u1", "nước bốc hơi á")],
  newUtteranceIds: ["u1"],
  believed: [],
  mode: "live",
  ...change,
});
const ask = async (change?: Partial<ListenRequest>) => (await listen(request(change), 1)) as ListenResponse;

beforeEach(() => callModel.mockReset());

it("never passes on the model's line or its mood, and says code wrote this one", async () => {
  modelSays([claim("k1", "nước bốc hơi")], "Hơi nước gặp lạnh thì sao?");
  const { reply, counts } = await ask();
  expect(reply).toEqual({ mood: "delighted", text: "«nước bốc hơi». Mình ghi vô vở rồi nè! Rồi sao nữa bạn?", asksAbout: null, replaced: true });
  expect(counts).toEqual({ model: "claude-haiku-5-5", ms: 7, proposed: 1, kept: 1, thrownOut: {}, lineReplaced: true });
});

it("picks the line by the whole session's count, and answers when the model says nothing", async () => {
  modelSays([], "");
  expect((await ask()).reply?.text).toBe("Câu đó mình chưa ghi được gì hết á. Bạn dạy mình về bài hôm nay đi!");
  expect((await ask({ sentenceCount: 14 })).reply?.text).toBe("Mình nghe mà chưa biết ghi gì vô vở. Bạn kể thêm về bài hôm nay nha?");
});

it("does not show the model the sentence behind a belief", async () => {
  modelSays([], "");
  const { reply } = await ask({ believed: [{ pointId: "k1", verdict: "right", said: "nước bốc hơi" }] });
  expect(reply?.text).toContain("ghi rồi");
  expect(JSON.parse(callModel.mock.lastCall![4]).goldfish_believes).toEqual([{ point_id: "k1", taught: "right" }]);
});

it("names the ideas the child took back, and only then", async () => {
  modelSays([claim("k2", "hơi nước lạnh thành mây")], "");
  const believed = [{ pointId: "k3", verdict: "wrong" as const, said: "mây là khói", quote: "mây là khói" }];
  const say2 = (text: string) => ({ believed, utterances: [say("u1", "mây là khói"), say("u2", text)], newUtteranceIds: ["u2"] });
  expect((await ask(say2("mây hổng phải khói đâu, hơi nước lạnh thành mây"))).withdrawn).toEqual(["k3"]);
  expect(await ask(say2("hơi nước lạnh thành mây"))).not.toHaveProperty("withdrawn");
});

it("counts what the model proposed, in both modes, and strips the openings of the kept beliefs", async () => {
  const claims = [claim("k1", "nước bốc"), claim("k1", "nước bốc hơi"), claim("k2", "không hề nói"), claim("k9", "bốc hơi")];
  modelSays(claims, "Rồi sao?");
  for (const mode of ["live", "audit"] as const) {
    const { claims: kept, counts } = await ask({ mode });
    expect(kept.map((c) => c.fishBelieves)).toEqual(["Nước bốc hơi"]);
    expect(counts).toMatchObject({
      proposed: 4, kept: 1, lineReplaced: mode === "live",
      thrownOut: { repeated: 1, quote_not_found: 1, unknown_point: 1 },
    });
  }
});

describe("a claim that would cross out a sentence, but whose words fit another idea", () => {
  const water = sampleLesson("NUOC-1001")!;
  const gone = "Nước mưa rơi xuống là hết luôn, biến mất tiêu";
  const heavy = "mưa là mấy giọt nước nặng quá nên rớt xuống";
  const change = (text = gone) => ({
    lesson: water,
    utterances: [say("u1", heavy), say("u2", text)],
    newUtteranceIds: ["u2"],
    believed: [{ pointId: "k3", verdict: "right" as const, said: heavy, quote: heavy }],
  });
  const then = (...claims: object[]) => callModel.mockResolvedValueOnce({ ok: true, ms: 5, output: { claims } });

  it("is read again with only that idea, and leaves the held sentence alone", async () => {
    then(claim("k3", gone, "taught_wrong"));
    then(claim("k4", gone, "taught_wrong"));
    const { claims, reply, counts } = await ask(change());
    expect(claims.map((c) => c.pointId)).toEqual(["k4"]);
    expect(reply?.text).toContain("«Nước mưa rơi xuống");
    expect(reply?.text).not.toContain("sửa lại");
    expect(counts).toMatchObject({ ms: 10, proposed: 1, kept: 1, thrownOut: {} });
    const { lesson: shown, goldfish_believes } = JSON.parse(callModel.mock.lastCall![4]);
    expect([shown.key_points.map((k: { id: string }) => k.id), goldfish_believes]).toEqual([["k4"], []]);
  });

  it("stands when the second reading finds nothing, fails, or is not allowed", async () => {
    then(claim("k3", gone, "taught_wrong"));
    then();
    expect((await ask(change())).claims.map((c) => c.pointId)).toEqual(["k3"]);
    then(claim("k3", gone, "taught_wrong"));
    callModel.mockResolvedValueOnce({ ok: false, code: "model_failed", message: "" });
    expect((await ask(change())).claims.map((c) => c.pointId)).toEqual(["k3"]);
    then(claim("k3", gone, "taught_wrong"));
    callModel.mockClear();
    const answer = (await listen(request(change()), 1, undefined, async () => false)) as ListenResponse;
    expect(answer.claims.map((c) => c.pointId)).toEqual(["k3"]);
    expect(callModel).toHaveBeenCalledTimes(1);
  });

  it("needs one reading only for a real change, for an idea not held yet, or when both ideas came back", async () => {
    const drops = "mưa là hạt nước trong mây nặng lên rồi rơi xuống";
    then(claim("k3", drops));
    expect((await ask(change(drops))).reply?.text).toContain("sửa lại");
    then(claim("k3", gone, "taught_wrong"));
    expect((await ask({ ...change(), believed: [] })).claims.map((c) => c.pointId)).toEqual(["k3"]);
    then(claim("k3", gone, "taught_wrong"), claim("k4", gone, "taught_wrong"));
    expect((await ask(change())).claims.map((c) => c.pointId)).toEqual(["k4"]);
    expect(callModel).toHaveBeenCalledTimes(3);
  });
});
