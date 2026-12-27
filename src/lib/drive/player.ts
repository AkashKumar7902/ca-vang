// Turns a timeline into pictures: given a script and a time, where everything is and what it is doing.
// Pure. It never touches the page, so the same code draws a frame, plays a ride and is tested in Node.
import { SCRIPTS } from "./scenes";
import { ENDINGS } from "./types";
import type { ActorKind, Cue, CueName, EndingId, Lamp, SceneId, Script, Stop } from "./types";

/* ------------------------------------------------------------------ along a path */

export interface Spot {
  x: number;
  y: number;
  /** Degrees clockwise; 0 is up the screen. */
  heading: number;
}

export interface Route {
  length: number;
  at(s: number): Spot;
}

const routes = new Map<string, Route>();

/** Measures a path (M, H, V, Q, C and circular A, absolute). Curves are cut into pieces of about one unit. */
export function route(d: string): Route {
  const known = routes.get(d);
  if (known) return known;
  const points: [number, number][] = [];
  const tokens = d.match(/[A-Z]|-?\d+(?:\.\d+)?/g) ?? [];
  let i = 0;
  let command = "";
  let x = 0;
  let y = 0;
  const next = () => Number(tokens[i++]);
  const push = (px: number, py: number) => {
    x = px;
    y = py;
    points.push([px, py]);
  };
  const sweep = (pieces: number, point: (u: number) => [number, number]) => {
    for (let k = 1; k <= pieces; k++) push(...point(k / pieces));
  };
  while (i < tokens.length) {
    if (/[A-Z]/.test(tokens[i])) command = tokens[i++];
    const [ax, ay] = [x, y];
    if (command === "M") push(next(), next());
    else if (command === "H") push(next(), y);
    else if (command === "V") push(x, next());
    else if (command === "Q") {
      const [bx, by, cx, cy] = [next(), next(), next(), next()];
      sweep(120, (u) => [(1 - u) ** 2 * ax + 2 * (1 - u) * u * bx + u * u * cx, (1 - u) ** 2 * ay + 2 * (1 - u) * u * by + u * u * cy]);
    } else if (command === "C") {
      const [bx, by, cx, cy, ex, ey] = [next(), next(), next(), next(), next(), next()];
      const mix = (p0: number, p1: number, p2: number, p3: number, u: number) =>
        (1 - u) ** 3 * p0 + 3 * (1 - u) ** 2 * u * p1 + 3 * (1 - u) * u * u * p2 + u ** 3 * p3;
      sweep(120, (u) => [mix(ax, bx, cx, ex, u), mix(ay, by, cy, ey, u)]);
    } else if (command === "A") {
      const [r, , , large, clockwise, ex, ey] = [next(), next(), next(), next(), next(), next(), next()];
      const half = Math.hypot(ex - ax, ey - ay) / 2;
      const rise = Math.sqrt(Math.max(0, r * r - half * half)) * (large === clockwise ? -1 : 1);
      const cx = (ax + ex) / 2 - (rise * (ey - ay)) / (2 * half);
      const cy = (ay + ey) / 2 + (rise * (ex - ax)) / (2 * half);
      const from = Math.atan2(ay - cy, ax - cx);
      let turn = Math.atan2(ey - cy, ex - cx) - from;
      if (clockwise && turn < 0) turn += 2 * Math.PI;
      if (!clockwise && turn > 0) turn -= 2 * Math.PI;
      sweep(260, (u) => [cx + r * Math.cos(from + turn * u), cy + r * Math.sin(from + turn * u)]);
    } else throw new Error(`path command ${command}`);
  }
  const along = [0];
  for (let k = 1; k < points.length; k++) {
    along.push(along[k - 1] + Math.hypot(points[k][0] - points[k - 1][0], points[k][1] - points[k - 1][1]));
  }
  const length = along[along.length - 1];
  const place = (s: number): [number, number] => {
    let low = 0;
    let high = along.length - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (along[middle] <= s) low = middle;
      else high = middle;
    }
    const u = (s - along[low]) / (along[high] - along[low] || 1);
    return [points[low][0] + (points[high][0] - points[low][0]) * u, points[low][1] + (points[high][1] - points[low][1]) * u];
  };
  const made: Route = {
    length,
    at(raw) {
      const s = Math.min(length, Math.max(0, raw));
      const [px, py] = place(s);
      // The direction over a few units, so a car leans into a bend instead of snapping to it.
      const [bx, by] = place(Math.max(0, s - 6));
      const [fx, fy] = place(Math.min(length, s + 6));
      return { x: px, y: py, heading: (Math.atan2(fx - bx, by - fy) * 180) / Math.PI };
    },
  };
  routes.set(d, made);
  return made;
}

/* ------------------------------------------------------------------ along the clock */

/**
 * One smooth curve through the stops that never runs backwards (monotone cubic, Fritsch-Carlson).
 * null before the first stop. After the last: stands there if the last two stops are the same place,
 * otherwise keeps the speed it left with.
 */
export function curve(stops: readonly Stop[]): (t: number) => number | null {
  const n = stops.length;
  const x = stops.map((stop) => stop[0]);
  const y = stops.map((stop) => stop[1]);
  const h: number[] = [];
  const d: number[] = [];
  const m = new Array<number>(n).fill(0);
  for (let i = 0; i < n - 1; i++) {
    h[i] = x[i + 1] - x[i];
    d[i] = (y[i + 1] - y[i]) / h[i];
  }
  if (n > 1) {
    m[0] = d[0];
    m[n - 1] = d[n - 2];
  }
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) continue;
    const w1 = 2 * h[i] + h[i - 1];
    const w2 = h[i] + 2 * h[i - 1];
    m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
  }
  return (t) => {
    if (t < x[0]) return null;
    if (t >= x[n - 1]) return y[n - 1] + m[n - 1] * (t - x[n - 1]);
    let i = 0;
    while (t > x[i + 1]) i++;
    const u = (t - x[i]) / h[i];
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      (2 * u3 - 3 * u2 + 1) * y[i] + (u3 - 2 * u2 + u) * h[i] * m[i] + (-2 * u3 + 3 * u2) * y[i + 1] + (u3 - u2) * h[i] * m[i + 1]
    );
  };
}

/* ------------------------------------------------------------------ a frame */

export type Eyes = "open" | "wide" | "shut" | "happy";

export interface ActorFrame {
  id: string;
  kind: ActorKind;
  tint?: string;
  /** false before its first stop, and once it has driven off the end of its path. */
  shown: boolean;
  x: number;
  y: number;
  heading: number;
  /** Units a second. */
  speed: number;
  /** Distance driven, for turning legs. */
  s: number;
  braking: boolean;
  /** The indicator that is lit at this instant. */
  lit: "left" | "right" | null;
}

/** The goldfish in its bowl, in the car's own axes: x to its right, y to its back. */
export interface FishFrame {
  /** Where the water has slid to. */
  waterX: number;
  waterY: number;
  /** Degrees clockwise from the car's nose. */
  turn: number;
  /** 1, or a little more for a moment when it gets a fright. */
  size: number;
  eyes: Eyes;
  /** 0 to 1 while water jumps out of the bowl; null otherwise. */
  splash: number | null;
  /** 0 to 1 while bubbles rise after a clean ride; null otherwise. */
  joy: number | null;
}

export interface Frame {
  t: number;
  lights: { ns: Lamp; ew: Lamp; count: number | null } | null;
  actors: ActorFrame[];
  fish: FishFrame;
}

export interface Staged {
  script: Script;
  frame(t: number): Frame;
  /** The spot an actor was at; null while it is not on the picture. */
  spot(id: string, t: number): Spot | null;
  /** How far along its path an actor was. */
  spotAt(id: string, s: number): Spot | null;
  travelled(id: string, t: number): number | null;
  /** The last moment anything on the picture still moves. */
  settled: number;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const ease = (u: number) => u * u * (3 - 2 * u);
/** Up fast, down slowly, between 0 and 1. */
const bump = (u: number) => (u <= 0 || u >= 1 ? 0 : u < 0.25 ? ease(u / 0.25) : 1 - ease((u - 0.25) / 0.75));

const FACING = { ahead: 0, left: -78, right: 78, back: 180 } as const;
/** Seconds the goldfish takes to turn round in its bowl. */
const TURN = 0.3;

const staged = new Map<Script, Staged>();

export function stage(script: Script): Staged {
  const known = staged.get(script);
  if (known) return known;

  const actors = script.tracks.map((track) => ({ track, at: curve(track.stops), road: route(track.path) }));
  const find = (id: string) => actors.find((actor) => actor.track.id === id);
  const sOf = (actor: (typeof actors)[number], t: number) => {
    const s = actor.at(t);
    return s === null || (s >= actor.road.length && actor.track.kind !== "walker" && actor.track.kind !== "hat")
      ? null
      : Math.min(s, actor.road.length);
  };
  /** Mean speed over a tenth of a second round t; standing still before the first stop. */
  const speedAt = (actor: (typeof actors)[number], t: number) => {
    const first = actor.track.stops[0][0];
    const from = actor.at(Math.max(first, t - 0.05));
    const to = actor.at(Math.max(first, t + 0.05));
    return from === null || to === null ? 0 : (to - from) / 0.1;
  };

  const fish = find("fish");
  if (!fish) throw new Error(`${script.ending}: no goldfish`);

  /* What makes the goldfish jump, worked out once. */
  const frights: number[] = [];
  const splashes: number[] = [];
  let dazzled = -9;
  let puzzled = Infinity;
  for (const cue of script.cues) {
    if (cue.name === "flash") dazzled = cue.t;
    if (cue.name === "question" && cue.actor === "fish") puzzled = cue.t;
    if (cue.name === "screech") {
      frights.push(cue.t + 0.12);
      splashes.push(cue.t + 0.12);
    }
    if (cue.name === "horn" && cue.actor !== "fish") frights.push(cue.t + 0.06);
  }
  for (let t = 0.3; t < script.end; t += 1 / 30) {
    const slowing = (speedAt(fish, t - 0.1) - speedAt(fish, t + 0.1)) / 0.2;
    if (slowing > 190 && !splashes.some((at) => Math.abs(at - t) < 0.9)) splashes.push(t);
  }
  const clean = ENDINGS[script.ending].kind === "lawful";
  const caught = ENDINGS[script.ending].kind === "unlawful";

  const turnAt = (t: number) => {
    let turn = 0;
    let from = 0;
    for (const [at, way] of fish.track.look ?? []) {
      if (t < at) break;
      from = turn;
      // Back to front the way it came, so it never spins right round.
      const to = way === "back" && from < 0 ? -180 : FACING[way];
      turn = from + (to - from) * ease(clamp((t - at) / TURN, 0, 1));
    }
    // It looks for the answer on both sides while it waits to be told.
    if (t > puzzled) turn += (t - puzzled < 0.5 ? (t - puzzled) / 0.5 : 1) * 26 * Math.sin((t - puzzled) * 2.1);
    // One happy lap after a clean ride.
    if (clean) turn += 360 * ease(clamp((t - script.verdictAt) / 0.9, 0, 1));
    return turn;
  };

  const fishAt = (t: number): FishFrame => {
    const v0 = speedAt(fish, t - 0.11);
    const v1 = speedAt(fish, t);
    const s = fish.at(t) ?? 0;
    const bend = (fish.road.at(s + 9).heading - fish.road.at(s - 9).heading) / 18;
    const fright = Math.max(0, ...frights.map((at) => bump((t - at) / 0.6)));
    const scared = frights.some((at) => t >= at && t < at + 0.75);
    const splash = splashes.map((at) => (t - at) / 0.55).find((u) => u >= 0 && u < 1);
    const sinceVerdict = t - script.verdictAt;
    let eyes: Eyes = "open";
    if (caught && sinceVerdict > 0) eyes = "wide";
    if (t >= puzzled) eyes = "wide";
    if (scared) eyes = "wide";
    if (t >= dazzled && t < dazzled + 0.4) eyes = "shut";
    if (clean && sinceVerdict >= 0) eyes = "happy";
    return {
      waterX: clamp(-v1 * bend * 0.018, -4, 4),
      waterY: -clamp((v0 - v1) * 0.11, -5, 6),
      turn: turnAt(t),
      size: 1 + 0.16 * fright,
      eyes,
      splash: splash ?? null,
      joy: clean && sinceVerdict >= 0 && sinceVerdict < 1.5 ? sinceVerdict / 1.5 : null,
    };
  };

  let settled: number = script.end;
  for (const { track, at, road } of actors) {
    const [last, before] = [track.stops[track.stops.length - 1], track.stops[track.stops.length - 2]];
    if (!before) continue;
    if (last[1] === before[1]) settled = Math.max(settled, before[0]);
    else {
      let t = last[0];
      while ((at(t) ?? 0) < road.length && t < 20) t += 0.1;
      settled = Math.max(settled, t);
    }
  }

  const made: Staged = {
    script,
    settled,
    spot(id, t) {
      const actor = find(id);
      const s = actor && sOf(actor, t);
      return actor && s != null ? actor.road.at(s) : null;
    },
    spotAt(id, s) {
      return find(id)?.road.at(s) ?? null;
    },
    travelled(id, t) {
      const actor = find(id);
      return actor ? sOf(actor, t) : null;
    },
    frame(t) {
      let lights: Frame["lights"] = null;
      for (const [from, ns, ew, count] of script.lights ?? []) if (t >= from) lights = { ns, ew, count: count ?? null };
      return {
        t,
        lights,
        fish: fishAt(t),
        actors: actors.map((actor): ActorFrame => {
          const { track, road } = actor;
          const base = { id: track.id, kind: track.kind, tint: track.tint };
          const s = sOf(actor, t);
          if (s === null) return { ...base, shown: false, x: 0, y: 0, heading: 0, speed: 0, s: 0, braking: false, lit: null };
          const v1 = speedAt(actor, t);
          const v0 = speedAt(actor, t - 0.1);
          const soon = speedAt(actor, t + 0.9);
          const blink = track.blink?.find((range) => t >= range.from && t < range.to);
          return {
            ...base,
            ...road.at(s),
            shown: true,
            speed: v1,
            s,
            braking: v1 < 2 || (v1 < v0 - 1.5 && soon < 0.4 * v1),
            lit: blink && Math.floor((t - blink.from) * 5) % 2 === 0 ? blink.side : null,
          };
        }),
      };
    },
  };
  staged.set(script, made);
  return made;
}

/* ------------------------------------------------------------------ what happens between two frames */

export type Moment = { t: number } & ({ what: "cue"; cue: Cue } | { what: "verdict" } | { what: "done" });

/** Everything due after `from` and up to `to`, in order: cues, then the verdict, then the end. Each is due exactly once in a run. */
export function due(script: Script, from: number, to: number): Moment[] {
  const all: Moment[] = [
    ...script.cues.map((cue): Moment => ({ t: cue.t, what: "cue", cue })),
    { t: script.verdictAt, what: "verdict" },
    { t: script.end, what: "done" },
  ];
  return all.filter((moment) => moment.t > from && moment.t <= to).sort((a, b) => a.t - b.t);
}

/** How long a cue stays in the picture, in seconds. */
export const LASTS: Partial<Record<CueName, number>> = { flash: 0.3, horn: 0.5, startle: 0.8, screech: 1.7, question: Infinity };

/** The ending whose first frame is the junction's waiting picture. */
export const waitingId = (scene: string) => `${scene}.stall` as EndingId;

/* ------------------------------------------------------------------ from the question into the ride */

/** The second of each junction's stall at which the road is held while the goldfish asks. */
export const HELD: Record<SceneId, number> = { amber: 1.68, red_right: 1.72, crossroads: 1.72, roundabout: 1.72, crossing: 2.3, ambulance: 3.1 };

export interface Carried extends Staged {
  /** The second of the ride at which its goldfish is where the question held it. */
  from: number;
}

const STEP = 0.02;
const carried = new Map<Script, Carried>();
/** How long the goldfish's car takes to slide over to its own line, in seconds. */
const EASES = 0.7;

/**
 * A ride that goes on from the held question instead of starting again up the street. It begins at the
 * second its goldfish passes the place where it now stands; everybody else waits where they were held
 * until their own timeline comes by there. Runs backwards just as well, down to `from`. null: this one has to start from its first second.
 */
export function carryOn(script: Script): Carried | null {
  // The people are half across at the question, and this ride needs them still at the kerb.
  if (script.ending === "crossing.honk_and_go") return null;
  const known = carried.get(script);
  if (known) return known;
  const { scene } = ENDINGS[script.ending];
  const ride = stage(script);
  const stall = stage(SCRIPTS[waitingId(scene)]);
  const held = stall.frame(HELD[scene]);
  const car = held.actors.find((actor) => actor.kind === "fish")!;
  const first = script.cues.find((cue) => cue.name !== "siren" && cue.name !== "question")?.t ?? Infinity;

  let from = 0;
  let least = Infinity;
  for (let t = 0; t < Math.min(script.verdictAt, first - 0.04, 4); t += STEP) {
    const now = ride.frame(t);
    const fish = now.actors.find((actor) => actor.kind === "fish")!;
    const far = Math.hypot(fish.x - car.x, fish.y - car.y) + (now.lights?.ns === held.lights?.ns ? 0 : 12);
    if (far < least - 0.5) [least, from] = [far, t];
  }

  /** When each of the others goes on with its own timeline: the moment that comes nearest to where it stands. */
  const joins = new Map<string, number>();
  for (const actor of held.actors) {
    if (!actor.shown || actor.kind === "fish" || !script.tracks.some((track) => track.id === actor.id)) continue;
    let [best, when] = [Infinity, from];
    for (let t = from; t <= ride.settled; t += STEP) {
      const spot = ride.spot(actor.id, t);
      const far = spot ? Math.hypot(spot.x - actor.x, spot.y - actor.y) : Infinity;
      if (far < best - 0.5) [best, when] = [far, t];
    }
    joins.set(actor.id, best < 14 ? when : Infinity);
  }
  // Someone whose timeline never comes by slides over to it instead.
  const slides = (id: string) => joins.get(id) === Infinity;
  const lit = held.lights;
  const own = lit ? (script.lights ?? []).find(([at, ns]) => at >= from - STEP && ns === lit.ns)?.[0] : undefined;
  const lightsFrom = lit && ride.frame(from).lights?.ns !== lit.ns ? (own ?? from) : from;

  const between = (a: { x: number; y: number; heading: number }, b: { x: number; y: number; heading: number }, u: number) => ({
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u,
    heading: a.heading + ((((b.heading - a.heading) % 360) + 540) % 360 - 180) * u,
  });
  const waits = (id: string, t: number) => !slides(id) && t < (joins.get(id) ?? -1);
  const standing = new Map(held.actors.map((actor) => [actor.id, actor]));
  /** Those who are held but have no part in this ride stay where they are. */
  const extras = stall.script.tracks.filter((track) => standing.get(track.id)?.shown && !script.tracks.some((other) => other.id === track.id));
  const place = (id: string, t: number, own: Spot): Spot => {
    const stood = standing.get(id);
    if (!stood?.shown) return own;
    if (waits(id, t)) return stood;
    const since = t - (joins.has(id) && !slides(id) ? joins.get(id)! : from);
    const over = id === car.id ? EASES : 0.8;
    return since >= over ? own : between(stood, own, ease(clamp(since / over, 0, 1)));
  };

  const made: Carried = {
    ...ride,
    from,
    script: extras.length ? { ...script, tracks: [...script.tracks, ...extras] } : script,
    spot(id, t) {
      if (extras.some((track) => track.id === id)) return standing.get(id)!;
      const own = ride.spot(id, t);
      if (waits(id, t)) return standing.get(id)!;
      return own && place(id, t, own);
    },
    spotAt: (id, s) => ride.spotAt(id, s) ?? stall.spotAt(id, s),
    travelled(id, t) {
      const stood = standing.get(id);
      if (stood && (waits(id, t) || extras.some((track) => track.id === id))) return stood.s;
      return ride.travelled(id, t);
    },
    frame(t) {
      const now = ride.frame(t);
      const still = (actor: ActorFrame): ActorFrame => ({ ...actor, speed: 0, braking: true, lit: now.actors.find((other) => other.id === actor.id)?.lit ?? null });
      return {
        ...now,
        lights: lit && t < lightsFrom ? { ...now.lights!, ns: lit.ns, ew: lit.ew } : now.lights,
        actors: [
          ...now.actors.map((actor) => (waits(actor.id, t) ? still(standing.get(actor.id)!) : actor.shown ? { ...actor, ...place(actor.id, t, actor) } : actor)),
          ...extras.map((track) => still(standing.get(track.id)!)),
        ],
      };
    },
  };
  carried.set(script, made);
  return made;
}

/* ------------------------------------------------------------------ how fast the clock of a ride runs */

/** The mistake goes by at this share of full speed, from what causes it to what comes of it. */
const PASSAGE = 0.6;
/** And once, just after the squeal, the street all but stops. */
const HALT = 0.12;
/** Seconds of the ride: where the passage begins before the squeal and before the first thing to see, and how long after the squeal it ends. */
const LEAD = { squeal: 1.25, first: 0.7, light: 0.1, after: 0.3 };
/** The visitor's own seconds: how the passage comes in and goes out, and the halt with its wait after the squeal. */
const EASE = { in: 0.25, out: 0.4 };
const STOP = { wait: 0.1, in: 0.1, for: 0.3, out: 0.35 };
const TICK = 0.004;

/** The one slow passage of a wrong ride, in seconds of the ride; null where nothing goes wrong. */
export function passage(script: Script): { from: number; hit: number; to: number; halts: boolean } | null {
  if (ENDINGS[script.ending].kind !== "unlawful") return null;
  const at = (...names: CueName[]) => script.cues.find((cue) => names.includes(cue.name) && cue.actor !== "fish")?.t;
  const squeal = at("screech") ?? at("flash");
  const hit = squeal ?? at("startle", "horn");
  if (hit === undefined) return null;
  const first = Math.min(hit, at("flash") ?? hit);
  const light = script.lights?.findLast(([t, ns]) => ns === "amber" && t < first)?.[0] ?? -Infinity;
  return { from: Math.max(hit - LEAD.squeal, first - LEAD.first, light + LEAD.light), hit, to: hit + LEAD.after, halts: squeal !== undefined };
}

/** For every TICK of the visitor's time, the second a ride has come to. Worked out once an ending. */
const clocks = new Map<EndingId, readonly number[] | null>();
function clock(script: Script): readonly number[] | null {
  const known = clocks.get(script.ending);
  if (known !== undefined) return known;
  const slow = passage(script);
  let made: number[] | null = null;
  if (slow) {
    made = [0];
    let [began, struck, ended] = [Infinity, Infinity, Infinity];
    const since = (at: number, length: number) => ease(clamp(at / length, 0, 1));
    for (let real = 0, t = 0; real < ended + EASE.out; real += TICK) {
      if (t >= slow.from) began = Math.min(began, real);
      if (t >= slow.hit) struck = Math.min(struck, real);
      if (t >= slow.to) ended = Math.min(ended, real);
      const passes = 1 - (1 - PASSAGE) * (since(real - began, EASE.in) - since(real - ended, EASE.out));
      const held = real - struck - STOP.wait;
      // slow to let go: the street gathers way again
      const halt = slow.halts ? since(held, STOP.in) - since(held - STOP.in - STOP.for, STOP.out) ** 1.4 : 0;
      t += TICK * (passes + (HALT - passes) * halt);
      made.push(t);
    }
  }
  clocks.set(script.ending, made);
  return made;
}

/**
 * The second of the ride `seconds` of the visitor's time after it stood at `t`. The drive keeps its speed;
 * only a mistake gets time: one slow passage, and in it one near-halt when the brakes have squealed.
 */
export function onward(script: Script, t: number, seconds: number): number {
  const table = clock(script);
  const last = table ? table.length - 1 : 0;
  if (!table || t >= table[last]) return t + seconds;
  let [low, high] = [0, last];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (table[middle] <= t) low = middle;
    else high = middle;
  }
  const to = low + (t - table[low]) / (table[high] - table[low]) + seconds / TICK;
  if (to >= last) return table[last] + (to - last) * TICK;
  const i = Math.floor(to);
  return table[i] + (table[i + 1] - table[i]) * (to - i);
}

/** How fast the clock of a ride runs at a second of it; 1 is full speed. */
export const pace = (script: Script, t: number): number => (onward(script, t, TICK) - t) / TICK;
