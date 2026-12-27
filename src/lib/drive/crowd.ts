// The rest of the traffic: motorbikes nobody wrote a timeline for. Each one follows its lane, keeps
// its distance, stops for the lights and gives way to whoever a timeline is about to put in its path,
// so the street is alive around every ending without ever touching it. Pure, and stepped by the caller.
import { route, type Route, type Staged } from "./player";
import type { Lamp, MapId, Track } from "./types";

/** A motorbike with its rider, a little narrower than the tidy boxes of the timelines. */
const BIKE = { long: 50, wide: 17 };
const SIZES: Record<Track["kind"], [long: number, wide: number]> = {
  fish: [96, 50],
  car: [96, 50],
  bike: [54, 20],
  ambulance: [116, 54],
  walker: [22, 22],
  hat: [30, 30],
};

interface Lane {
  road: Route;
  axis: "ns" | "ew";
  /** Where along the lane its stop line is; null where there are no lights. */
  line: number | null;
  /** Side by side places, in units right of the lane's middle. */
  files: readonly number[];
  /** Where it must decide to cross or to wait, and where it is out again. */
  edge: number;
  out: number;
  /** Bikes a second, when there is room. */
  rate: number;
  /** The paths of the timelines that run along this lane. */
  carries: (d: string) => boolean;
  /** Only while nothing is being driven: these would come out in front of the goldfish. */
  idleOnly?: boolean;
}

const FAR = 1700;
const LANES: Record<MapId, () => Lane[]> = {
  signal: () => [...crossing(true), turning(true), ...pullingOut()],
  plain: () => [...crossing(false), turning(false), ...pullingOut()],
  roundabout: () => [
    { road: route(`M-${FAR} 35 H-226 Q-160 35 -107 62 A124 124 0 0 0 107 62 Q160 35 226 35 H${FAR}`), axis: "ew", line: null, edge: FAR - 214, out: FAR + 270, files: [-13, 13], rate: 0.42, carries: (d) => d.startsWith("M-960 35") },
    { road: route(`M${FAR} -35 H226 Q160 -35 107 -62 A124 124 0 0 0 -107 -62 Q-160 -35 -226 -35 H-${FAR}`), axis: "ew", line: null, edge: FAR - 214, out: FAR + 270, files: [-13, 13], rate: 0.5, carries: (d) => d.startsWith("M960 -35") },
    { road: route(`M-35 -${FAR} V-226 Q-35 -160 -62 -107 A124 124 0 0 0 -62 107 Q-35 160 -35 226 V${FAR}`), axis: "ns", line: null, edge: FAR - 214, out: FAR + 270, files: [-13, 13], rate: 0.45, carries: (d) => d.startsWith("M-35") },
  ],
};

function crossing(lights: boolean): Lane[] {
  const line = lights ? FAR - 174 : null;
  const [edge, out] = [line ?? FAR - 112, FAR + 100];
  const rate = lights ? 2 : 0.65;
  return [
    { road: route(`M-${FAR} 35 H${FAR}`), axis: "ew", line, edge, out, files: [-21, 0, 21], rate, carries: (d) => d.startsWith("M-960 35") },
    { road: route(`M${FAR} -35 H-${FAR}`), axis: "ew", line, edge, out, files: [-21, 0, 21], rate, carries: (d) => d.startsWith("M960 -35") },
    { road: route(`M-35 -${FAR} V${FAR}`), axis: "ns", line, edge, out, files: lights ? [0, 21] : [21], rate: lights ? 1.5 : 0.55, carries: (d) => d.startsWith("M-35") },
  ];
}

const turning = (lights: boolean): Lane => ({
  road: route(`M${FAR} -35 H106 A71 71 0 0 0 35 -106 V-${FAR}`),
  axis: "ew",
  line: lights ? FAR - 174 : null,
  edge: lights ? FAR - 174 : FAR - 112,
  out: FAR + 60,
  files: [12],
  rate: 0.3,
  carries: (d) => d.startsWith("M35") && d.endsWith("V-760"),
  idleOnly: true,
});

/** Up the street, people ride out of their front rooms and off with the traffic. */
const pullingOut = (): Lane[] =>
  [470, 820].map((y) => ({
    road: route(`M176 -${y} H88 A45 45 0 0 0 43 -${y + 45} V-${FAR}`),
    axis: "ns",
    line: null,
    edge: 70,
    out: 180,
    files: [0],
    rate: 0.4,
    carries: (d: string) => /V-\d+$/.test(d),
    idleOnly: true,
  }));

export interface Rider {
  id: number;
  x: number;
  y: number;
  heading: number;
  speed: number;
  /** Units a second, a second: negative while braking. */
  push: number;
  /** Seconds since it last had to brake for its life; large when all is calm. */
  scare: number;
  /** Radians it leans into a bend. */
  lean: number;
}

interface Agent extends Rider {
  lane: Lane;
  file: number;
  s: number;
  wish: number;
  /** It looked, saw its way clear, and is crossing. */
  going: boolean;
}

interface Body {
  x: number;
  y: number;
  /** Unit vector of its nose. */
  ux: number;
  uy: number;
  long: number;
  wide: number;
}

const body = (x: number, y: number, heading: number, long: number, wide: number): Body => {
  const a = (heading * Math.PI) / 180;
  return { x, y, ux: Math.sin(a), uy: -Math.cos(a), long, wide };
};
/** Is a point within `room` of a body? */
const near = (b: Body, x: number, y: number, room: number) => {
  const [dx, dy] = [x - b.x, y - b.y];
  return Math.abs(dx * b.ux + dy * b.uy) < b.long / 2 + room && Math.abs(dx * b.uy - dy * b.ux) < b.wide / 2 + room;
};

const COMFORT = 330;
const HARD = 950;
const PULL = 240;

export class Crowd {
  private agents: Agent[] = [];
  private readonly lanes: Lane[];
  private born = 0;
  private seed = 9;
  private rolling = false;
  /** How many had to be taken off the street. */
  lost = 0;

  constructor(
    map: MapId,
    private readonly most = 92,
  ) {
    this.lanes = LANES[map]();
  }

  get riders(): readonly Rider[] {
    return this.agents;
  }

  private roll() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  /** The street as it stands, to be put back later. */
  keep(): () => void {
    const agents = this.agents.map((agent) => ({ ...agent }));
    const { seed, born } = this;
    return () => {
      this.agents = agents.map((agent) => ({ ...agent }));
      this.seed = seed;
      this.born = born;
      this.rolling = false;
    };
  }

  /** Empties the street and lets it fill up again round the waiting picture. */
  settle(ride: Staged) {
    const steps = this.settling(ride);
    while (!steps.next().done);
  }

  /** The same a little at a time: stop at any yield and go on later. */
  *settling(ride: Staged): Generator<void> {
    this.agents = [];
    this.rolling = false;
    for (let i = 0; i < 170; i++) {
      this.step(0.1, ride, 0, true);
      if (i % 4 === 3) yield;
    }
    for (const agent of this.agents) agent.scare = 9;
  }

  /** Another ride is about to begin on the street as it stands. */
  fresh() {
    this.rolling = false;
  }

  /**
   * A ride begins: whoever a timeline is about to bring along a lane takes the place of the bikes
   * that were coming up it, so nobody is run into from behind. Bikes past the corner ride on.
   */
  private makeWay(ride: Staged) {
    this.agents = this.agents.filter((a) => !a.lane.idleOnly || a.s > a.lane.out);
    for (const { path, stops } of ride.script.tracks) {
      const lane = this.lanes.find((each) => !each.idleOnly && each.carries(path));
      const [start, s] = stops[0];
      if (!lane || start === 0) continue;
      const spot = route(path).at(s);
      const enters = FAR - Math.abs(lane.axis === "ew" ? spot.x : spot.y);
      // Without lights a bike may still stand and look; the one behind it would not wait.
      const upTo = lane.axis === "ew" ? FAR - 150 : Math.max(enters + 230, lane.line === null ? lane.edge + 20 : 0);
      this.agents = this.agents.filter((a) => a.lane !== lane || a.s >= upTo || a.s + a.wish * start * 1.3 < enters - 130);
    }
  }

  step(dt: number, ride: Staged, t: number, waiting: boolean) {
    if (dt <= 0) return;
    if (!waiting && !this.rolling) this.makeWay(ride);
    this.rolling = !waiting;
    const frame = ride.frame(t);
    const cast = ride.script.tracks;
    const now: (Body | null)[] = frame.actors.map((a) => (a.shown ? body(a.x, a.y, a.heading, ...SIZES[a.kind]) : null));
    // Where everyone in the timeline is going to be, a tenth of a second at a time.
    const later: (Body | null)[][] = [];
    const foresee = (k: number) =>
      (later[k] ??= cast.map((track) => {
        const spot = ride.spot(track.id, waiting ? 0 : t + k * 0.1);
        return spot && body(spot.x, spot.y, spot.heading, ...SIZES[track.kind]);
      }));
    /** Could it ride through from here without meeting anyone? */
    const clear = (agent: Agent, mine: boolean[]) => {
      // Never ride into the middle behind someone who is stuck there.
      if (this.agents.some((a) => a !== agent && a.lane === agent.lane && a.s > agent.s && a.s < a.lane.out && a.speed < 90)) return false;
      let { s, speed } = agent;
      for (let k = 1; k <= 60 && s < agent.lane.out; k++) {
        speed = Math.min(agent.wish + 90, speed + PULL * 0.1);
        s += speed * 0.1;
        const p = place(agent.lane, agent.file, s);
        const c = place(agent.lane, agent.file, s + 18);
        const e = place(agent.lane, agent.file, s - 18);
        if (foresee(k).some((b, i) => b && !mine[i] && (near(b, p.x, p.y, 16) || near(b, c.x, c.y, 16) || near(b, e.x, e.y, 16)))) return false;
      }
      return true;
    };

    for (const lane of this.lanes) {
      if (this.agents.length >= this.most || this.roll() > lane.rate * dt * 1.6) continue;
      if (lane.idleOnly && !waiting) continue;
      // Nobody new sets off in front of someone a timeline is about to bring along this lane.
      if (!waiting && cast.some((track) => lane.carries(track.path) && track.stops[0][0] > 0 && t < track.stops[0][0] + 1.5)) continue;
      const file = lane.files[Math.floor(this.roll() * lane.files.length)];
      if (this.agents.some((a) => a.lane === lane && a.file === file && a.s < 90)) continue;
      const wish = 165 + 75 * this.roll();
      this.agents.push({ id: this.born++, lane, file, s: 0, wish, going: false, speed: wish, push: 0, scare: 9, lean: 0, ...place(lane, file, 0) });
    }

    /** Who comes along each lane itself: they are followed or fled from, not given way to. */
    const own = new Map(this.lanes.map((lane) => [lane, cast.map((track) => lane.carries(track.path))]));
    const others = this.agents.map((a) => body(a.x, a.y, a.heading, BIKE.long, BIKE.wide));
    this.agents.forEach((agent, i) => {
      const { lane, file } = agent;
      let wish = agent.going ? agent.wish + 90 : agent.wish;
      let room = Infinity;
      const mine = own.get(lane)!;
      const lamp: Lamp | undefined = frame.lights?.[lane.axis];
      if (lane.line !== null && lamp && lamp !== "green" && agent.s < lane.line) {
        const left = lane.line - agent.s - BIKE.long / 2;
        if (left > -4 && (lamp === "red" || (agent.speed * agent.speed) / (2 * 520) < left)) room = left;
      }
      const left = lane.edge - agent.s - BIKE.long / 2;
      if (agent.s > lane.out) agent.going = false;
      else if (!agent.going && agent.s < lane.edge + 30 && left < (agent.speed * agent.speed) / (2 * COMFORT) + 30 && room > left) {
        if (clear(agent, mine)) agent.going = left < 24;
        else room = Math.min(room, Math.max(0, left));
      }
      for (let ahead = 12; ahead < 250; ahead += 14) {
        if (ahead - BIKE.long / 2 - 8 > room) break;
        const p = place(lane, file, agent.s + ahead + BIKE.long / 2 - 12);
        const blocked =
          now.some((b) => b && near(b, p.x, p.y, 10)) ||
          others.some((b, j) => j !== i && near(b, p.x, p.y, 5) && !(this.agents[j].id > agent.id && near(others[i], b.x, b.y, 30) && this.agents[j].s < agent.s));
        if (blocked) {
          room = Math.min(room, ahead - 12 - 12);
          break;
        }
      }
      // Someone faster is coming up behind: get along.
      cast.forEach((_, k) => {
        const b = now[k];
        if (!b || !mine[k]) return;
        const [dx, dy] = [agent.x - b.x, agent.y - b.y];
        const lead = dx * b.ux + dy * b.uy;
        if (lead > 0 && lead < 330 && Math.abs(dx * b.uy - dy * b.ux) < 40) wish = Math.max(wish, frame.actors[k].speed * 1.06 + 12);
      });
      const cap = Math.min(wish, room === Infinity ? Infinity : Math.sqrt(2 * COMFORT * Math.max(0, room)));
      const before = agent.speed;
      agent.speed = Math.max(0, before + Math.min(PULL * dt, Math.max(-HARD * dt, cap - before)));
      agent.push = (agent.speed - before) / dt;
      agent.scare = agent.push < -620 && before > 60 ? 0 : agent.scare + dt;
      agent.s += agent.speed * dt;
      const from = agent.heading;
      Object.assign(agent, place(lane, file, agent.s));
      const bend = Math.max(-0.45, Math.min(0.45, (((from - agent.heading) / dt) * agent.speed) / 60000));
      agent.lean += (bend - agent.lean) * Math.min(1, dt * 7);
      others[i] = body(agent.x, agent.y, agent.heading, BIKE.long, BIKE.wide);
    });
    // The rule that nothing is ever drawn hitting anything outranks a motorbike: if one is still about to, it is gone.
    const kept = this.agents.filter((a) => {
      if (a.s >= a.lane.road.length - 5) return false;
      const [ux, uy] = [Math.sin((a.heading * Math.PI) / 180) * 18, -Math.cos((a.heading * Math.PI) / 180) * 18];
      const hit = now.some((b) => b && [-1, 0, 1].some((k) => near(b, a.x + ux * k, a.y + uy * k, 8)));
      if (hit && !waiting) this.lost++;
      return !hit;
    });
    this.agents = kept;
  }
}

function place(lane: Lane, file: number, s: number) {
  const spot = lane.road.at(s);
  const a = (spot.heading * Math.PI) / 180;
  return { x: spot.x + Math.cos(a) * file, y: spot.y + Math.sin(a) * file, heading: spot.heading };
}
