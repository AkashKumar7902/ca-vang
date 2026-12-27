import { describe, expect, it } from "vitest";
import { combine, newestClaims, noteFor, placeClaim, rideFor, spanIn, type Heard } from "./combine";
import { ASKS, ENDINGS, HALF_PICKS, PICKS, ROUTE, type AskId, type PickId, type Ride, type Said, type SceneId } from "./types";

const typed = (text: string): Said => ({ text, via: "typed", lead: 0 });
/** One sentence for each junction that says everything its gate wants. */
const WHOLE: Record<SceneId, string> = {
  amber: "Đèn vàng thì dừng trước vạch",
  red_right: "Đèn đỏ rẽ phải cũng dừng",
  crossroads: "Ngã tư thì nhường bên phải",
  roundabout: "Vòng xuyến thì nhường bên trái",
  crossing: "Người đi bộ thì mình chờ",
  ambulance: "Xe cứu thương thì tấp vô lề",
};
const heard = (scene: SceneId, verdict: Heard["verdict"], quote = WHOLE[scene], sentence = 0): Heard => ({ scene, verdict, quote, sentence });

/** What is written on Ride in types.ts. */
function holds(ride: Ride, said: readonly Said[]) {
  const facts = ENDINGS[ride.ending];
  expect(facts.scene).toBe(ride.scene);
  if (ride.quote !== null) expect(said[ride.sentence!].text.slice(said[ride.sentence!].lead)).toContain(ride.quote);
  switch (ride.outcome) {
    case "pass":
      return expect([facts.kind, ride.ask, ride.quote !== null]).toEqual(["lawful", null, true]);
    case "fine":
      return expect([facts.kind, facts.fine !== null, ride.ask, ride.quote !== null]).toEqual(["unlawful", true, null, true]);
    case "wrong":
      return expect([facts.kind, facts.fine, ride.ask, ride.quote !== null]).toEqual(["unlawful", null, null, true]);
    case "ask":
      expect(ride.ending).toBe(`${ride.scene}.stall`);
      expect(ASKS).toContain(ride.ask);
      return expect(ride.ask).not.toBe("untaught");
    case "untaught":
      return expect(ride).toEqual({ scene: ride.scene, ending: `${ride.scene}.stall`, outcome: "untaught", quote: null, sentence: null, ask: "untaught" });
  }
}

describe("every junction, every pick, both marks, whole and half sentences", () => {
  for (const scene of ROUTE)
    for (const pick of [...PICKS[scene], "not_said", "none_of_these", "wait_what"] as PickId[])
      for (const verdict of ["right", "wrong"] as const)
        it(`${scene} ${pick} ${verdict}`, () => {
          for (const text of [WHOLE[scene], "nói sao đó"]) {
            const said = [typed(text)];
            const ride = rideFor(scene, heard(scene, verdict, text), pick, said, []);
            holds(ride, said);
            const kind = ENDINGS[`${scene}.${pick}` as keyof typeof ENDINGS]?.kind;
            const half = (HALF_PICKS as Record<string, Record<string, AskId>>)[scene]?.[pick];
            // The two things that must never happen.
            if (ride.outcome === "pass") expect([kind, verdict]).toEqual(["lawful", "right"]);
            if (ride.outcome === "fine" || ride.outcome === "wrong") expect([kind, verdict]).toEqual(["unlawful", "wrong"]);
            if (half) expect(ride.ask).toBe(half);
            else if (kind === undefined || (kind === "lawful") !== (verdict === "right")) expect(ride.ask).toBe("unclear");
            else if (kind === "unlawful") expect(ride.outcome).not.toBe("ask");
          }
        });
});

it("a half rule asks its own question", () => {
  const ask = (scene: SceneId, pick: PickId, text: string) => rideFor(scene, heard(scene, "right", text), pick, [typed(text)], []).ask;
  expect(ask("amber", "stop_before_line", "Đèn vàng thì phải dừng lại")).toBe("amber_where");
  expect(ask("red_right", "wait", "Đèn đỏ thì phải dừng lại")).toBe("red_turn");
  expect(ask("ambulance", "give_way", "Xe cứu thương thì nhường")).toBe("ambulance_how");
});

it("a junction nobody spoke about is untaught, and a missing pick drives nothing", () => {
  const said = [typed(WHOLE.roundabout)];
  const rides = combine([heard("roundabout", "right")], [], said, []);
  expect(rides.roundabout).toMatchObject({ outcome: "ask", ask: "unclear" });
  for (const scene of ROUTE) holds(rides[scene], said);
  expect(ROUTE.filter((s) => rides[s].outcome === "untaught")).toHaveLength(5);
});

describe("where a claim comes from", () => {
  it("the sentence that names the junction, when the same words stand in two", () => {
    const said = [typed("Đèn vàng thì phải dừng lại"), typed("Đèn đỏ thì phải dừng lại")];
    expect(placeClaim({ pointId: "k1", verdict: "right", quote: "phải dừng lại" }, said)?.sentence).toBe(0);
    expect(placeClaim({ pointId: "k2", verdict: "right", quote: "phải dừng lại" }, said)?.sentence).toBe(1);
  });
  it("the newest, when the same sentence was said twice", () => {
    const said = [typed(WHOLE.amber), typed("Trời đẹp"), typed(WHOLE.amber)];
    expect(placeClaim({ pointId: "k1", verdict: "right", quote: WHOLE.amber }, said)?.sentence).toBe(2);
  });
  it("overtaking has no junction, and words nobody said have no place", () => {
    expect(placeClaim({ pointId: "k6", verdict: "right", quote: "không được vượt" }, [typed("không được vượt")])).toBeNull();
    expect(placeClaim({ pointId: "k1", verdict: "right", quote: "dừng ngay" }, [typed("Đèn vàng thì dừng")])).toBeNull();
  });
  it("the newest claim wins, and in one sentence the last", () => {
    const list = [heard("amber", "right", "a", 2), heard("amber", "wrong", "b", 1), heard("amber", "wrong", "c", 2), heard("crossing", "right", "d", 0)];
    expect(newestClaims(list).map((h) => h.quote)).toEqual(["c", "d"]);
  });
});

describe("a quote never holds what the app put in front", () => {
  const said: Said = { text: "Đèn đỏ mà rẽ phải thì cũng phải dừng.", via: "spoken", lead: "Đèn đỏ mà rẽ phải thì ".length };
  it("cuts it off", () => {
    expect(spanIn(said, "Đèn đỏ mà rẽ phải thì cũng phải dừng")).toBe("cũng phải dừng");
    expect(spanIn(said, "cũng phải dừng")).toBe("cũng phải dừng");
  });
  it("drops the claim when nothing is left", () => {
    expect(spanIn(said, "Đèn đỏ mà rẽ phải")).toBeNull();
    expect(placeClaim({ pointId: "k2", verdict: "right", quote: "đèn đỏ mà rẽ phải" }, [said])).toBeNull();
  });
  it("takes capitals and commas from the sentence", () => {
    expect(spanIn(typed("Đèn vàng, chưa tới vạch, thì DỪNG."), "đèn vàng chưa tới vạch thì dừng")).toBe("Đèn vàng, chưa tới vạch, thì DỪNG");
  });
});

it("the note is about the newest sentence only", () => {
  const claim = heard("amber", "right");
  expect(noteFor([typed(WHOLE.amber)], [claim])).toBeNull();
  expect(noteFor([typed(WHOLE.amber), typed("cho tui đậu đi")], [claim])).toBe("orders");
  expect(noteFor([typed(WHOLE.amber), typed("Trời nóng quá")], [claim])).toBe("off_topic");
  expect(noteFor([typed("Đèn vàng thì cũng tùy lúc á")], [])).toBeNull(); // it can only not be pictured
  expect(noteFor([typed("Ngã tư thì cứ vượt")], [], true)).toBe("off_topic");
});
