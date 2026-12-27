import { describe, expect, test } from "vitest";
import { curve, due, onward, pace, passage, route, stage } from "./player";
import { SCRIPTS } from "./scenes";
import { PATHS, REST } from "./scenes/paths";
import { ENDINGS } from "./types";

describe("route", () => {
  test("a straight path is measured exactly and points the way it goes", () => {
    const north = route("M35 760 V-760");
    expect(north.length).toBe(1520);
    expect(north.at(460)).toEqual({ x: 35, y: 300, heading: 0 });
    expect(route("M960 -35 H-960").at(100)).toEqual({ x: 860, y: -35, heading: -90 });
  });

  test("a quarter circle is as long as it should be and turns right", () => {
    const right = route(PATHS.FR);
    expect(right.length).toBeCloseTo(654 + (71 * Math.PI) / 2 + 854, 1);
    expect(right.at(900).heading).toBeCloseTo(90, 3);
    expect(right.at(654 + (71 * Math.PI) / 4).heading).toBeCloseTo(45, 0);
  });

  test("traffic goes round the roundabout with the island on its left", () => {
    const east = route(PATHS.RF).at(787);
    expect(Math.hypot(east.x, east.y)).toBeCloseTo(123.5, 0);
    expect(east.x).toBeGreaterThan(110);
  });

  test("the goldfish pulls up in the same place whichever way it got there", () => {
    expect(route(PATHS.FK).at(REST.FK).y).toBeCloseTo(route(PATHS.AF).at(REST.AF).y, 0);
    expect(route(PATHS.RF).at(REST.RF).x).toBeCloseTo(35, 1);
  });
});

describe("curve", () => {
  test("passes through every stop and never runs backwards", () => {
    const at = curve([[0, 0], [0.2, 0], [1, 40], [1.2, 300], [2, 300], [3, 310]]);
    expect(at(1)).toBe(40);
    expect(at(1.2)).toBe(300);
    for (let t = 0.02; t < 3; t += 0.02) expect(at(t)!).toBeGreaterThanOrEqual(at(t - 0.02)! - 1e-9);
  });

  test("nothing before the first stop; stands at a repeated last stop; otherwise drives on", () => {
    expect(curve([[1, 5], [2, 9]])(0.9)).toBeNull();
    expect(curve([[1, 5], [2, 9], [3, 9]])(8)).toBe(9);
    expect(curve([[1, 5], [2, 9]])(3)).toBe(13);
    expect(curve([[0, 758]])(4)).toBe(758);
  });
});

describe("frame", () => {
  const stops = stage(SCRIPTS["amber.stop_before_line"]);
  const fishIn = (t: number, ride = stops) => ride.frame(t).actors.find((actor) => actor.id === "fish")!;

  test("brake lamps: on while standing and while slowing to a stop, off while pulling away", () => {
    expect(fishIn(0).braking).toBe(true);
    expect(fishIn(0.9).braking).toBe(false);
    expect(fishIn(2.2).braking).toBe(true);
    expect(fishIn(4).braking).toBe(true);
    expect(fishIn(2.4, stage(SCRIPTS["amber.go_through"])).braking).toBe(false);
  });

  test("the lamps follow the script", () => {
    expect(stops.frame(1.49).lights).toEqual({ ns: "green", ew: "red", count: 1 });
    expect(stops.frame(1.5).lights).toEqual({ ns: "amber", ew: "red", count: null });
    expect(stops.frame(60).lights).toEqual({ ns: "red", ew: "green", count: null });
    expect(stage(SCRIPTS["crossroads.stall"]).frame(1).lights).toBeNull();
  });

  test("the indicator ticks only inside its range", () => {
    const wait = stage(SCRIPTS["red_right.wait"]);
    expect(fishIn(0, wait).lit).toBe("right");
    expect(fishIn(0.25, wait).lit).toBeNull();
    expect(fishIn(0.45, wait).lit).toBe("right");
    expect(fishIn(7.1, wait).lit).toBeNull();
  });

  test("the water slides back when the car pulls away and forward when it brakes", () => {
    const go = stage(SCRIPTS["amber.go_through"]);
    expect(go.frame(1.9).fish.waterY).toBeGreaterThan(1);
    expect(stage(SCRIPTS["amber.stop_anywhere"]).frame(2.3).fish.waterY).toBeLessThan(-1);
    expect(stops.frame(5).fish.waterY).toBeCloseTo(0);
  });

  test("the goldfish shuts its eyes at the flash, is pleased by a clean ride and looks back after a bad one", () => {
    const go = stage(SCRIPTS["amber.go_through"]);
    expect(go.frame(2).fish.eyes).toBe("shut");
    expect(go.frame(5.2).fish).toMatchObject({ eyes: "wide", turn: 180 });
    expect(stops.frame(4.5).fish.eyes).toBe("happy");
    expect(stops.frame(5.9).fish.turn).toBeCloseTo(360);
  });
});

test("cues, the verdict and the end each come up once however the clock is cut", () => {
  const script = SCRIPTS["amber.go_through"];
  const seen: string[] = [];
  let t = -1;
  for (const step of [0, 0.4, 1.94, 1.95, 3.4, 3.41, 9]) {
    seen.push(...due(script, t, step).map((moment) => (moment.what === "cue" ? moment.cue.name : moment.what)));
    t = step;
  }
  expect(seen).toEqual(["flash", "horn", "screech", "whistle", "verdict", "done"]);
});

describe("the clock of a ride", () => {
  const scripts = Object.values(SCRIPTS);
  /** The pace at every hundredth of the ride. */
  const paces = (script: (typeof scripts)[number]) => Array.from({ length: Math.ceil(script.end * 100) }, (_, i) => pace(script, i / 100));

  test.each(scripts.map((script) => [script.ending, script] as const))("%s: at most one slow passage, and only for a mistake", (ending, script) => {
    const slow = paces(script).map((p) => p < 0.98);
    const passages = slow.filter((now, i) => now && !slow[i - 1]).length;
    expect(passages).toBe(ENDINGS[ending].kind === "unlawful" ? 1 : 0);
    expect(passage(script) === null).toBe(passages === 0);
  });

  test("the street all but stops once, just after the squeal, and is up to speed again before the verdict", () => {
    const script = SCRIPTS["amber.go_through"];
    const squeal = script.cues.find((cue) => cue.name === "screech")!.t;
    const all = paces(script);
    const least = all.indexOf(Math.min(...all)) / 100;
    expect(Math.min(...all)).toBeLessThan(0.2);
    expect(least).toBeGreaterThanOrEqual(squeal);
    expect(least).toBeLessThan(squeal + 0.3);
    expect(pace(script, script.verdictAt)).toBeCloseTo(1, 2);
  });

  test("it comes to the same second whether a frame is long or short, and never runs back", () => {
    const script = SCRIPTS["amber.go_through"];
    let fine = 0;
    for (let i = 0; i < 400; i++) {
      const next = onward(script, fine, 0.01);
      expect(next).toBeGreaterThan(fine);
      fine = next;
    }
    expect(onward(script, 0, 4)).toBeCloseTo(fine, 2);
  });
});
