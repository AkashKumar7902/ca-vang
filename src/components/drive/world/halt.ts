// The taxi stands and somebody gets in or out: the teacher in the school's yard, a passenger at the kerb.
// Where the car is at each second, where they walk, and what they do in the back seat, which only the
// mirror sees.
import * as THREE from "three";
import type { HaltId, RiderId } from "@/lib/drive/types";
import { Kit, M } from "./kit";
import { C, type Look } from "./look";
import { CAST, faces, float, P, person, reach, stride, type Person } from "./people";

const { abs, exp, max, min, sin } = Math;
const clamp01 = (u: number) => min(1, max(0, u));

/** Seconds: the car rolls up; they set out; they walk; the door shuts and they sit; the taxi drives on. */
interface Plan {
  comes: number;
  sets: number;
  walks: number;
  stays: number;
}
const PLANS: Record<"exam" | "fare", Plan> = {
  exam: { comes: 2.9, sets: 2.3, walks: 1.9, stays: 2.3 },
  fare: { comes: 2.1, sets: 2.1, walks: 1.6, stays: 0.7 },
};

/** Into the yard: along the street, through the gate, and round to the left to where the teacher waits. Metres. */
const INTO = new THREE.CatmullRomCurve3([[-1.4, -37], [-1.3, -26], [-1.0, -15], [0.2, -7.5], [2.6, -1.6]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
const LONG = INTO.getLength();
/** Up the street to the kerb, in timeline units, and how far in it pulls. */
const KERB = { from: 420, in: 5 };

/** Where they wait, pass the window and reach the door, in the car's own axes: x to the right, z back. */
const WAIT = { exam: [2.0, -4.4], fare: [2.35, -5.4] } as const;
const DOOR = [1.75, 1.5] as const;
/** The back seat, as far behind the mirror's eye as fills it. */
const SEAT = new THREE.Vector3(0.44, 0.37, 2.98);
/**
 * The back of the taxi round whoever sits in it: the bench behind them, the sides and the rear window's
 * frame. Only the mirror sees it, and only while somebody is there: without it they seem to be out in the
 * street, riding alongside.
 */
function backSeat(look: Look) {
  const kit = new Kit();
  const at = SEAT.z + 0.24;
  kit.box(1.66, 0.62, 0.12, C.seat, 0, 1.17, at + 0.04).rod(0.07, 0.07, 1.66, C.seat, 0, 1.48, at + 0.02, { rz: Math.PI / 2 }, 12);
  kit.box(1.66, 0.014, 0.014, C.piping, 0, 1.5, at - 0.052);
  for (const x of [-0.52, -0.17, 0.17, 0.52]) kit.box(0.014, 0.3, 0.012, C.seatDark, x, 1.33, at - 0.026);
  for (const side of [-1, 1]) {
    // the sides of the car, running back from the eye to the corner posts
    kit.box(0.08, 0.1, at - 1.7, C.dash1, side * 0.89, 1.34, (at + 1.7) / 2).box(0.03, 0.02, at - 1.7, C.piping, side * 0.85, 1.4, (at + 1.7) / 2);
    kit.box(0.11, 0.82, 0.08, C.pillar, side * 0.82, 1.77, at + 0.06);
  }
  kit.box(1.75, 0.09, 0.08, C.pillar, 0, 2.08, at + 0.06);
  const mesh = new THREE.Mesh(kit.build(), look.both);
  mesh.layers.set(2);
  mesh.visible = false;
  return mesh;
}

/** Out again: from the door to the pavement ahead. */
const OUT = { walks: 1.3, to: [1.95, -3.4] as const };

/** How the car stands at a moment of a halt. */
export interface Stand {
  x: number;
  z: number;
  /** Degrees, 180 is towards the south. */
  heading: number;
  /** Metres a second. */
  speed: number;
  /** Units short of the place it stops at (the kerb only). */
  short: number;
  /** Units it has pulled in to the kerb. */
  aside: number;
}

/** 1 at first, 0 on arrival, slowing all the way. */
const left = (u: number) => (1 - clamp01(u)) ** 1.9;
const pace = (u: number, long: number, seconds: number) => (u >= 1 ? 0 : (1.9 * (1 - u) ** 0.9 * long) / seconds);

export function standAt(id: HaltId, t: number): Stand {
  if (id === "parked") return { x: 0, z: 12.2, heading: 0, speed: 0, short: 0, aside: 0 };
  const u = clamp01(t / PLANS[id].comes);
  if (id === "fare") return { x: 0, z: 0, heading: 0, speed: pace(u, KERB.from * M, PLANS.fare.comes), short: KERB.from * left(u), aside: KERB.in * u * u * (3 - 2 * u) };
  const at = INTO.getPointAt(1 - left(u));
  const way = INTO.getTangentAt(1 - left(u));
  return { x: at.x, z: at.z, heading: (Math.atan2(way.x, -way.z) * 180) / Math.PI, speed: pace(u, LONG, PLANS.exam.comes), short: 0, aside: 0 };
}

const clipboard = (kit: Kit) => {
  kit.box(0.06, 0.24, 0.02, P.son, 0, 0.97, -0.165);
  kit.box(0.3, 0.38, 0.018, P.nau, -0.03, 0.9, -0.3, { rx: -0.16 }).box(0.25, 0.3, 0.01, P.diep, -0.03, 0.885, -0.312, { rx: -0.16 }).box(0.12, 0.045, 0.03, P.vang, -0.03, 1.07, -0.288, { rx: -0.16 });
  for (let i = 0; i < 4; i++) kit.box(0.17, 0.012, 0.004, P.lam, -0.03, 0.97 - i * 0.055, -0.332 + i * 0.009, { rx: -0.16 });
};
const pencil = (kit: Kit) => kit.rod(0.013, 0.013, 0.2, P.vang, 0.0, -0.52, -0.1, { rx: 1.1 }, 6);

/** Everybody who ever sits in the back, made when they are first needed. */
export class Riders {
  /** Somebody stands or walks outside: where, in the car's own axes. The eye turns to them. */
  outside: THREE.Vector3 | null = null;
  /** Who sits in the back. */
  who: RiderId | null = null;
  private readonly made = new Map<RiderId, Person>();
  private readonly walked = new THREE.Vector3();
  private mood: "gasp" | "write" | "glad" | null = null;
  private since = 0;
  private out: { who: RiderId; glad: boolean; t: number } | null = null;
  private readonly back: THREE.Mesh;

  constructor(
    private readonly look: Look,
    private readonly street: THREE.Object3D,
    private readonly car: THREE.Object3D,
  ) {
    this.back = backSeat(look);
    car.add(this.back);
  }

  private one(who: RiderId): Person {
    let made = this.made.get(who);
    if (!made) {
      made = who === "teacher" ? person(this.look, { ...CAST.teacher, walks: true }, pencil, clipboard) : person(this.look, { ...CAST.late, walks: true });
      made.node.visible = false;
      this.made.set(who, made);
    }
    return made;
  }

  /** Made and drawn once before anybody watches. */
  prepare(who: RiderId) {
    this.street.add(this.one(who).node);
  }

  private place(who: RiderId, seated: boolean) {
    const one = this.one(who);
    const home = seated ? this.car : this.street;
    if (one.node.parent !== home) home.add(one.node);
    // Layer 2 is the mirror's alone.
    one.node.traverse((each) => each.layers.set(seated ? 2 : 0));
    one.node.visible = true;
    return one;
  }

  /** Puts somebody in the back at once, or leaves it empty. */
  seat(who: RiderId | null) {
    if (who === this.who) return;
    if (this.who && this.out?.who !== this.who) this.one(this.who).node.visible = false;
    this.who = who;
    this.mood = null;
    if (!who) return;
    this.out = null;
    const one = this.place(who, true);
    one.node.position.copy(SEAT);
    one.node.rotation.set(0, 0, 0);
    stride(one, 0, false);
    one.body.rotation.set(0, 0, 0);
  }

  /** Something happened: the passenger throws up their hands, the teacher writes it down. */
  react(mood: "gasp" | "write" | "glad") {
    this.mood = mood;
    this.since = 0;
  }

  /** They get out here, as soon as the car stands. */
  alight(glad: boolean) {
    if (this.who) this.out = { who: this.who, glad, t: -1 };
  }

  /** Nobody is outside any more. */
  gone() {
    this.outside = null;
    // Skipped halfway to the door, they would be left standing in the next street.
    for (const [who, one] of this.made) if (who !== this.who) one.node.visible = false;
    this.out = null;
  }

  /** Walks somebody from one spot beside the car to another; `u` 0 to 1. */
  private walk(one: Person, from: readonly [number, number], to: readonly [number, number], u: number, up: number, seconds: number) {
    const way = u * u * (3 - 2 * u);
    this.walked.set(from[0] + (to[0] - from[0]) * way, 0, from[1] + (to[1] - from[1]) * way);
    this.outside = this.walked;
    one.node.position.copy(this.car.localToWorld(this.walked.clone())).setY(up);
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    // Quick legs for short steps, whatever the pace.
    stride(one, (way * long) / M, u > 0 && u < 1 && seconds > 0);
    if (u > 0 && u < 1) one.node.rotation.y = this.car.rotation.y + faces(to[0] - from[0], to[1] - from[1]);
  }

  private facesCar(one: Person, dt: number) {
    const p = this.car.worldToLocal(one.node.position.clone());
    const to = this.car.rotation.y + faces(0.2 - p.x, 0.4 - p.z);
    one.node.rotation.y += Math.atan2(sin(to - one.node.rotation.y), Math.cos(to - one.node.rotation.y)) * (1 - exp(-9 * dt));
  }

  /** The seconds of a halt. Says "sat" at the moment the door shuts behind them, "off" when the taxi may go. */
  wait(id: "exam" | "fare", t: number, life: number, dt: number): "sat" | "off" | null {
    const { sets, walks, stays } = PLANS[id];
    const who: RiderId = id === "exam" ? "teacher" : "student";
    const up = id === "exam" ? 0 : 0.16;
    if (t >= sets + walks) {
      if (this.who !== who) {
        this.outside = null;
        this.seat(who);
        return "sat";
      }
      return t >= sets + walks + stays ? "off" : null;
    }
    this.seat(null);
    const one = this.place(who, false);
    if (t < sets) {
      // Waiting where the car is going to stop, not where it is now.
      const stop = standAt(id, 99);
      const [x, z] = WAIT[id];
      const [sin_, cos_] = [sin((stop.heading * Math.PI) / 180), Math.cos((stop.heading * Math.PI) / 180)];
      if (id === "exam") one.node.position.set(stop.x + x * cos_ - z * sin_, up, stop.z + x * sin_ + z * cos_);
      else one.node.position.copy(this.car.position).add(new THREE.Vector3(x + (KERB.in - standAt(id, t).aside) * M, up, z - standAt(id, t).short * M));
      this.outside = this.car.worldToLocal(one.node.position.clone());
      this.facesCar(one, t === 0 ? 9 : dt);
      stride(one, 0, false);
      if (id === "fare") reach(one, 2.6 + 0.35 * sin(life * 11), -0.15, 0, dt);
      else holds(one, 0, life, dt);
      float(one, life);
      if (id === "fare") one.body.position.y = 0.05 * abs(sin(life * 5.5));
    } else {
      this.walk(one, WAIT[id], DOOR, clamp01((t - sets) / walks), up, walks);
      if (id === "exam") holds(one, 0, life, dt);
      else reach(one, 0.14, 0, 0, dt);
    }
    return null;
  }

  /** Every frame. `stands`: the car is not moving. Says "out" at the moment somebody opens the door. */
  tick(life: number, dt: number, stands: boolean): "out" | null {
    this.since += dt;
    this.back.visible = this.who !== null;
    if (this.who) {
      const one = this.one(this.who);
      float(one, life);
      if (this.who === "teacher") {
        const writes = this.mood === "write" && this.since < 1.5;
        holds(one, writes ? 1 : 0, life, dt);
        one.head.rotation.x += ((writes ? -0.42 : 0) - one.head.rotation.x) * (1 - exp(-8 * dt));
      } else {
        const gasps = this.mood === "gasp" && this.since < 2.4;
        const up = gasps ? 2.75 + 0.12 * sin(life * 23) : 0.5;
        reach(one, up, gasps ? -0.1 : 0.9, 0, dt);
        if (one.left) {
          one.left.rotation.z = -one.arm.rotation.z;
          one.left.rotation.x = one.arm.rotation.x;
        }
        // cannot sit still
        one.body.position.y = gasps ? 0.05 * abs(sin(this.since * 16)) * exp(-this.since) : 0.018 * abs(sin(life * 4.4));
        one.body.rotation.z = gasps ? 0 : 0.05 * sin(life * 2.2);
        one.head.rotation.y = gasps ? 0 : 0.35 * sin(life * 1.5);
      }
    }
    const { out } = this;
    if (!out) return null;
    if (out.t < 0) {
      if (!stands) return null;
      out.t = 0;
      this.who = null;
      this.place(out.who, false);
      return "out";
    }
    out.t += dt;
    const one = this.one(out.who);
    const u = clamp01(out.t / OUT.walks);
    this.walk(one, DOOR, OUT.to, u, 0.16, OUT.walks);
    if (u < 1) reach(one, 0.14, 0, 0, dt);
    else {
      this.facesCar(one, dt);
      float(one, life);
      one.head.rotation.y *= exp(-8 * dt);
      if (out.glad) {
        reach(one, 2.6 + 0.35 * sin(life * 10), -0.15, 0, dt);
        one.body.position.y = 0.07 * abs(sin(life * 6));
      } else {
        // both hands to the head, and a shiver
        reach(one, 2.8, -0.25, 0, dt);
        one.body.rotation.z = 0.05 * sin(life * 21);
      }
      if (one.left) one.left.rotation.z += ((out.glad ? -0.14 : -2.8) - one.left.rotation.z) * (1 - exp(-9 * dt));
    }
    return null;
  }

  dispose() {
    this.back.geometry.dispose();
    for (const { node } of this.made.values()) node.traverse((each) => each instanceof THREE.Mesh && each.geometry.dispose());
  }
}

/** The teacher's board against the chest, one hand under it, the pencil in the other; `writes` 0 or 1. */
function holds(one: Person, writes: number, life: number, dt: number) {
  reach(one, 0.14, 1.15 + writes * (0.1 + 0.07 * sin(life * 19)), -0.45 - writes * 0.1 * sin(life * 13), dt);
  one.left?.rotation.set(0.95, 0.35, -0.1);
}
