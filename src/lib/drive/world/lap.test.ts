import { expect, test } from "vitest";
import { ROUTE } from "../types";
import { after, air, LAP, LAP_STREET, leg, seconds, type Drive, type PlaceId } from "./lap";

test("a lap is the yard, then the six junctions in the order of the test route, and back", () => {
  const seen: PlaceId[] = ["yard"];
  while (after(seen[seen.length - 1]) !== "yard") seen.push(after(seen[seen.length - 1]));
  expect(seen).toEqual(["yard", ...ROUTE]);
});

test("the goldfish has at least 40 m of street before every junction, twelve seconds at 12 km/h", () => {
  for (const { street } of LAP) expect(street).toBeGreaterThanOrEqual(40);
  expect(seconds(40, 12)).toBeCloseTo(12);
  expect(LAP_STREET).toBe(620);
});

test("it leaves to the right exactly where its timelines turn right", () => {
  expect(LAP.filter((each) => each.leaves === "right").map((each) => each.place)).toEqual(["red_right", "crossing"]);
});

test("the painted map keeps its places apart and inside", () => {
  for (const a of LAP) {
    for (const u of a.at) expect(u > 0.1 && u < 0.9).toBe(true);
    for (const b of LAP) if (a !== b) expect(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1])).toBeGreaterThan(0.25);
  }
  expect(leg("amber").street).toBe(120);
});

test("the light follows the drive, and the first lap of a day is dry", () => {
  expect(air({ day: 1, lap: 1, drive: "lesson", place: "amber" })).toEqual({ light: "afternoon", sky: "clear" });
  expect(air({ day: 1, lap: 2, drive: "exam", place: "amber" })).toEqual({ light: "dusk", sky: "clear" });
  expect(air({ day: 1, lap: 1, drive: "shift", place: "crossroads" }).light).toBe("night");
  expect(air({ day: 2, lap: 1, drive: "lesson", place: "yard" }).light).toBe("dawn");
  for (let day = 1; day < 9; day++) for (const place of ROUTE) expect(air({ day, lap: 1, drive: "lesson", place }).sky).toBe("clear");
});

test("from the second lap showers come, each over three places or more in a row, never in the yard or an exam", () => {
  for (let day = 1; day < 5; day++) {
    const laps = [2, 3, 4, 5, 6, 7, 8, 9];
    const wetness = laps.flatMap((lap) => ROUTE.map((place) => (air({ day, lap, drive: "shift", place }).sky === "rain" ? "r" : "-")));
    const showers = wetness.join("").split("-").filter(Boolean);
    for (const shower of showers.slice(0, -1)) expect(shower.length).toBeGreaterThanOrEqual(3);
    expect(showers.length).toBeGreaterThan(5);
    for (const lap of laps) {
      const wet = (drive: Drive) => ROUTE.map((place) => air({ day, lap, drive, place }).sky === "rain");
      expect(wet("lesson").some(Boolean)).toBe(true);
      expect(wet("lesson").every(Boolean)).toBe(false);
      expect(wet("exam").some(Boolean)).toBe(false);
      expect(air({ day, lap, drive: "lesson", place: "yard" }).sky).toBe("clear");
    }
  }
});
