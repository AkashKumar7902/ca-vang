import { describe, expect, test } from "vitest";
import { carryOn, HELD, pace, route, stage, waitingId } from "../player";
import { ENDINGS, ROUTE, WORLD } from "../types";
import type { ActorKind, EndingId } from "../types";
import { SCRIPTS } from "./index";

const ids = Object.keys(ENDINGS) as EndingId[];
const SIZE: Record<ActorKind, [long: number, wide: number]> = {
  fish: [96, 50],
  car: [96, 50],
  bike: [60, 24],
  ambulance: [116, 54],
  walker: [22, 22],
  hat: [24, 24],
};

type Point = [number, number];

function corners(spot: { x: number; y: number; heading: number }, kind: ActorKind): Point[] {
  const [long, wide] = SIZE[kind];
  const angle = (spot.heading * Math.PI) / 180;
  const [ux, uy] = [Math.sin(angle), -Math.cos(angle)];
  const signs: Point[] = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  return signs.map(([a, b]) => [
    spot.x + (ux * a * long) / 2 - (uy * b * wide) / 2,
    spot.y + (uy * a * long) / 2 + (ux * b * wide) / 2,
  ]);
}

function toEdge(p: Point, a: Point, b: Point): number {
  const [vx, vy] = [b[0] - a[0], b[1] - a[1]];
  const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(p[0] - a[0] - u * vx, p[1] - a[1] - u * vy);
}

/** Separating axes: true when the two rectangles overlap at all. */
function overlap(a: Point[], b: Point[]): boolean {
  for (const shape of [a, b]) {
    for (let i = 0; i < 2; i++) {
      const axis: Point = [shape[i + 1][0] - shape[i][0], shape[i + 1][1] - shape[i][1]];
      const on = (points: Point[]) => points.map((p) => p[0] * axis[0] + p[1] * axis[1]);
      if (Math.max(...on(a)) < Math.min(...on(b)) || Math.max(...on(b)) < Math.min(...on(a))) return false;
    }
  }
  return true;
}

function gap(a: Point[], b: Point[]): number {
  if (overlap(a, b)) return -1;
  let least = Infinity;
  for (const [from, to] of [[a, b], [b, a]]) {
    for (const p of from) for (let i = 0; i < 4; i++) least = Math.min(least, toEdge(p, to[i], to[(i + 1) % 4]));
  }
  return least;
}

test("all 23 endings are here, each under its own name", () => {
  expect(ids).toHaveLength(23);
  expect(Object.keys(SCRIPTS).sort()).toEqual([...ids].sort());
  for (const id of ids) expect(SCRIPTS[id].ending).toBe(id);
});

test("every ending of a junction starts from the same picture", () => {
  for (const scene of ROUTE) {
    const pictures = ids
      .filter((id) => ENDINGS[id].scene === scene)
      .map((id) => {
        const { actors, lights, fish } = stage(SCRIPTS[id]).frame(0);
        const shown = actors
          .filter((actor) => actor.shown)
          .map(({ id: who, kind, tint, x, y, heading, lit }) => ({ who, kind, tint, x, y, heading, lit }));
        return { shown: shown.sort((a, b) => a.who.localeCompare(b.who)), lights, turn: fish.turn, eyes: fish.eyes };
      });
    for (const picture of pictures) expect(picture).toEqual(pictures[0]);
  }
});

describe.each(ids)("%s", (id) => {
  const script = SCRIPTS[id];
  const ride = stage(script);

  test("one goldfish, waiting at the start mark", () => {
    expect(script.tracks.filter((track) => track.id === "fish")).toHaveLength(1);
    expect(script.tracks.filter((track) => track.kind === "fish")).toHaveLength(1);
    expect(new Set(script.tracks.map((track) => track.id)).size).toBe(script.tracks.length);
    expect(ride.spot("fish", 0)).toEqual({ ...WORLD.start, heading: 0 });
  });

  test("stops go forward in time, never back along the path, and stay on it", () => {
    for (const track of script.tracks) {
      track.stops.forEach(([t, s], i) => {
        expect(s).toBeLessThanOrEqual(route(track.path).length + 0.01);
        if (i === 0) return;
        expect(t).toBeGreaterThan(track.stops[i - 1][0]);
        expect(s).toBeGreaterThanOrEqual(track.stops[i - 1][1]);
      });
    }
  });

  test("times are in order, and every cue names someone who is there", () => {
    expect(script.verdictAt).toBeLessThan(script.end);
    expect(script.end).toBeGreaterThanOrEqual(3.5);
    expect(script.end).toBeLessThanOrEqual(7.5);
    for (const cue of script.cues) {
      expect(cue.t).toBeLessThan(script.end);
      if (cue.actor) expect(ride.spot(cue.actor, cue.t), cue.name).not.toBeNull();
    }
  });

  test("nothing ever comes closer than the gap, until the last car has gone", () => {
    let least = { gap: Infinity, at: "" };
    for (let t = 0; t <= ride.settled + 0.1; t += 1 / 30) {
      const live = ride.frame(t).actors.filter((actor) => actor.shown);
      for (let i = 0; i < live.length; i++) {
        for (let j = i + 1; j < live.length; j++) {
          const between = gap(corners(live[i], live[i].kind), corners(live[j], live[j].kind));
          if (between < least.gap) least = { gap: between, at: `${live[i].id} and ${live[j].id} at ${t.toFixed(2)}` };
        }
      }
    }
    if (process.env.GAPS) console.log(id, least.gap.toFixed(1), least.at, "settled", ride.settled.toFixed(1));
    expect(least.gap, least.at).toBeGreaterThanOrEqual(WORLD.gap);
  });

  // On a phone with the slip out the picture shows x to 300 and, below the top bar, y from -290.
  // On a laptop the slip covers the corner from x 220, y 62.
  test("the goldfish is in view from the first frame to the last, and ends standing", () => {
    for (let t = 0; t <= ride.settled; t += 1 / 30) {
      const { x, y } = ride.spot("fish", t)!;
      expect(x + 48).toBeLessThanOrEqual(262);
      expect(y - 48).toBeGreaterThanOrEqual(-290);
    }
    const [at] = ride.frame(script.end).actors.filter((actor) => actor.id === "fish");
    expect(at.speed).toBeLessThan(1);
    expect(at.x < 220 || at.y + 25 < 62).toBe(true);
  });
});

describe.each(ids.filter((id) => ENDINGS[id].kind !== "stall" && id !== "crossing.honk_and_go"))("%s goes on from the question", (id) => {
  const ride = carryOn(SCRIPTS[id])!;
  const { scene } = ENDINGS[id];

  test("its first picture is the held one", () => {
    const held = stage(SCRIPTS[waitingId(scene)]).frame(HELD[scene]);
    const first = ride.frame(ride.from);
    for (const actor of held.actors.filter((one) => one.shown)) {
      const now = first.actors.find((one) => one.id === actor.id)!;
      expect(now.shown, actor.id).toBe(true);
      expect(Math.hypot(now.x - actor.x, now.y - actor.y), actor.id).toBeLessThan(1);
    }
    expect(first.lights?.ns).toBe(held.lights?.ns);
  });

  test("nobody jumps, and nobody comes closer than the gap", () => {
    let before = ride.frame(ride.from);
    let least = { gap: Infinity, at: "" };
    for (let t = ride.from + 0.02; t < ride.settled; t += 0.02) {
      const now = ride.frame(t);
      const live = now.actors.filter((actor) => actor.shown);
      for (const actor of live) {
        const was = before.actors.find((one) => one.id === actor.id)!;
        if (was.shown) expect(Math.hypot(actor.x - was.x, actor.y - was.y), `${actor.id} at ${t.toFixed(2)}`).toBeLessThan(16);
      }
      for (let i = 0; i < live.length; i++) {
        for (let j = i + 1; j < live.length; j++) {
          const between = gap(corners(live[i], live[i].kind), corners(live[j], live[j].kind));
          if (between < least.gap) least = { gap: between, at: `${live[i].id} and ${live[j].id} at ${t.toFixed(2)}` };
        }
      }
      before = now;
    }
    expect(least.gap, least.at).toBeGreaterThanOrEqual(WORLD.gap);
  });

  test("the slow moments cost little time", () => {
    let real = 0;
    for (let t = 0; t < SCRIPTS[id].end; t += 0.005) real += 0.005 / pace(SCRIPTS[id], t);
    // only a mistake gets time; a right ride is not held up at all
    const extra = real - SCRIPTS[id].end;
    if (ENDINGS[id].kind === "unlawful") expect(extra).toBeGreaterThan(0.2);
    else expect(Math.abs(extra)).toBeLessThan(0.02);
    expect(extra).toBeLessThan(1.6);
  });
});
