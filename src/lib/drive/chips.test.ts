import { describe, expect, it } from "vitest";
import { DRIVE_LESSON_ID, ENDINGS, ROUTE, type AskId } from "./types";
import { DRIVE } from "../samples/drive";
import { CHIPS, chipsFor, INTRO_RIDE, introRide, OPENERS, recorded, SAMPLE_TEST, sampleTest, withoutOpener } from "./chips";
import { slipFor, totals } from "./law";

it("reads the right lesson", () => expect(DRIVE.id).toBe(DRIVE_LESSON_ID));

describe("the recordings", () => {
  it.each(CHIPS.map((c) => [c.id, c] as const))("%s has one, and it is what was wanted", (id, chip) => {
    const ride = recorded(id);
    expect(ride).toMatchObject({ scene: chip.scene, ending: chip.want.ending, outcome: chip.want.outcome, ask: chip.want.ask ?? null, sentence: 0 });
    expect(chip.say).toContain(ride.quote);
    expect(ENDINGS[ride.ending].scene).toBe(chip.scene);
    if (ride.outcome !== "ask") expect(slipFor(ride).quote).toBe(ride.quote);
  });
  it("moves a ride to where its sentence stands in the visit", () => {
    expect(recorded("amber.vi.1", 4).sentence).toBe(4);
    expect(recorded("amber.vi.1").sentence).toBe(0);
    expect(() => recorded("amber.vi.9")).toThrow();
  });
});

describe("which sentences are offered", () => {
  it("three at every junction in both languages, never an answer", () => {
    for (const scene of ROUTE)
      for (const lang of ["vi", "en"] as const)
        for (const open of [null, "unclear", "untaught"] as (AskId | null)[]) {
          const chips = chipsFor(scene, lang, open);
          expect(chips.map((c) => c.id)).toEqual(["1", "2", "3"].map((n) => `${scene}.${lang}.${n}`));
          for (const c of chips) expect(c.say).toBe(OPENERS[scene][lang] + c.label);
        }
  });
  it("two answers while a question is open, the first a pass and the second not", () => {
    for (const [scene, open] of [["amber", "amber_where"], ["amber", "amber_before_line"], ["red_right", "red_turn"], ["ambulance", "ambulance_how"]] as const)
      for (const lang of ["vi", "en"] as const) {
        const outcomes = chipsFor(scene, lang, open).map((c) => recorded(c.id).outcome);
        expect(outcomes).toHaveLength(2);
        expect(outcomes[0]).toBe("pass");
        expect(["fine", "wrong"]).toContain(outcomes[1]);
      }
  });
});

it("the first ride is the recorded one, and the sample test adds up as designed", () => {
  for (const lang of ["vi", "en"] as const) {
    expect(introRide(lang)).toEqual(recorded(`amber.${lang}.1`));
    expect(sampleTest(lang).map((r) => r.scene)).toEqual([...ROUTE]);
    expect(sampleTest(lang).map((r) => r.outcome)).toEqual(["fine", "ask", "pass", "fine", "pass", "pass"]);
    expect(totals(sampleTest(lang))).toEqual({ passed: 3, fineMinVnd: 22_000_000, fineMaxVnd: 26_000_000, pointsLost: 4, pointsLeft: 8 });
  }
  expect(INTRO_RIDE.quote).toBe("chạy lẹ qua cho kịp");
  expect(SAMPLE_TEST).toHaveLength(6);
});

it("a quote loses the opener and nothing else", () => {
  expect(withoutOpener("Đèn vàng thì chạy lẹ", "amber")).toBe("chạy lẹ");
  expect(withoutOpener("Đèn vàng thì chạy", "amber")).toBe("Đèn vàng thì chạy"); // one word says too little alone
  expect(withoutOpener("Gặp đèn vàng thì chạy lẹ", "amber")).toBe("Gặp đèn vàng thì chạy lẹ");
});
