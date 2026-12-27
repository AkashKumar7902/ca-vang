import { describe, expect, it } from "vitest";
import { DRIVE } from "../samples/drive";
import { fineFor, LAW, PAST_THE_LINE, slipFor, totals } from "./law";
import { ENDINGS, FINES, ROUTE, SCENES, type EndingId, type FineId, type Ride } from "./types";

const ride = (ending: EndingId): Ride => {
  const { scene, kind, fine } = ENDINGS[ending];
  if (kind === "stall") return { scene, ending, outcome: "ask", quote: null, sentence: 0, ask: "unclear" };
  return { scene, ending, outcome: kind === "lawful" ? "pass" : fine ? "fine" : "wrong", quote: "lời dặn", sentence: 0, ask: null };
};
const all = Object.keys(ENDINGS) as EndingId[];

it("every law sentence is the law's own, word for word", () => {
  for (const { text } of [...Object.values(LAW), PAST_THE_LINE]) expect(DRIVE.sourceText).toContain(text.vi);
});

it("and stands behind the rule its junction tests", () => {
  // The sentence of the source that holds the slip's words is the one the lesson quotes for that idea.
  const sentences = DRIVE.sourceText.split(/(?<=\.) /);
  for (const scene of ROUTE) {
    const point = DRIVE.keyPoints.find((k) => k.id === SCENES[scene].point)!;
    const at = sentences.findIndex((s) => s.includes(LAW[scene].text.vi));
    expect(at).toBeGreaterThanOrEqual(0);
    expect(sentences[at]).toContain(point.sourceQuote);
  }
});

it("the articles are the ones the text was copied from", () => {
  expect(ROUTE.map((s) => LAW[s].cite.vi)).toEqual(["Điều 11, khoản 4", "Điều 11, khoản 4", "Điều 22, khoản 2", "Điều 22, khoản 3", "Điều 15, khoản 3", "Điều 27, khoản 5"]);
  expect(LAW.ambulance.cite.en).toBe("Art. 27(5)");
});

// Read from the decree's text again on 27 Dec 2026, apart from the table in types.ts: Decree
// 168/2024, Art. 6, cl. 9(b), 5(o), 5(l), 6(b); points cl. 16(a) and (b). Decree 238/2026 changes none of them.
it.each<[FineId, number, number, number, string]>([
  ["signal", 18_000_000, 20_000_000, 4, "Nghị định 168/2024, Điều 6, khoản 9"],
  ["priority", 4_000_000, 6_000_000, 2, "Nghị định 168/2024, Điều 6, khoản 5"],
  ["pedestrian", 4_000_000, 6_000_000, 0, "Nghị định 168/2024, Điều 6, khoản 5"],
  ["emergency", 6_000_000, 8_000_000, 4, "Nghị định 168/2024, Điều 6, khoản 6"],
])("fine %s", (id, minVnd, maxVnd, points, vi) => {
  expect(fineFor(id)).toMatchObject({ id, minVnd, maxVnd, points, cite: { vi } });
});

describe("slips", () => {
  it("a fine is printed for a fined ride and for nothing else", () => {
    for (const ending of all.filter((e) => ENDINGS[e].kind !== "stall")) {
      const slip = slipFor(ride(ending));
      expect(slip.stamp).toBe({ pass: "pass", fine: "fine", wrong: "fail" }[ride(ending).outcome as "pass"]);
      expect(slip.fine?.id ?? null).toBe(ENDINGS[ending].fine);
      if (slip.fine) expect(slip.fine.minVnd).toBe(FINES[slip.fine.id].minVnd);
    }
  });
  it("the car stuck in the junction is told the other half of the rule", () => {
    expect(slipFor(ride("amber.stop_anywhere")).law).toBe(PAST_THE_LINE);
    expect(slipFor(ride("amber.go_through")).law).toBe(LAW.amber);
  });
  it("a question has no slip", () => {
    expect(() => slipFor(ride("amber.stall"))).toThrow();
  });
});

describe("the foot of the test sheet", () => {
  it("adds the fines and takes only the largest deduction", () => {
    const sheet = totals([ride("amber.go_through"), ride("red_right.stall"), ride("crossroads.yield_right"), ride("roundabout.yield_right"), ride("crossing.wait_for_people"), ride("ambulance.give_way")]);
    expect(sheet).toEqual({ passed: 3, fineMinVnd: 22_000_000, fineMaxVnd: 26_000_000, pointsLost: 4, pointsLeft: 8 });
  });
  it("counts nothing for a wrong ride without a fine, nor for points where the decree lists none", () => {
    expect(totals([ride("amber.stop_anywhere")])).toEqual({ passed: 0, fineMinVnd: 0, fineMaxVnd: 0, pointsLost: 0, pointsLeft: 12 });
    expect(totals([ride("crossing.honk_and_go")])).toMatchObject({ fineMinVnd: 4_000_000, pointsLeft: 12 });
  });
});
