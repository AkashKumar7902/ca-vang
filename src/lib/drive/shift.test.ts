import { expect, it } from "vitest";
import { recorded } from "./chips";
import { fare, tin, tip } from "./shift";
import { FINES } from "./types";

const clean = recorded("roundabout.vi.3");
const ranRed = recorded("amber.vi.1");
const asked = recorded("red_right.vi.2");
const stuck = recorded("amber.vi.a2");

it("the meter starts at one price and climbs by the distance", () => {
  expect([0, 500, 501, 600, 1300].map((m) => fare(m).vnd)).toEqual([12_000, 12_000, 14_000, 14_000, 28_000]);
});

it("fares and tips are marked as play money", () => {
  expect(fare(900).play).toBe(true);
  expect(tip([clean]).play).toBe(true);
  expect(tin([fare(900)], []).takings.play).toBe(true);
});

it("a tip only for a smooth trip", () => {
  expect(tip([clean, clean]).vnd).toBeGreaterThan(0);
  for (const bad of [ranRed, asked, stuck]) expect(tip([clean, bad]).vnd).toBe(0);
});

it("a fine is the decree's range, and what is owed is a range too", () => {
  const { fines, owed } = tin([fare(500), fare(500)], [clean, ranRed, stuck, asked]);
  expect(fines).toEqual({ minVnd: FINES.signal.minVnd, maxVnd: FINES.signal.maxVnd });
  expect(owed).toEqual({ minVnd: 17_976_000, maxVnd: 19_976_000 });
  expect(tin([], [ranRed, recorded("roundabout.vi.1")]).fines).toEqual({ minVnd: 22_000_000, maxVnd: 26_000_000 });
});

it("owes nothing without a fine, or once the takings cover the highest", () => {
  expect(tin([fare(500)], [clean, stuck])).toMatchObject({ fines: null, owed: null });
  expect(tin([{ play: true, vnd: 20_000_000 }], [ranRed]).owed).toBeNull();
  expect(tin([{ play: true, vnd: 19_000_000 }], [ranRed]).owed).toEqual({ minVnd: 0, maxVnd: 1_000_000 });
});
