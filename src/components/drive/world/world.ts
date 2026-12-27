// The rig: plays a timeline from inside the car. It owns the renderer, the eye and everyone's moods;
// what happens and when comes from the script, by way of player.ts.
import * as THREE from "three";
import { Crowd } from "@/lib/drive/crowd";
import type { Staged } from "@/lib/drive/player";
import { ENDINGS, SCENES, type ActorKind, type Cue, type MapId, type SceneId } from "@/lib/drive/types";
import { BOWL, type Cabin, makeCabin } from "./cabin";
import { M, bakeLight, clear } from "./kit";
import { C, LIGHT, type Look, makeLook } from "./look";
import { Marks } from "./marks";
import { type Street, buildStreet } from "./street";
import { type Extra, Swarm, makeActor } from "./traffic";

const { PI, sin, exp, abs, min, max } = Math;
const RAD = PI / 180;
const clamp = (value: number, low: number, high: number) => min(high, max(low, value));
const ease = (u: number) => u * u * (3 - 2 * u);
/** Closes the gap to a target at a steady rate whatever the frame rate. */
const toward = (value: number, target: number, rate: number, dt: number) => target + (value - target) * exp(-rate * dt);
/** A phone or a tablet: fewer motorbikes, and no sharper than its screen needs. */
const coarse = () => window.matchMedia("(pointer: coarse)").matches;
const bump = (u: number) => (u <= 0 || u >= 1 ? 0 : sin(PI * u) ** 0.7);

/** Which way the goldfish turns to look at you, in the seat beside and behind it. */
const TO_YOU = 2.25;
const ARRIVES = { from: 640, seconds: 3.4 };
/** It waits a little short of the junction, and rolls these last units while it thinks your words over. */
const SHORT = 64;

/** Is there a graphics card behind the page, or is the processor painting every point itself? */
export function software(): boolean {
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return true;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

export interface Now {
  ride: Staged;
  /** Seconds into the ride; 0 while waiting. */
  t: number;
  waiting: boolean;
  thinking: boolean;
  /** A clock that never stops. */
  life: number;
  /** No motion of any kind. */
  still: boolean;
}

export class World {
  /** 0 to 1: how white the screen is. The page draws it, over everything. */
  flash = 0;
  /** Called once when this machine cannot keep up even with a coarser picture. */
  onSlow: (() => void) | null = null;
  /** Set when a motorbike of the crowd had to brake hard for the goldfish. */
  onFright: (() => void) | null = null;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly look: Look;
  private readonly scene = new THREE.Scene();
  private readonly eye = new THREE.PerspectiveCamera(56, 1, 0.06, 900);
  private readonly rear = new THREE.PerspectiveCamera(38, 3.2, 0.3, 500);
  private readonly car = new THREE.Group();
  private readonly hull = new THREE.Group();
  private readonly cabin: Cabin;
  private readonly marks = new Marks();
  private readonly swarm: Swarm;
  private readonly streets = new Map<MapId, Street>();
  private street: Street | null = null;
  private crowd: Crowd | null = null;
  private place: SceneId | null = null;
  private ride: Staged | null = null;
  private extras = new Map<string, Extra>();

  private pitch = 0;
  private roll = 0;
  private yaw = 0;
  private headX = 0;
  private headY = 0;
  private headZ = 0;
  private turn = TO_YOU;
  private tip = 0;
  private mouth = 0;
  private wheel = 0;
  private slope = { x: 0, z: 0, vx: 0, vz: 0 };
  private behind = 0;
  private arriving = 9;
  private shake = 0;
  private stare: { id: string; at: number } | null = null;
  private wet = false;
  private glad = false;
  private talk = 0;
  private frames = 0;
  private ratio = 1;
  private gone = false;
  private paced = 0;
  private slow = 0;
  private fast = 0;

  /**
   * `lite`: for machines without a graphics card. The same junction, lights and goldfish, with fewer
   * houses and motorbikes, the light painted in, no picture in the mirror, and a coarser grid of points.
   */
  constructor(
    private readonly canvas: HTMLCanvasElement,
    readonly lite = false,
  ) {
    bakeLight(lite);
    // An opaque canvas: the page behind it need not be mixed in, which costs a processor dearly.
    const wants = { alpha: false, antialias: !lite, stencil: false, powerPreference: "high-performance" } as const;
    const context = canvas.getContext("webgl2", wants) as WebGL2RenderingContext | null;
    if (!context) throw new Error("no WebGL here");
    this.renderer = new THREE.WebGLRenderer({ canvas, context });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.look = makeLook(lite);
    this.scene.fog = new THREE.Fog(C.haze, lite ? 20 : LIGHT.hazeFrom, lite ? 54 : LIGHT.hazeTo);
    this.scene.background = new THREE.Color(C.skyLow);
    const sun = new THREE.DirectionalLight(LIGHT.sun, LIGHT.sunPower);
    sun.position.set(...LIGHT.sunFrom);
    this.scene.add(new THREE.HemisphereLight(LIGHT.sky, LIGHT.ground, LIGHT.ambient), sun);
    this.cabin = makeCabin(this.look, lite);
    this.hull.add(this.cabin.node, this.eye);
    this.car.add(this.hull, this.rear);
    this.rear.position.set(0, 1.75, 1.7);
    this.rear.rotation.y = PI;
    this.eye.layers.enable(1);
    this.eye.rotation.order = "YXZ";
    this.swarm = new Swarm(this.look, lite ? 26 : 96);
    this.scene.add(this.car, this.swarm.node, this.marks.node);
    this.ratio = this.sharpest;
  }

  private get sharpest() {
    return this.lite ? 0.6 : min(window.devicePixelRatio || 1, 2);
  }

  /** Puts up a junction. `arrive`: the car comes up the street to it instead of simply being there. */
  show(scene: SceneId, waiting: Staged, arrive: boolean) {
    if (this.place === scene) return;
    this.place = scene;
    const { map } = SCENES[scene];
    let street = this.streets.get(map);
    if (!street) this.streets.set(map, (street = buildStreet(this.look, map)));
    if (this.street !== street) {
      if (this.street) this.scene.remove(this.street.node);
      this.scene.add(street.node);
      this.street = street;
    }
    this.cabin.reflect(!this.lite || scene === "ambulance");
    this.crowd = new Crowd(map, this.lite ? 20 : coarse() ? 56 : 92);
    this.crowd.settle(waiting);
    this.arriving = arrive ? 0 : 9;
    this.behind = arrive ? ARRIVES.from : SHORT;
    this.begin(waiting);
  }

  /** A ride is about to play from its first frame, or the waiting picture is back. */
  begin(ride: Staged, again = false) {
    this.marks.clear();
    this.stare = null;
    this.wet = this.glad = false;
    this.flash = 0;
    this.talk = ride.script.ending.endsWith("stall") ? 2.6 : 0;
    if (again) this.crowd?.settle(ride);
    if (this.ride === ride) return;
    this.ride = ride;
    for (const extra of this.extras.values()) clear(extra.node);
    this.extras.clear();
    for (const { id, kind, tint } of ride.script.tracks) {
      if (kind === "fish") continue;
      const extra = makeActor(this.look, kind as Exclude<ActorKind, "fish">, tint);
      extra.node.visible = false;
      this.extras.set(id, extra);
      this.scene.add(extra.node);
    }
  }

  /** The things a cue shows. Sounds are the caller's. */
  cue({ name, actor }: Cue) {
    if (name === "flash") {
      this.flash = 1;
      const from = this.street?.camera;
      if (from) this.marks.add("flash", 9, 0.45, () => from);
    }
    const kind = this.ride?.script.tracks.find((track) => track.id === actor)?.kind;
    const over = (up: number) => () => {
      const extra = actor ? this.extras.get(actor) : undefined;
      return extra?.node.visible ? new THREE.Vector3(extra.node.position.x, up, extra.node.position.z) : null;
    };
    if (actor && actor !== "fish" && kind && name !== "question") {
      this.stare = { id: actor, at: 0 };
      if (name === "horn") this.marks.add("horn", 1.5, 0.8, over(kind === "ambulance" ? 3.5 : 2.3));
      if (name === "screech") {
        this.shake = 1;
      }
      if (name === "startle") this.marks.add("!", 1.0, 0.9, over(kind === "bike" ? 2.7 : 2.4));
    }
    if (name === "question") {
      const spot = new THREE.Vector3();
      this.marks.add("?", 0.22, 9999, () => this.hull.localToWorld(spot.set(BOWL.x + 0.2, BOWL.y + 0.42, BOWL.z)));
      this.talk = 2.4;
    }
  }

  verdict() {
    this.talk = 1.5;
  }

  resize(width: number, height: number) {
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(width, height, false);
    this.eye.aspect = width / max(1, height);
    this.eye.updateProjectionMatrix();
  }

  /** Draws one frame, `dt` seconds after the last. */
  draw(now: Now, dt: number) {
    const { ride, t, waiting, thinking, life, still } = now;
    const { street, crowd } = this;
    if (!street || !crowd || this.gone) return;
    const frame = ride.frame(t);
    const fishes = frame.actors.find((actor) => actor.kind === "fish")!;
    const s = fishes.s;

    /* the car */
    if (waiting && this.arriving < ARRIVES.seconds) {
      this.arriving += dt;
      const left = max(0, 1 - this.arriving / ARRIVES.seconds);
      this.behind = SHORT + (ARRIVES.from - SHORT) * left ** 2.2;
    } else if (still) this.behind = 0;
    else if (!waiting) this.behind = toward(this.behind, 0, 3.2, dt);
    else if (thinking) this.behind = max(0, this.behind - (3 + 13 * min(1, this.behind / 30)) * dt);
    else this.behind = max(this.behind, SHORT * 0.5);
    const rolling = still || !waiting ? 0 : this.arriving < ARRIVES.seconds ? ((this.behind - SHORT) * 2.2) / max(0.4, ARRIVES.seconds - this.arriving) : thinking && this.behind > 0 ? 14 : 0;
    const speed = fishes.speed + rolling;
    const v = (at: number) => ((ride.travelled("fish", at + 0.06) ?? s) - (ride.travelled("fish", max(0, at - 0.06)) ?? s)) / (at < 0.06 ? 0.06 + at : 0.12);
    const pull = still ? 0 : clamp(((v(t + 0.05) - v(max(0, t - 0.09))) / 0.14 / 330) * (waiting ? 0 : 1) - (rolling > 20 && this.arriving > 1 ? 0.35 : 0), -1.6, 1.3);
    const bendBy = (ride.spotAt("fish", s + 26)!.heading - ride.spotAt("fish", s - 10)!.heading) / 36;
    const side = still ? 0 : clamp((speed * speed * bendBy * RAD) / 330, -1.3, 1.3);

    this.car.position.set(fishes.x * M, 0, (fishes.y + this.behind) * M);
    this.car.rotation.y = -fishes.heading * RAD;
    const buzz = still ? 0 : (0.0016 + min(0.006, speed * 0.000016)) * (thinking ? 1.9 : 1);
    this.pitch = toward(this.pitch, pull * 0.03, 7, dt);
    this.roll = toward(this.roll, side * 0.035, 7, dt);
    this.hull.rotation.set(this.pitch, 0, this.roll);
    this.hull.position.y = buzz * (sin(life * 61) + 0.7 * sin(life * 37 + 1)) + 0.008 * sin(life * 2.1 + s * 0.021) * min(1, speed / 160);

    /* the eye: a passenger thrown about a little, who looks where it matters */
    const wide = this.eye.aspect;
    const tall = clamp((1.15 - wide) / 0.6, 0, 1);
    this.headZ = toward(this.headZ, clamp(pull * 0.075, -0.11, 0.07), 6, dt);
    this.headX = toward(this.headX, -side * 0.06, 5, dt);
    this.headY = toward(this.headY, 0, 6, dt);
    this.shake = toward(this.shake, 0, 5, dt);
    const jolt = still ? 0 : this.shake * 0.012;
    this.eye.position.set(
      0.3 - 0.24 * tall + this.headX + jolt * sin(life * 83),
      1.4 + 0.03 * tall + this.headY + jolt * sin(life * 97) - abs(this.headZ) * 0.18,
      0.9 + 0.42 * tall + this.headZ,
    );
    let gaze = -0.15 + 0.02 * tall;
    if (!waiting) gaze += clamp((ride.spotAt("fish", s + 60)!.heading - fishes.heading) * RAD * 0.55, -0.4, 0.5);
    // where the goldfish looks before it goes, you look too
    if (!waiting && t < ride.script.verdictAt && !this.stare) gaze += clamp(frame.fish.turn * RAD, -1.4, 0.95) * 0.34;
    if (this.stare) {
      this.stare.at += dt;
      const other = this.extras.get(this.stare.id);
      if (this.stare.at > 1.2 || !other?.node.visible) this.stare = null;
      else {
        const p = this.car.worldToLocal(other.node.position.clone());
        const bearing = Math.atan2(p.x, -p.z);
        // Someone behind is a matter for the mirror.
        if (abs(bearing) < 1.45) gaze += (clamp(bearing, -0.75, 0.85) - gaze) * 0.8 * bump(this.stare.at / 1.2);
        else this.stare = null;
      }
    }
    this.yaw = still ? gaze : toward(this.yaw, gaze, 6.5, dt);
    this.eye.rotation.set(-0.075 - 0.01 * tall + this.pitch * 0.4, -this.yaw, -this.roll * 0.5);
    const fov = wide > 1.15 ? 56 : 56 + 22 * tall;
    if (abs(this.eye.fov - fov) > 0.01) {
      this.eye.fov = fov;
      this.eye.updateProjectionMatrix();
    }

    /* the wheel and the dials */
    this.wheel = toward(this.wheel, clamp(bendBy * 36 * RAD * 3, -1.15, 1.15) + (waiting ? 0.03 * sin(life * 1.7) : 0), 9, dt);
    this.cabin.steer(this.wheel);
    this.cabin.dials(speed / 330 + 0.02 * sin(life * 9), fishes.lit);

    this.drive(now, frame, dt, pull, side);
    this.others(now, frame, dt);
    street.lights(frame.lights);
    this.marks.tick(dt);
    this.flash = max(0, this.flash - dt * (this.flash > 0.6 ? 3 : 2.2));

    /* the mirror, on every other frame */
    // The lighter world has one only where someone is coming up from behind.
    if (this.lite ? this.place === "ambulance" && this.frames++ % 4 === 0 : this.frames++ % 2 === 0) {
      this.renderer.setRenderTarget(this.cabin.mirror);
      this.renderer.render(this.scene, this.rear);
      this.renderer.setRenderTarget(null);
    }
    this.renderer.render(this.scene, this.eye);
  }

  /** The goldfish: where it looks, what its face does, and its water. */
  private drive({ ride, t, waiting, thinking, life, still }: Now, frame: ReturnType<Staged["frame"]>, dt: number, pull: number, side: number) {
    const { goldfish } = this.cabin;
    const { fish } = frame;
    const kind = ENDINGS[ride.script.ending].kind;
    const after = t - ride.script.verdictAt;
    const asked = kind === "stall" && !waiting && ride.script.cues.some((cue) => cue.name === "question" && t >= cue.t);
    let turn: number;
    let gazeX = 0.25 * sin(life * 0.7);
    let gazeY = 0;
    if (waiting) {
      const glance = life % 8 > 5.6;
      turn = thinking ? TO_YOU - 0.5 + 0.35 * sin(life * 1.9) : glance ? 0.45 : TO_YOU;
      if (thinking) gazeY = 0.8;
    } else if (asked) turn = TO_YOU + 0.22 * sin(life * 1.6);
    else if (kind === "unlawful" && after > 0.25) turn = TO_YOU;
    else if (kind === "lawful" && after > 0) turn = fish.turn * RAD + TO_YOU * ease(clamp(after / 0.9, 0, 1));
    else turn = fish.turn * RAD + 0.85;
    if (!waiting && !asked && after < 0) gazeX = clamp(fish.turn / 78, -1, 1) * 0.6;
    this.turn = still ? turn : toward(this.turn, turn, kind === "lawful" && after > 0 ? 16 : 7, dt);
    this.tip = toward(this.tip, thinking ? 0.35 : asked ? 0.22 : clamp(pull * 0.25, -0.35, 0.3), 5, dt);
    if (thinking) this.talk = 0.3; // says your words over to itself
    this.talk = max(0, this.talk - dt);
    const says = this.talk > 0 ? 0.25 + 0.75 * abs(sin(life * 9.5) * sin(life * 3.1 + 1)) : 0;
    this.mouth = toward(this.mouth, fish.eyes === "wide" && !asked ? max(0.75, says) : fish.eyes === "happy" ? max(0.5, says) : says, 18, dt);

    const { slope } = this;
    const steps = max(1, Math.ceil(dt / 0.012));
    const h = min(dt, 0.1) / steps;
    for (let i = 0; i < steps && !still; i++) {
      slope.vx += (-150 * slope.x - 4.2 * slope.vx + 62 * side) * h;
      slope.vz += (-150 * slope.z - 4.2 * slope.vz - 62 * pull) * h;
      slope.x = clamp(slope.x + slope.vx * h, -0.75, 0.75);
      slope.z = clamp(slope.z + slope.vz * h, -0.75, 0.75);
    }
    const calm = (fish.eyes === "shut" || fish.eyes === "wide") && kind === "unlawful" && after > 1.5;
    if (calm) {
      gazeX = 0.55 * sin(life * 0.9);
      gazeY = -0.5;
    }
    const bob = still ? 0 : 0.009 * sin(life * 2) + (thinking ? 0.012 * sin(life * 5) : 0);
    goldfish.pose(
      {
        turn: this.turn,
        tip: this.tip,
        roll: clamp(side * -0.3 + 0.05 * sin(life * 1.4), -0.5, 0.5),
        x: clamp(-side * 0.05, -0.05, 0.05) + 0.008 * sin(life * 1.1),
        y: bob + 0.045 * (fish.size - 1) * 6,
        z: clamp(pull * 0.05, -0.06, 0.06),
        size: 1 + (fish.size - 1) * 0.55,
        // caught, it screws its eyes shut; then it has to look at you
        eyes: (asked && fish.eyes === "wide") || calm ? "open" : fish.eyes,
        mouth: this.mouth,
        effort: clamp(0.35 + frame.actors[0].speed / 300 + (fish.size > 1.02 ? 1.4 : 0) + (fish.joy !== null ? 1.2 : 0), 0, 2.2),
        gazeX,
        gazeY,
      },
      still ? 1 : life,
    );
    goldfish.slosh(slope.x, slope.z, still ? 0 : 0.012 + 0.05 * (abs(slope.vx) + abs(slope.vz)) * 0.1 + (fish.splash !== null ? 0.12 : 0), life);
    if (fish.splash !== null && !this.wet) goldfish.splash(1);
    this.wet = fish.splash !== null;
    if (fish.joy !== null && !this.glad) goldfish.bubbles(12);
    this.glad = fish.joy !== null;
    if (!still && Math.random() < dt * (thinking ? 5 : this.talk > 0 ? 2.6 : 0.45)) goldfish.bubbles(1);
    goldfish.tick(min(dt, 0.05));
  }

  /** Everybody else on the road. */
  private others({ ride, t, waiting, life, still }: Now, frame: ReturnType<Staged["frame"]>, dt: number) {
    for (const actor of frame.actors) {
      const extra = this.extras.get(actor.id);
      if (!extra) continue;
      extra.node.visible = actor.shown;
      if (!actor.shown) continue;
      extra.node.position.set(actor.x * M, actor.kind === "walker" || actor.kind === "hat" ? 0 : 0, actor.y * M);
      extra.node.rotation.y = -actor.heading * RAD;
      extra.brake.visible = actor.braking;
      extra.left.visible = actor.lit === "left";
      extra.right.visible = actor.lit === "right";
      const before = ride.travelled(actor.id, max(0, t - 0.1));
      const after = ride.travelled(actor.id, t + 0.1);
      const push = before === null || after === null ? 0 : (after - 2 * actor.s + before) / 0.01;
      const heavy = actor.kind === "bike" ? 0.16 : 0.055;
      if (actor.kind !== "walker" && actor.kind !== "hat") {
        extra.body.rotation.x = toward(extra.body.rotation.x, clamp((push / 700) * heavy, -0.16, 0.1), 10, dt);
        const bend = (ride.spotAt(actor.id, actor.s + 12)!.heading - ride.spotAt(actor.id, actor.s - 12)!.heading) / 24;
        if (actor.kind === "bike") extra.body.rotation.z = toward(extra.body.rotation.z, clamp(-actor.speed * bend * 0.075, -0.5, 0.5), 8, dt);
      } else {
        const stride = actor.speed > 3 ? 0.5 * sin(actor.s * 0.16) : 0;
        extra.legs.forEach((leg, i) => (leg.rotation.x = i ? stride : -stride));
        extra.body.position.y = 0.02 * abs(sin(actor.s * 0.16));
      }
      if (extra.beacons.length) {
        const first = Math.floor(life * 7) % 2 === 0;
        extra.beacons.forEach((beacon, i) => (beacon.visible = first === (i === 0)));
      }
    }
    const crowd = this.crowd!;
    // Long frames are walked through in short steps, so nobody jumps through anybody.
    const steps = Math.ceil(min(dt, 0.4) / 0.05);
    for (let i = 1; i <= steps && !still; i++) crowd.step(min(dt, 0.4) / steps, ride, waiting ? 0 : max(0, t - (dt * (steps - i)) / steps), waiting);
    this.swarm.begin();
    for (const rider of crowd.riders) {
      const idle = rider.speed < 4 ? 0.012 * sin(life * 2 + rider.id) : 0;
      this.swarm.put(rider.id, rider.x * M, rider.y * M, rider.heading, idle + rider.lean, clamp(rider.push / 5200, -0.14, 0.05));
      if (rider.scare === 0 && !waiting) this.onFright?.();
    }
    this.swarm.end();
  }

  /** Gives up sharpness before it gives up smoothness, and takes it back when there is time to spare. */
  pace(ms: number) {
    // The first moments belong to loading; a longer gap means the page was away.
    if (ms > 1500 || (this.paced += ms) < 2500) return;
    const least = this.lite ? 0.42 : 0.6;
    this.slow = ms > (this.lite ? 45 : 23) ? this.slow + min(4, ms / 23) : max(0, this.slow - 0.5);
    this.fast = ms < (this.lite ? 24 : 11) ? this.fast + 1 : 0;
    const before = this.ratio;
    if (this.slow > 30) {
      // Far too slow, or as coarse as it may get and still slow: a lighter world is the answer.
      if (!this.lite && (ms > 90 || this.ratio <= least)) {
        this.onSlow?.();
        this.onSlow = null;
        return;
      }
      this.ratio = max(least, this.ratio * 0.82);
      this.slow = 0;
    } else if (this.fast > 400) {
      this.ratio = min(this.sharpest, this.ratio * 1.12);
      this.fast = 0;
    }
    if (this.ratio !== before) this.resize(this.canvas.clientWidth, this.canvas.clientHeight);
  }

  get cost() {
    const { render } = this.renderer.info;
    return { calls: render.calls, triangles: render.triangles, ratio: this.ratio, lite: this.lite, riders: this.crowd?.riders.length ?? 0 };
  }

  dispose() {
    this.gone = true;
    for (const street of this.streets.values()) street.dispose();
    this.cabin.dispose();
    this.look.dispose();
    this.scene.traverse((child) => {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
