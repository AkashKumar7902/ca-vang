import { describe, expect, it } from "vitest";
import { dayOf, droveClean, overnight, paleToday, saidAgain, struck, type History } from "./memory";
import { ROUTE } from "./types";

const D = (n: number) => dayOf(new Date(2026, 11, 28 + n)); // runs over the new year
const amber = (clean: number): History => ({ amber: { clean, last: D(0) } });

it.each([[1, 1], [2, 1], [3, 3], [5, 3], [6, 7], [20, 7]])("driven clean %i times it lasts %i days", (clean, days) => {
  expect(paleToday(amber(clean), D(days - 1))).toEqual([]);
  expect(paleToday(amber(clean), D(days))).toEqual(["amber"]);
});

it("forgets nothing the same day, nothing never driven clean, nothing when the clock goes back", () => {
  expect(paleToday(amber(1), D(0))).toEqual([]);
  expect(paleToday(amber(0), D(30))).toEqual([]);
  expect(paleToday(amber(1), D(-3))).toEqual([]);
  expect(paleToday({}, D(1))).toEqual([]);
});

describe("two a night", () => {
  const lap: History = Object.fromEntries(ROUTE.map((scene, i) => [scene, { clean: i < 3 ? 2 : 1, last: D(0) }]));
  it("the weakest, however long the visitor was away", () => {
    expect(paleToday(lap, D(1))).toEqual(["roundabout", "crossing"]);
    expect(paleToday(lap, D(40))).toEqual(["roundabout", "crossing"]);
  });
  it("saying them again does not make two others go pale the same day", () => {
    let h = overnight(lap, D(1));
    h = saidAgain(h, "roundabout", D(1));
    expect(paleToday(h, D(1))).toEqual(["crossing"]);
    h = droveClean(h, "crossing", D(1));
    expect(paleToday(h, D(1))).toEqual([]);
    expect(overnight(h, D(1))).toEqual(h);
  });
  it("a note nobody said again stays pale, and the next night takes two more", () => {
    const h = overnight(overnight(lap, D(1)), D(2));
    expect(paleToday(h, D(2))).toEqual(["amber", "roundabout", "crossing", "ambulance"]);
  });
});

it("the history is never changed in place, and a rule said wrong is out of it", () => {
  const h = Object.freeze(amber(1));
  expect(droveClean(h, "amber", D(1))).toEqual({ amber: { clean: 2, last: D(1) } });
  expect(saidAgain(h, "crossing", D(1))).toBe(h);
  expect(struck(h, "amber")).toEqual({});
  expect(h).toEqual(amber(1));
});
