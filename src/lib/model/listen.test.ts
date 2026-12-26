import { beforeEach, describe, expect, it, vi } from "vitest";
import { lesson, say } from "../engine/fixtures";
import { sampleLesson } from "../samples/lessons";
import type { ListenRequest, ListenResponse } from "../types";
import { LIVE_CEILING_MS } from "./config";
import { listen } from "./listen";

const callModel = vi.hoisted(() => vi.fn());
vi.mock("./call", () => ({ callModel }));

const claim = (point_id: string, quote: string, verdict = "taught_right") => ({
  point_id, quote, verdict, fish_believes: `Mình nghĩ ${quote}`,
});
const output = (claims: object[]) => ({ heard: [{ id: "u1", kind: "states", about: "", claims }] });
function modelSays(...claims: object[]) {
  callModel.mockResolvedValue({ ok: true, ms: 7, output: output(claims) });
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

it("writes the goldfish's line itself, and says so", async () => {
  modelSays(claim("k1", "nước bốc hơi"));
  const { reply, counts } = await ask();
  expect(reply).toEqual({ mood: "delighted", text: "«nước bốc hơi». Mình ghi vô vở rồi nè! Rồi sao nữa bạn?", asksAbout: null, replaced: true });
  expect(counts).toEqual({ model: "claude-haiku-5-5", ms: 7, proposed: 1, kept: 1, thrownOut: {}, lineReplaced: true });
});

it("picks the line by the whole session's count, and answers when the model says nothing", async () => {
  modelSays();
  expect((await ask()).reply?.text).toBe("Câu đó mình chưa ghi được gì hết á. Bạn dạy mình về bài hôm nay đi!");
  expect((await ask({ sentenceCount: 14 })).reply?.text).toBe("Mình nghe mà chưa biết ghi gì vô vở. Bạn kể thêm về bài hôm nay nha?");
});

it("does not show the model the sentence behind a belief", async () => {
  modelSays();
  const { reply } = await ask({ believed: [{ pointId: "k1", verdict: "right", said: "nước bốc hơi" }] });
  expect(reply?.text).toContain("ghi rồi");
  expect(JSON.parse(callModel.mock.lastCall![4]).goldfish_believes).toEqual([{ point_id: "k1", taught: "right" }]);
});

it("names the ideas the child took back, and only then", async () => {
  modelSays(claim("k2", "hơi nước lạnh thành mây"));
  const believed = [{ pointId: "k3", verdict: "wrong" as const, said: "mây là khói", quote: "mây là khói" }];
  const say2 = (text: string) => ({ believed, utterances: [say("u1", "mây là khói"), say("u2", text)], newUtteranceIds: ["u2"] });
  expect((await ask(say2("mây hổng phải khói đâu, hơi nước lạnh thành mây"))).withdrawn).toEqual(["k3"]);
  expect(await ask(say2("hơi nước lạnh thành mây"))).not.toHaveProperty("withdrawn");
});

it("counts what the model proposed, in both modes, and strips the openings of the kept beliefs", async () => {
  const claims = [claim("k1", "nước bốc"), claim("k1", "nước bốc hơi"), claim("k2", "không hề nói"), claim("k9", "bốc hơi")];
  for (const mode of ["live", "audit"] as const) {
    callModel.mockResolvedValue({ ok: true, ms: 7, output: mode === "live" ? output(claims) : { claims } });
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
  const then = (...claims: object[]) => callModel.mockResolvedValueOnce({ ok: true, ms: 5, output: output(claims) });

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

describe("a sentence about the lesson that left no line", () => {
  const heard = (claims: object[], about = "mây", kind = "states") => ({ ok: true, ms: 5, output: { heard: [{ id: "u1", kind, about, claims }] } });
  const cotton = { utterances: [say("u1", "mây là bông gòn")] };

  it("is read once more, with time to think, and what that finds is written down", async () => {
    callModel.mockResolvedValueOnce(heard([])).mockResolvedValueOnce(heard([claim("k2", "mây là bông gòn", "taught_wrong")]));
    const { claims, reply, counts } = await ask(cotton);
    expect(claims.map((c) => [c.pointId, c.verdict])).toEqual([["k2", "wrong"]]);
    expect(reply?.text).toContain("«mây là bông gòn»");
    expect(counts).toMatchObject({ ms: 10, proposed: 1, kept: 1, thrownOut: {} });
    expect(callModel.mock.calls.map((c) => c[0])).toEqual(["listen-live", "listen-again"]);
  });

  it("also when code refused what the first reading quoted; and it stays empty when the second finds nothing or fails", async () => {
    callModel.mockResolvedValueOnce(heard([claim("k2", "mây là bông")])).mockResolvedValueOnce(heard([]));
    expect((await ask({ utterances: [say("u1", "mây bông gòn")] })).claims).toEqual([]);
    callModel.mockResolvedValueOnce(heard([])).mockResolvedValueOnce({ ok: false, code: "model_failed", message: "" });
    expect((await ask(cotton)).claims).toEqual([]);
    expect(callModel).toHaveBeenCalledTimes(4);
  });

  it("is given up at the ceiling: the answer is the line for nothing written down, and the wait is counted", async () => {
    let now = 0;
    const clock = vi.spyOn(performance, "now").mockImplementation(() => now);
    callModel.mockImplementationOnce(async () => ((now = 2_000), heard([])));
    callModel.mockImplementationOnce(async (...args) => ((now += args[5]), { ok: false, code: "model_failed", message: "" }));
    const { claims, reply, counts } = await ask(cotton);
    expect(callModel.mock.lastCall![5]).toBe(LIVE_CEILING_MS - 2_000);
    expect([claims, reply?.mood, counts?.again]).toEqual([[], "confused", { ms: LIVE_CEILING_MS - 2_000, tooLate: true }]);
    // The first reading alone took nearly all of it: no second one is begun.
    callModel.mockClear();
    callModel.mockImplementationOnce(async () => ((now += LIVE_CEILING_MS - 500), heard([])));
    expect((await ask(cotton)).counts).not.toHaveProperty("again");
    expect(callModel).toHaveBeenCalledTimes(1);
    clock.mockRestore();
  });

  it("is not read again when its line gave way to a later sentence on the same idea", async () => {
    const entry = (id: string, quote: string, verdict: string) => ({ id, kind: "states", about: "mây", claims: [claim("k2", quote, verdict)] });
    callModel.mockResolvedValueOnce({ ok: true, ms: 5, output: { heard: [entry("u1", "mây là bông gòn", "taught_wrong"), entry("u2", "hơi nước lạnh thành mây", "taught_right")] } });
    const both = { utterances: [say("u1", "mây là bông gòn"), say("u2", "hơi nước lạnh thành mây")], newUtteranceIds: ["u1", "u2"] };
    expect((await ask(both)).claims.map((c) => [c.utteranceId, c.verdict])).toEqual([["u2", "right"]]);
    expect(callModel).toHaveBeenCalledTimes(1);
  });

  it("is not read again when it is no statement about the lesson, says again what is held, or the caller may not", async () => {
    for (const silent of [heard([], "", "states"), heard([], "mây", "asks"), heard([], "mây", "vague")]) {
      callModel.mockResolvedValueOnce(silent);
      await ask(cotton);
    }
    callModel.mockResolvedValue(heard([]));
    await ask({ utterances: [say("u1", "cái mình nói về mây sai rồi")] });
    await ask({ ...cotton, believed: [{ pointId: "k2", verdict: "wrong", said: "mây là bông gòn đó" }] });
    await listen(request(cotton), 1, undefined, async () => false);
    expect(callModel).toHaveBeenCalledTimes(6);
  });
});
