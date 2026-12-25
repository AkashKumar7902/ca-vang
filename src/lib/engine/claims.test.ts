import { describe, expect, it } from "vitest";
import { addClaims, beliefs, checkClaims, replaceClaims } from "./claims";
import { lesson, propose, say, session } from "./fixtures";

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
