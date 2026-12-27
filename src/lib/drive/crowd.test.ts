import { describe, expect, test } from "vitest";
import { Crowd } from "./crowd";
import { stage } from "./player";
import { SCRIPTS } from "./scenes";
import { ENDINGS, SCENES } from "./types";
import type { EndingId } from "./types";

type Box = { x: number; y: number; heading: number };
const CAST = { fish: [96, 50], car: [96, 50], bike: [50, 17], ambulance: [116, 54], walker: [20, 20], hat: [24, 24] } as const;

/** Do two turned rectangles overlap? */
function touch(a: Box, [al, aw]: readonly [number, number], b: Box, [bl, bw]: readonly [number, number]) {
  const axes = [a.heading, a.heading + 90, b.heading, b.heading + 90].map((h) => [Math.sin((h * Math.PI) / 180), -Math.cos((h * Math.PI) / 180)]);
  const half = (box: Box, l: number, w: number, [x, y]: number[]) => {
    const h = (box.heading * Math.PI) / 180;
    return (Math.abs(Math.sin(h) * x - Math.cos(h) * y) * l + Math.abs(Math.cos(h) * x + Math.sin(h) * y) * w) / 2;
  };
  return axes.every((axis) => Math.abs((a.x - b.x) * axis[0] + (a.y - b.y) * axis[1]) < half(a, al, aw, axis) + half(b, bl, bw, axis));
}

describe.each(Object.keys(ENDINGS) as EndingId[])("%s", (id) => {
  test("the crowd is there and never touches anyone in the timeline", () => {
    const ride = stage(SCRIPTS[id]);
    const waiting = stage(SCRIPTS[`${ENDINGS[id].scene}.stall`]);
    const crowd = new Crowd(SCENES[ENDINGS[id].scene].map);
    crowd.settle(waiting);
    expect(crowd.riders.length).toBeGreaterThan(8);
    const hits: string[] = [];
    // from several moments of the waiting picture, as a visitor would start it
    for (let run = 0; run < 2; run++) {
      for (let i = 0; i < 47 * run; i++) crowd.step(1 / 20, waiting, 0, true);
      for (let t = 0; t < ride.settled + 1; t += 1 / 20) {
        crowd.step(1 / 20, ride, t, false);
        for (const actor of ride.frame(t).actors) {
          if (!actor.shown) continue;
          for (const rider of crowd.riders) {
            if (touch(actor, CAST[actor.kind], rider, [44, 14])) hits.push(`run ${run} t ${t.toFixed(1)} ${actor.id} x ${rider.x.toFixed(0)} y ${rider.y.toFixed(0)} v ${rider.speed.toFixed(0)}`);
          }
        }
      }
      crowd.settle(waiting);
    }
    expect(hits.slice(0, 6)).toEqual([]);
    // the last resort: a bike or so a ride
    expect(crowd.lost).toBeLessThanOrEqual(3);
  }, 20_000);
});
