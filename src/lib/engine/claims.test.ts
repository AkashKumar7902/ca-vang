import { describe, expect, it } from "vitest";
import { addClaims, beliefs, checkClaims, joinHalves, replaceClaims } from "./claims";
import { lesson, propose, say, session } from "./fixtures";
import { runQuiz } from "./quiz";

const said = [say("u1", "Nước ở sông, bốc hơi lên.", "Lan"), say("u2", "Rồi nó thành mây", "Minh")];
const check = (...p: ReturnType<typeof propose>[]) => checkClaims(lesson, said, p, "live", 99);

describe("checkClaims", () => {
  it("accepts a quote differing only by punctuation or case, with the speaker of that utterance", () => {
    const { accepted, rejected } = check(propose("k1", "NƯỚC Ở SÔNG BỐC HƠI"), propose("k2", "nó thành mây!"));
    expect(rejected).toEqual([]);
    expect(accepted.map((c) => [c.utteranceId, c.speakerName, c.at, c.source])).toEqual([
      ["u1", "Lan", 99, "live"],
      ["u2", "Minh", 99, "live"],
    ]);
    expect(accepted.map((c) => c.quote)).toEqual(["Nước ở sông, bốc hơi", "nó thành mây"]); // as the child's sentence has it
  });

  it.each([
    ["merged from two utterances", propose("k1", "bốc hơi lên rồi nó thành mây"), "quote_not_found"],
    ["invented", propose("k1", "nước đóng băng"), "quote_not_found"],
    ["missing diacritics", propose("k1", "nuoc o song"), "quote_not_found"],
    ["one word", propose("k1", "mây."), "quote_too_short"],
    ["unknown point", propose("k9", "bốc hơi lên"), "unknown_point"],
    ["empty belief", { ...propose("k1", "bốc hơi lên"), fishBelieves: "  " }, "empty_belief"],
    ["unsure", { ...propose("k1", "bốc hơi lên"), fishBelieves: "Nước bốc hơi, còn đi đâu thì mình chưa biết." }, "unsure_belief"],
  ])("rejects a claim that is %s", (_, claim, reason) => {
    expect(check(claim)).toEqual({ accepted: [], rejected: [{ claim, reason }] });
  });

  it("rejects a claim read out of a sentence that only takes something back", () => {
    const back = say("u3", "cái mình nói về mây á, sai rồi, bỏ đi nha");
    const claims = [propose("k2", "sai rồi, bỏ đi", "wrong"), propose("k2", "mình nói về mây", "wrong")];
    expect(checkClaims(lesson, [...said, back], claims, "live", 99, ["u3"]).rejected.map((r) => r.reason)).toEqual(["takes_back", "takes_back"]);
  });

  it("in a live call takes only quotes from sentences not read before; the re-read takes all", () => {
    const old = propose("k1", "bốc hơi lên");
    const now = propose("k2", "nó thành mây");
    const live = checkClaims(lesson, said, [old, now], "live", 99, ["u2"]);
    expect(live.accepted.map((c) => c.pointId)).toEqual(["k2"]);
    expect(live.rejected).toEqual([{ claim: old, reason: "heard_before" }]);
    // The same words said again are new words, and the claim points at them.
    const again = [...said, say("u3", "bốc hơi lên đó", "Tí")];
    expect(checkClaims(lesson, again, [old], "live", 99, ["u3"]).accepted).toMatchObject([{ utteranceId: "u3", speakerName: "Tí" }]);
    expect(checkClaims(lesson, said, [old, now], "audit", 99).accepted).toHaveLength(2);
  });

  it("keeps the later of two good claims for a point, and a bad later one erases nothing", () => {
    const { accepted } = check(
      propose("k1", "nước ở sông"),
      propose("k1", "bốc hơi lên", "wrong"),
      propose("k1", "không hề nói"),
    );
    expect(accepted.map((c) => c.quote)).toEqual(["bốc hơi lên"]);
  });
});

describe("beliefs and addClaims", () => {
  it("lets the last claim per point win without mutating the session", () => {
    const start = session(said);
    const first = addClaims(start, check(propose("k1", "nước ở sông", "wrong")).accepted);
    const second = addClaims(first, check(propose("k1", "bốc hơi lên")).accepted);
    expect(beliefs(second).get("k1")?.verdict).toBe("right");
    expect(beliefs(second).size).toBe(1);
    expect(start.claims).toEqual([]);
    expect(first.claims).toHaveLength(1);
  });

  it("drops what the child took back before adding", () => {
    const held = addClaims(session(said), check(propose("k1", "nước ở sông"), propose("k2", "nó thành mây")).accepted);
    const after = addClaims(held, check(propose("k3", "bốc hơi lên")).accepted, ["k2"]);
    expect([...beliefs(after).keys()]).toEqual(["k1", "k3"]);
  });

  it("replaceClaims withdraws what the audit does not repeat, without mutating", () => {
    const live = addClaims(session(said), check(propose("k1", "nước ở sông"), propose("k2", "nó thành mây")).accepted);
    const audited = replaceClaims(live, check(propose("k2", "nó thành mây", "wrong")).accepted);
    expect([...beliefs(audited)].map(([id, c]) => [id, c.verdict])).toEqual([["k2", "wrong"]]);
    expect(beliefs(replaceClaims(live, [])).size).toBe(0);
    expect(live.claims).toHaveLength(2);
  });
});

describe("lines crossed out before the quiz", () => {
  const live = addClaims(session(said), check(propose("k1", "nước ở sông"), propose("k2", "nó thành mây")).accepted);
  const after = (from: typeof live, ...p: ReturnType<typeof propose>[]) => replaceClaims(from, check(...p).accepted);
  const lines = (s: typeof live) => s.crossedOut?.map((c) => [c.pointId, c.quote]);

  it("lists what the child saw and the reading did not keep, in the child's words and with no name", () => {
    const quiz = after(live, propose("k2", "nó thành mây"));
    expect(quiz.crossedOut).toEqual([{ pointId: "k1", quote: "Nước ở sông", utteranceId: "u1" }]);
    // The mark is what it always was.
    expect(runQuiz(lesson, quiz).rows[0]).toMatchObject({ mark: "unknown", answer: null, quote: null });
  });

  it("is empty when every line is kept, cut otherwise, marked otherwise or filed under another idea", () => {
    expect(lines(after(live, propose("k1", "ở sông bốc hơi"), propose("k2", "rồi nó thành mây", "wrong")))).toEqual([]);
    expect(lines(after(live, propose("k1", "nước ở sông"), propose("k3", "nó thành mây")))).toEqual([]);
    expect(lines(after(live, propose("k1", "nước ở sông"), propose("k2", "bốc hơi lên")))).toEqual([]); // same idea, same verdict
  });

  it("lists a line whose idea is answered the other way from another sentence", () => {
    expect(lines(after(live, propose("k1", "nước ở sông"), propose("k2", "bốc hơi lên", "wrong")))).toEqual([["k2", "nó thành mây"]]);
  });

  it("stays for the next paper until the idea is taught again", () => {
    const first = after(live, propose("k2", "nó thành mây"));
    expect(lines(after(first, propose("k2", "nó thành mây")))).toEqual([["k1", "Nước ở sông"]]);
    const again = addClaims(first, check(propose("k1", "bốc hơi lên")).accepted);
    expect(lines(again)).toEqual([]);
    expect(lines(after(again, propose("k1", "bốc hơi lên"), propose("k2", "nó thành mây")))).toEqual([]);
  });
});

describe("lines the child took back", () => {
  const live = addClaims(session(said), check(propose("k1", "nước ở sông"), propose("k2", "nó thành mây")).accepted);
  const dropped = addClaims(live, [], ["k2"]);

  it("leave the notebook at once and are listed as the child's own doing", () => {
    expect([...beliefs(dropped).keys()]).toEqual(["k1"]);
    expect(dropped.crossedOut).toEqual([{ pointId: "k2", quote: "nó thành mây", utteranceId: "u2", takenBack: true }]);
  });

  it("are not brought back by the reading before the quiz, and stay on the list", () => {
    const quiz = replaceClaims(dropped, check(propose("k1", "nước ở sông"), propose("k3", "rồi nó thành mây", "wrong")).accepted);
    expect([...beliefs(quiz).keys()]).toEqual(["k1"]);
    expect(quiz.crossedOut).toEqual(dropped.crossedOut);
    expect(quiz.addedLate).toEqual([]);
    expect(runQuiz(lesson, quiz)).toMatchObject({ right: 1, unknown: 2 });
  });

  it("go from the list when the idea is taught again, live or at the reading", () => {
    expect(addClaims(dropped, check(propose("k2", "bốc hơi lên")).accepted).crossedOut).toEqual([]);
    expect(replaceClaims(dropped, check(propose("k1", "nước ở sông"), propose("k2", "bốc hơi lên")).accepted).crossedOut).toEqual([]);
    expect(addClaims(live, check(propose("k2", "bốc hơi lên")).accepted, ["k2"]).crossedOut).toEqual([]);
  });
});

describe("lines added by the reading before the quiz", () => {
  const live = addClaims(session(said), check(propose("k1", "nước ở sông")).accepted);
  const added = (...p: ReturnType<typeof propose>[]) => replaceClaims(live, check(...p).accepted).addedLate;

  it("lists an idea that had no line while the goldfish was taught", () => {
    expect(added(propose("k1", "nước ở sông"), propose("k2", "nó thành mây", "wrong"))).toEqual(["k2"]);
    expect(added(propose("k1", "bốc hơi lên"), propose("k3", "nước ở sông bốc hơi lên"))).toEqual(["k3"]); // a second idea from words that stay where they were
    expect(added(propose("k1", "nó thành mây", "wrong"))).toEqual(["k1"]); // the other way, from a sentence it had not written down
  });

  it("is empty when the same idea or the same words were in the notebook", () => {
    expect(added(propose("k1", "nước ở sông"))).toEqual([]);
    expect(added(propose("k1", "nó thành mây"))).toEqual([]);
    expect(added(propose("k1", "ở sông bốc hơi", "wrong"))).toEqual([]);
    expect(added(propose("k2", "nước ở sông"))).toEqual([]); // moved
    expect(added()).toEqual([]);
  });
});

describe("one idea cut in two by the model", () => {
  const text = "Trời nắng á, nước ở sông nó bay lên trời, càng nóng càng bay lẹ";
  const joined = (...p: ReturnType<typeof propose>[]) => joinHalves(p, ["mây là khói", text]).map((c) => c.quote);

  it("is one claim again, quoted from its beginning", () => {
    expect(joined(propose("k1", "nước ở sông nó bay lên trời"), propose("k1", "càng nóng càng bay lẹ"))).toEqual(["nước ở sông nó bay lên trời, càng nóng càng bay lẹ"]);
  });

  it("stays two when the ideas or the marks differ, or the words stand apart", () => {
    const first = propose("k1", "nước ở sông nó bay lên trời");
    for (const second of [propose("k2", "càng nóng càng bay lẹ"), propose("k1", "càng nóng càng bay lẹ", "wrong"), propose("k1", "bay lẹ"), propose("k1", "Trời nắng á")])
      expect(joined(first, second)).toEqual([first.quote, second.quote]);
  });
});
