// The rig: plays a timeline from inside the car. It owns the renderer, the eye and everyone's moods;
// what happens and when comes from the script, by way of player.ts.
import * as THREE from "three";
import { Crowd, type Rider } from "@/lib/drive/crowd";
import { stage, waitingId, type Frame, type Staged } from "@/lib/drive/player";
import { SCRIPTS } from "@/lib/drive/scenes";
import { ENDINGS, SCENES, type ActorKind, type Anchors, type Cue, type HaltId, type Light, type Note, type RiderId, type SceneId, type Sky, type StampId } from "@/lib/drive/types";
import { airOf, Lamps, ownLights } from "./air";
import { buildYard, type Yard } from "./city/yard";
import { Riders, standAt } from "./halt";
import { Rain, WIPES } from "./rain";
import { BOWL, MIRROR, type Cabin, makeCabin } from "./cabin";
import { M, bakeLight, clear } from "./kit";
import { C, LIGHT, type Look, makeLook } from "./look";
import { Marks, allMarks } from "./marks";
import { type Street, raiseStreet } from "./street";
import { type Extra, Swarm, makeActor } from "./traffic";

const { PI, sin, exp, abs, min, max } = Math;
const RAD = PI / 180;
const clamp = (value: number, low: number, high: number) => min(high, max(low, value));
const ease = (u: number) => u * u * (3 - 2 * u);
/** Closes the gap to a target at a steady rate whatever the frame rate. */
const toward = (value: number, target: number, rate: number, dt: number) => target + (value - target) * exp(-rate * dt);
/** A phone or a tablet: fewer motorbikes, and no sharper than its screen needs. */
const coarse = () => window.matchMedia("(pointer: coarse)").matches;
/** 0 on a wide screen, 1 on a phone held upright. */
const upright = (aspect: number) => clamp((1.15 - aspect) / 0.6, 0, 1);
const all = (job: Generator<unknown>) => {
  while (!job.next().done);
};
const bump = (u: number) => (u <= 0 || u >= 1 ? 0 : sin(PI * u) ** 0.7);

/** The eye turns on a spring: seconds it takes to come round, and radians a second it never exceeds. */
const TURNS = { smooth: 0.28, most: 1.6 };
/** It looks at whoever hooted once a ride: how much of the way, radians at the most, and for how long. */
const LOOKS = { share: 0.6, most: 0.6, for: 1.2 };
/** A squeal jolts the head: how hard (it is felt as the square of this), and seconds until it is gone. */
const JOLT = { hard: 0.6, for: 0.45, roll: 0.7 * RAD, pitch: 0.5 * RAD };
/** Seconds the goldfish takes to turn its head back (player.ts). */
const TURNS_BACK = 0.3;
/** Seconds of the ride before the verdict at which you look ahead again, where the note gets its stamp. */
const BACK_BY = 0.8;
/** No sound comes from one ear alone. */
const EAR = 0.8;
/** Metres to the side within which a bike is heard going by, and how fast it must, in metres a second. */
const PASSES = { within: 3.6, least: 2, most: 30 };

/** Which way the goldfish turns to look at you, in the seat beside and behind it. */
const TO_YOU = 2.25;
const ARRIVES = { from: 640, seconds: 3.4 };
/** Before it has quite arrived the ride's own clock takes over, so it never stops and starts again. */
const ROLLS_ON = 0.9;
/**
 * While the goldfish asks, a tall screen turns a little to what the question is about, or it would stand
 * outside the picture: radians to the right. The people at the zebra have a turn of their own in draw().
 */
const ASKS_ABOUT: Partial<Record<SceneId, number>> = { amber: 0.05, red_right: 0.05, crossroads: 0.24, roundabout: -0.07 };
/** Milliseconds of every frame that may go into building the streets still to come. */
const CHORES = 4;
/** What a frame may cost, in milliseconds, before this machine is given the lighter world, or none. */
const TOO_SLOW = { full: 45, lite: 85 };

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
  /** How fast the clock of the ride runs just now; 1 is as it happened. */
  rate?: number;
  /** Seconds on the visitor's own clock since the last frame. */
  real?: number;
  /** A clock that never stops. */
  life: number;
  /** No motion of any kind. */
  still: boolean;
  /** The street is running back to the mark. */
  back?: boolean;
  /** Seconds waited at the mark: the box over the lights counts them down. */
  idle?: number;
  /** The taxi has pulled up for its passenger to get out: the ride's clock stands, the street's does not. */
  stands?: boolean;
}

/**
 * When you look aside with the goldfish: the first time it does, and only in a ride where nobody is going
 * to hoot. One turn of the head a ride; the rest is the road's own bends.
 */
function glanceOf({ script }: Staged) {
  if (script.cues.some(({ name, actor }) => actor && actor !== "fish" && (name === "horn" || name === "screech" || name === "startle"))) return null;
  const looks = script.tracks.find((track) => track.kind === "fish")?.look ?? [];
  const i = looks.findIndex(([, way]) => way === "left" || way === "right");
  if (i < 0) return null;
  return { from: looks[i][0], to: min((looks[i + 1]?.[0] ?? Infinity) + TURNS_BACK, script.verdictAt - BACK_BY), side: looks[i][1] === "left" ? (-1 as const) : (1 as const) };
}

export class World {
  /** 0 to 1: how white the screen is. The page draws it, over everything. */
  flash = 0;
  /** Set when a motorbike of the crowd had to brake hard for the goldfish. */
  onFright: (() => void) | null = null;
  /** A motorbike of the crowd goes by, near enough to be heard: on which side, -1 to 1, and how near, 0 to 1. */
  onPass: ((side: number, near: number) => void) | null = null;

  /** The taxi stands somewhere and somebody gets in: "sat" when the door shuts behind them, "off" when it may go. */
  onHalt: ((step: "sat" | "off") => void) | null = null;
  /** The passenger opens the door to get out. */
  onOut: (() => void) | null = null;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly look: Look;
  private readonly scene = new THREE.Scene();
  private readonly eye = new THREE.PerspectiveCamera(56, 1, 0.06, 900);
  private readonly rear = new THREE.PerspectiveCamera(38, 3.2, 0.3, 500);
  private readonly car = new THREE.Group();
  private readonly hull = new THREE.Group();
  private readonly cabin: Cabin;
  private readonly sun = new THREE.DirectionalLight(LIGHT.sun, LIGHT.sunPower);
  private readonly dome = new THREE.HemisphereLight(LIGHT.sky, LIGHT.ground, LIGHT.ambient);
  private readonly riders: Riders;
  private readonly lamps: Lamps;
  private readonly rain: Rain;
  private readonly headlights: THREE.Mesh;
  private yard: Yard | null = null;
  /** The taxi stands somewhere for somebody, for so many seconds now. */
  private halting: { id: HaltId; t: number; told: "sat" | "off" | null } | null = null;
  /** What `weather` was last asked for, and the air it made. */
  private weathers = "afternoon clear";
  private air = airOf("afternoon", false);
  private rains = false;
  private wetness = 0;
  private swept = 9;
  /** Units pulled in to the kerb. */
  private aside = 0;
  private pacing = 0;
  private reflects: boolean | null = null;
  private readonly seen = new THREE.Vector3();
  private dip = 9;
  private readonly marks = new Marks();
  private readonly swarm: Swarm;
  private readonly streets = new Map<SceneId, Street>();
  private readonly crowds = new Map<SceneId, Crowd>();
  /** Every car, bike and walker of every timeline, made once. */
  private readonly pool = new Map<string, Extra>();
  /** Streets and crowds still to come, done a little in every frame. */
  private chores: Generator<unknown>[] = [];
  private readonly loader = new THREE.Scene();
  private street: Street | null = null;
  private crowd: Crowd | null = null;
  /** Puts the crowd back as it stood when the ride began. */
  private restore: (() => void) | null = null;
  /** Where everybody of the crowd was during the ride, for running the street backwards. */
  private past: { t: number; riders: Map<number, Rider> }[] = [];
  /** How far up the road each rider was in the last frame, in metres from you. */
  private leads = new Map<number, number>();
  private count: number | null = null;
  private fromRest = false;
  private tall = 0;
  private place: SceneId | null = null;
  private ride: Staged | null = null;
  private extras = new Map<string, Extra>();

  private pitch = 0;
  private roll = 0;
  private yaw = 0;
  private swing = 0;
  private headX = 0;
  private headY = 0;
  private headZ = 0;
  private turn = TO_YOU;
  private tip = 0;
  private mouth = 0;
  private wheel = 0;
  private slope = { x: 0, z: 0, vx: 0, vz: 0 };
  private behind = 0;
  private arriving = ARRIVES.seconds;
  private lived = 0;
  private shake = 0;
  private stare: { id: string; at: number } | null = null;
  /** The eye has turned to somebody already in this ride. */
  private stared = false;
  /** The one time in this ride that you look where the goldfish looks. */
  private glance: { from: number; to: number; side: 1 | -1 } | null = null;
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
    this.sun.position.set(...LIGHT.sunFrom);
    this.scene.add(this.dome, this.sun);
    this.cabin = makeCabin(this.look, lite);
    this.hull.add(this.cabin.node, this.eye);
    this.car.add(this.hull, this.rear);
    this.rear.position.set(0, 1.75, 1.7);
    this.rear.rotation.y = PI;
    this.eye.layers.enable(1);
    // Whoever sits in the back is seen in the mirror and nowhere else.
    this.rear.layers.enable(2);
    this.riders = new Riders(this.look, this.scene, this.car);
    this.lamps = new Lamps(this.look, lite);
    this.lamps.node.visible = false;
    this.rain = new Rain(this.look, lite);
    this.hull.add(this.rain.inside);
    this.headlights = new THREE.Mesh(ownLights(), this.look.beam);
    this.headlights.renderOrder = 3;
    this.headlights.visible = false;
    this.car.add(this.headlights);
    this.scene.add(this.lamps.node, this.rain.out);
    this.eye.rotation.order = "YXZ";
    this.swarm = new Swarm(this.look, lite ? 26 : 96);
    this.scene.add(this.car, this.swarm.node, this.marks.node);
    this.ratio = this.sharpest;
    this.loader.overrideMaterial = new THREE.MeshBasicMaterial();
    for (const { tracks } of Object.values(SCRIPTS)) {
      for (const { id, kind, tint } of tracks) {
        const key = `${id} ${kind} ${tint}`;
        if (kind === "fish" || this.pool.has(key)) continue;
        const extra = makeActor(this.look, kind as Exclude<ActorKind, "fish">, tint);
        extra.node.visible = false;
        this.pool.set(key, extra);
        this.scene.add(extra.node);
      }
    }
  }

  /**
   * Makes everything the first picture needs, and draws it all once out of sight, so that nothing is
   * compiled or sent to the graphics card while somebody watches. Says how this machine copes: "good",
   * or "slow" when it needs less than it has been given.
   */
  async open(scene: SceneId): Promise<"good" | "slow"> {
    const rest = () => new Promise((done) => setTimeout(done));
    const idle = stage(SCRIPTS[waitingId(scene)]);
    for (const job of [this.raise(scene), this.gather(scene)]) {
      for (let until = performance.now() + 20; !job.next().done; ) {
        if (performance.now() < until) continue;
        await rest();
        if (this.gone) return "good";
        until = performance.now() + 20;
      }
    }
    this.show(scene, idle, true, true);
    const { renderer } = this;
    // A browser that has just started sometimes takes the card away for a moment, and gives it back.
    for (let waited = 0; renderer.getContext().isContextLost() && waited < 40 && !this.gone; waited++) await new Promise((done) => setTimeout(done, 50));
    for (const texture of allMarks()) renderer.initTexture(texture);
    // The mirror's picture is written differently from the page's, so it has programs of its own.
    renderer.setRenderTarget(this.cabin.mirror);
    await this.compiled(this.rear);
    if (this.gone) return "good";
    renderer.setRenderTarget(null);
    await this.compiled(this.eye);
    if (this.gone) return "good";
    const hidden: THREE.Object3D[] = [];
    const culled: THREE.Object3D[] = [];
    this.scene.traverse((each) => {
      if (!each.visible) hidden.push(each);
      if (each.frustumCulled) culled.push(each);
      each.visible = true;
      each.frustumCulled = false;
    });
    renderer.setRenderTarget(this.cabin.mirror);
    renderer.render(this.scene, this.rear);
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.eye);
    for (const each of hidden) each.visible = false;
    for (const each of culled) each.frustumCulled = true;
    await rest();

    /* how long a frame takes here, all the way to the pixels */
    const took: number[] = [];
    const point = new Uint8Array(4);
    const gl = renderer.getContext();
    for (let i = 0; i < 9 && !this.gone; i++) {
      const start = performance.now();
      this.draw({ ride: idle, t: 0, waiting: true, thinking: false, life: 0, still: false }, 0);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, point);
      if (i) took.push(performance.now() - start);
      await rest();
    }
    took.sort((a, b) => a - b);
    // The better frames count: whatever else is starting up on the machine is not the picture's doing.
    return took[2] > (this.lite ? TOO_SLOW.lite : TOO_SLOW.full) ? "slow" : "good";
  }

  /** Compiled, or given up waiting for: a card that was taken away never answers. */
  private compiled(camera: THREE.Camera) {
    return Promise.race([this.renderer.compileAsync(this.scene, camera), new Promise((done) => setTimeout(done, 2500))]);
  }

  /** The very first picture, as a jpeg: what the page shows until the world is up (still-*.jpg are made with it). */
  picture(width: number, height: number): string {
    this.place = null;
    this.lived = 0;
    this.resize(width, height);
    this.cabin.notes.set([]);
    const idle = stage(SCRIPTS["amber.stall"]);
    this.show("amber", idle, true, true);
    for (let i = 0; i < 90; i++) this.draw({ ride: idle, t: 0, waiting: true, thinking: false, life: 0, still: false, idle: 0 }, i < 89 ? 0.0001 : 0);
    return this.canvas.toDataURL("image/jpeg", 0.82);
  }

  /** Is there a picture on the canvas? Not while the browser has taken the graphics card away. */
  get sees() {
    return !this.renderer.getContext().isContextLost();
  }

  /** Builds the streets and fills the crowds nobody has asked for yet, a few milliseconds a frame. */
  ahead() {
    const scenes = Object.keys(SCENES) as SceneId[];
    const from = this.place ? scenes.indexOf(this.place) : 0;
    const route = [...scenes.slice(from + 1), ...scenes.slice(0, from)];
    // A phone keeps few streets in its memory: this one and the next.
    const soon = coarse() ? route.slice(0, 1) : route;
    if (coarse()) {
      for (const [scene, street] of this.streets) {
        if (scene === this.place || soon.includes(scene)) continue;
        street.dispose();
        clear(street.node);
        this.streets.delete(scene);
      }
    }
    this.chores = soon.flatMap((scene) => [...(this.streets.has(scene) ? [] : [this.raise(scene)]), ...(this.crowds.has(scene) ? [] : [this.gather(scene)])]);
  }

  /** The exam is near: its yard and the teacher are made ready while the taxi drives. */
  expect() {
    if (!this.yard) this.chores.push(this.build());
  }

  private *build() {
    if (this.yard) return;
    this.riders.prepare("teacher");
    yield;
    const yard = buildYard(this.look);
    yield;
    for (const each of yard.node.children) {
      this.send(each);
      yield;
    }
    this.yard = yard;
  }

  private work() {
    for (const until = performance.now() + CHORES; this.chores.length && performance.now() < until; ) if (this.chores[0].next().done) this.chores.shift();
  }

  private *raise(scene: SceneId) {
    const parts = raiseStreet(this.look, scene);
    for (;;) {
      const { value, done } = parts.next();
      if (done) return void this.streets.set(scene, value);
      if (value) this.send(value);
      yield;
    }
  }

  private *gather(scene: SceneId) {
    const crowd = new Crowd(SCENES[scene].map, this.lite ? 20 : coarse() ? 56 : 92);
    yield* crowd.settling(stage(SCRIPTS[waitingId(scene)]));
    this.crowds.set(scene, crowd);
  }

  /** Sends a mesh to the graphics card now, instead of in the frame that first shows it. */
  private send(mesh: THREE.Object3D) {
    if (!(mesh instanceof THREE.Mesh)) return;
    const copy = new THREE.Mesh(mesh.geometry);
    copy.frustumCulled = false;
    copy.scale.setScalar(0);
    this.loader.add(copy);
    this.renderer.setRenderTarget(this.cabin.mirror);
    this.renderer.autoClear = false;
    this.renderer.render(this.loader, this.rear);
    this.renderer.autoClear = true;
    this.renderer.setRenderTarget(null);
    this.loader.remove(copy);
  }

  private get sharpest() {
    return this.lite ? 0.6 : min(window.devicePixelRatio || 1, 2);
  }

  /** Puts up a junction. `arrive`: the car comes up the street to it instead of simply being there; `fromRest`: from standing. */
  show(scene: SceneId, waiting: Staged, arrive: boolean, fromRest = false) {
    if (this.halting?.id === "fare" && this.place === scene) {
      // From the kerb on up the street, in one go.
      this.halting = null;
      this.arriving = this.lived = 0;
      this.fromRest = true;
      return;
    }
    if (this.place === scene) return;
    this.halting = null;
    this.aside = 0;
    this.riders.gone();
    if (this.yard) this.scene.remove(this.yard.node);
    this.place = scene;
    // Not built yet after all: then all of it now.
    if (!this.streets.has(scene)) all(this.raise(scene));
    if (!this.crowds.has(scene)) all(this.gather(scene));
    const street = this.streets.get(scene)!;
    if (this.street !== street) {
      if (this.street) this.scene.remove(this.street.node);
      this.scene.add(street.node);
      this.street = street;
    }
    this.lamps.set(SCENES[scene].map === "roundabout");
    this.colour(street.node);
    this.crowd = this.crowds.get(scene)!;
    this.arriving = arrive ? 0 : ARRIVES.seconds;
    this.fromRest = fromRest;
    if (fromRest) [this.yaw, this.swing] = [-0.15 + 0.02 * upright(this.eye.aspect), 0];
    this.begin(waiting);
    if (!fromRest) this.ahead();
  }

  /** The taxi goes to stand somewhere for somebody: at the kerb before the yellow light, or in the school's yard. */
  halt(id: HaltId, waiting: Staged) {
    if (this.halting?.id === id) return;
    if (id === "fare") {
      this.place = null;
      this.show("amber", waiting, true, true);
      this.riders.seat(null);
    } else {
      this.riders.gone();
      if (!this.yard) all(this.build());
      if (this.street) this.scene.remove(this.street.node);
      this.street = null;
      this.place = null;
      this.scene.add(this.yard!.node);
      this.colour(this.yard!.node);
      for (const extra of this.extras.values()) extra.node.visible = false;
      this.swarm.begin();
      this.swarm.end();
      this.cabin.notes.fine(null);
      this.cabin.notes.letGo();
    }
    this.halting = { id, t: 0, told: null };
    this.pacing = 0;
    this.yaw = -0.05;
    this.swing = 0;
    this.lit();
  }

  /** Who sits in the back. */
  seat(who: RiderId | null) {
    if (this.halting?.id !== "exam" && this.halting?.id !== "fare") this.riders.seat(who);
  }

  /** They get out here, glad or shaken, as soon as the taxi stands. */
  alight(glad: boolean) {
    this.riders.alight(glad);
  }

  /** The time of day and the weather, from this picture on. The rain itself takes a moment to come. */
  weather(light: Light, sky: Sky) {
    const wants = `${light} ${sky}`;
    if (wants === this.weathers) return;
    this.weathers = wants;
    this.rains = sky === "rain";
    const air = airOf(light, this.rains);
    this.air = air;
    const { look, lite } = this;
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(air.haze);
    [fog.near, fog.far] = lite ? [min(20, air.from), 0.45 * air.to] : [air.from, air.to];
    (this.scene.background as THREE.Color).copy(air.low);
    this.dome.color.copy(air.above);
    this.dome.groundColor.copy(air.below);
    this.dome.intensity = air.ambient;
    this.sun.color.copy(air.beam);
    this.sun.intensity = air.power;
    if (lite) for (const material of [look.solid, look.both]) material.color.copy(air.baked);
    look.beam.opacity = air.lamps;
    if (this.street) this.colour(this.street.node);
    if (this.yard) this.colour(this.yard.node);
    this.reflects = null;
    this.lit();
  }

  /** Which lamps are on. */
  private lit() {
    const on = this.air.lamps > 0;
    this.lamps.node.visible = on && this.street !== null;
    this.headlights.visible = on;
    this.swarm.lamps(on);
    for (const { lights } of this.pool.values()) if (lights) lights.visible = on;
  }

  /** What shines by its own colour in daylight, the sky, the far towers and the painted boards, follows the hour. */
  private colour(node: THREE.Object3D) {
    const { air, look } = this;
    node.traverse((each) => {
      if (!(each instanceof THREE.Mesh) || each.userData.shines) return;
      const { material } = each;
      if (material instanceof THREE.ShaderMaterial && material.uniforms.middle) {
        for (const name of ["top", "middle", "low", "sun"] as const) material.uniforms[name].value.copy(air[name]);
        material.uniforms.halo.value = air.halo;
      } else if (material instanceof THREE.MeshBasicMaterial && !Object.values(look).includes(material as never) && (material.map || !material.fog)) {
        material.userData.day ??= material.color.clone();
        material.color.copy(material.userData.day).multiply(air.dim);
      }
    });
  }

  /** The picture stands as the visitor first sees it. */
  get arrived() {
    return this.arriving >= ARRIVES.seconds - ROLLS_ON;
  }

  /** A ride is about to play, or the waiting picture is back. `again`: from a street that has moved on, so the crowd is set out anew. */
  begin(ride: Staged, again = false) {
    if (this.ride === ride && !again) return;
    this.marks.clear();
    this.stare = null;
    this.stared = false;
    this.glance = glanceOf(ride);
    this.wet = this.glad = false;
    this.flash = 0;
    this.talk = ride.script.ending.endsWith("stall") ? 2.6 : 0;
    if (again) this.crowd?.settle(ride);
    else this.crowd?.fresh();
    this.count = null;
    this.past = [];
    this.restore = this.crowd?.keep() ?? null;
    this.cabin.notes.fine(null);
    this.cabin.notes.fresh();
    if (ride.script.ending.endsWith("stall")) this.cabin.notes.letGo();
    this.ride = ride;
    for (const extra of this.extras.values()) extra.node.visible = false;
    this.extras.clear();
    for (const { id, kind, tint } of ride.script.tracks) if (kind !== "fish") this.extras.set(id, this.pool.get(`${id} ${kind} ${tint}`)!);
  }

  /** The things a cue shows. Sounds are the caller's. */
  cue({ name, actor }: Cue) {
    if (name === "flash") {
      this.flash = 1;
      const from = this.street?.camera;
      if (from) this.marks.add("flash", 9, 0.45, () => from);
    }
    if (name === "whistle") this.street?.dressing.whistle();
    // The pavement hears it too.
    if (name === "horn" || name === "screech") this.street?.startle();
    const kind = this.ride?.script.tracks.find((track) => track.id === actor)?.kind;
    const over = (up: number) => () => {
      const extra = actor ? this.extras.get(actor) : undefined;
      return extra?.node.visible ? this.inView(new THREE.Vector3(extra.node.position.x, up, extra.node.position.z)) : null;
    };
    if (actor && actor !== "fish" && kind && name !== "question") {
      if (!this.stared && this.besides(actor)) {
        this.stare = { id: actor, at: 0 };
        this.stared = true;
      }
      if (name === "horn") this.marks.add(kind === "bike" ? "TIN TIN!" : kind === "ambulance" ? "TÒ TE!" : "BÍP BÍP!", 1.15, 0.9, over(kind === "ambulance" ? 3.5 : 2.3));
      if (name === "screech") {
        this.marks.add("KÉÉÉT!", 1.05, 0.8, over(2.4));
        this.shake = JOLT.hard;
      }
      if (name === "startle") this.marks.add("!", 1.0, 0.9, over(kind === "bike" ? 2.7 : 2.4));
    }
    if (name === "question") this.talk = 2.4; // its words are on the screen; a mark up here would hide the road
  }

  /** Somebody the eye can turn to: who comes from behind is a matter for the mirror. */
  private besides(id: string) {
    const bearing = this.bearing(id);
    return bearing !== null && abs(bearing) < 1.45;
  }

  /** Radians from the car's nose to somebody of the timeline, clockwise; null while they are not there. */
  private bearing(id: string) {
    const other = this.extras.get(id);
    if (!other?.node.visible) return null;
    const p = this.car.worldToLocal(other.node.position.clone());
    return Math.atan2(p.x, -p.z);
  }

  /** Where a sound comes from, -1 (left) to 1: somebody of the timeline, the camera on its pole, the policeman. 0 for whoever is not there. */
  side(who: string | undefined): number {
    const far = (at: THREE.Vector3) => at.distanceToSquared(this.car.position);
    const other = who ? this.extras.get(who)?.node : undefined;
    const officer = () => [...(this.street?.dressing.officers ?? [])].sort((a, b) => far(a) - far(b))[0];
    const spot = who === "camera" ? this.street?.camera : who === "officer" ? officer() : other?.visible ? other.position : null;
    if (!spot) return 0;
    const p = this.eye.worldToLocal(spot.clone());
    return (EAR * p.x) / max(0.5, Math.hypot(p.x, p.z));
  }

  /** Slides a spot just off the picture to its edge; one beside or behind you comes to the edge too. */
  private inView(spot: THREE.Vector3) {
    const p = this.eye.worldToLocal(spot.clone());
    if (p.z > -1) p.y = 99; // behind: up by the mirror
    p.z = min(p.z, -6); // never so near that it fills the glass
    const [h, w] = [Math.tan((this.eye.fov * RAD) / 2) * -p.z, Math.tan((this.eye.fov * RAD) / 2) * -p.z * this.eye.aspect];
    p.x = clamp(p.x, -max(0, w - 1.3), max(0, w - 1.3));
    p.y = clamp(p.y, -h, h * 0.62);
    return this.eye.localToWorld(p);
  }

  verdict(still = false) {
    this.talk = 1.5;
    const { kind, fine } = ENDINGS[this.ride!.script.ending];
    const { who } = this.riders;
    if (who === "teacher") return this.riders.react("write"); // and gives nothing away
    if (who && kind !== "stall") this.riders.react(kind === "unlawful" ? "gasp" : "glad");
    if (fine) this.cabin.notes.fine("fine", still);
    if (kind === "lawful") this.cabin.notes.pass();
    // The people on the pavement have seen it.
    if (still || kind === "stall") return;
    if (kind === "lawful") this.street?.cheer();
    else this.street?.stare();
  }

  notes(notes: readonly Note[]) {
    this.cabin.notes.set(notes);
  }

  /** The street starts to run back: the note that was driven goes, and what was in the air. */
  letGo() {
    this.cabin.notes.letGo();
    this.marks.clear();
  }

  /** The screen's word on whether a ticket is under the wiper. */
  ticket(kind: StampId | null) {
    this.cabin.notes.fine(kind);
  }

  /** What the picture is showing that a visitor could read; shop signs are scenery. */
  get words(): string[] {
    const { noise } = this.marks;
    return noise ? [...this.cabin.notes.words, noise] : this.cabin.notes.words;
  }

  /** Where things stand on the page, in CSS pixels from the picture's top left. */
  anchors(): Anchors {
    const [w, h] = [this.canvas.clientWidth, this.canvas.clientHeight];
    const p = new THREE.Vector3();
    const { notes, node } = this.cabin;
    const spot = (at: THREE.Vector3) => {
      node.localToWorld(p.copy(at)).project(this.eye);
      return { x: Math.round(((p.x + 1) / 2) * w), y: Math.round(((1 - p.y) / 2) * h) };
    };
    const side = spot(notes.clip.clone().setX(notes.clip.x - notes.wide / 2));
    const clip = spot(notes.clip);
    return { bowl: spot(BOWL), clip: { ...clip, w: 2 * (clip.x - side.x) }, wiper: spot(notes.ticketAt), mirror: spot(MIRROR) };
  }

  /** The seconds over the lights only ever go down, until the street is put back at its mark. */
  private box({ waiting, idle, back }: Now, lights: Frame["lights"]) {
    if (lights) {
      let { count } = lights;
      if (back) count = null;
      else if (idle !== undefined && count !== null && (waiting || this.ride!.script.ending.endsWith("stall"))) count = Math.max(count, 30 - Math.floor(idle));
      if (count !== null && this.count !== null) count = min(count, this.count);
      if (back) this.count = null;
      else if (count !== null) this.count = count;
      lights = { ...lights, count };
    }
    this.street!.lights(lights);
  }

  resize(width: number, height: number) {
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(width, height, false);
    this.eye.aspect = width / max(1, height);
    this.eye.updateProjectionMatrix();
  }

  /** Draws one frame, `dt` seconds after the last. */
  draw(now: Now, dt: number) {
    const { ride, t, waiting, thinking, life, still, back = false, rate = 1, real = dt } = now;
    const { street, crowd } = this;
    const { halting } = this;
    const yard = halting !== null && halting.id !== "fare";
    if (this.gone || (!yard && (!street || !crowd))) return;
    if (halting) halting.t += real;
    const stand = halting ? standAt(halting.id, halting.t) : null;
    const frame = ride.frame(t);
    const fishes = frame.actors.find((actor) => actor.kind === "fish")!;
    const s = fishes.s;

    /* the car */
    // Up the street: quickest at first, or gathering way if it starts from standing.
    const { arriving } = this;
    this.lived += dt;
    this.arriving = halting ? 0 : still ? ARRIVES.seconds : min(ARRIVES.seconds, arriving + dt * (this.fromRest ? ease(min(1, 0.08 + this.lived / 0.9)) : 1));
    const comesBy = this.behind;
    this.behind = yard ? 0 : ARRIVES.from * (1 - this.arriving / ARRIVES.seconds) ** 2.2 + (stand?.short ?? 0);
    this.aside = stand ? stand.aside : toward(this.aside, 0, 1.5, dt);
    const rolling = stand ? stand.speed / M : dt > 0 && arriving > 0 ? max(0, (comesBy - this.behind) / dt) : 0;
    const speed = fishes.speed * rate + rolling;
    const v = (at: number) => ((ride.travelled("fish", at + 0.06) ?? s) - (ride.travelled("fish", max(0, at - 0.06)) ?? s)) / (at < 0.06 ? 0.06 + at : 0.12);
    const brakes = stand && dt > 0 ? clamp((rolling - this.pacing) / dt / 330, -0.8, 0.4) : 0;
    this.pacing = rolling;
    const pull = still || back ? 0 : stand ? brakes : clamp(((v(t + 0.05) - v(max(0, t - 0.09))) / 0.14 / 330) * (waiting ? 0 : 1) - (rolling > 20 && arriving > 1 ? 0.35 : 0), -1.6, 1.3);
    const bendBy = (ride.spotAt("fish", s + 26)!.heading - ride.spotAt("fish", s - 10)!.heading) / 36;
    const side = still || back ? 0 : clamp((speed * speed * bendBy * RAD) / 330, -1.3, 1.3);

    if (yard) this.car.position.set(stand!.x, 0, stand!.z);
    else this.car.position.set((fishes.x + this.aside) * M, 0, (fishes.y + this.behind) * M);
    this.car.rotation.y = -(yard ? stand!.heading : fishes.heading) * RAD;
    this.car.updateMatrixWorld();
    const buzz = still ? 0 : (0.0016 + min(0.006, speed * 0.000016)) * (thinking ? 1.9 : 1);
    this.pitch = toward(this.pitch, pull * 0.03, 7, dt);
    this.roll = toward(this.roll, side * 0.035, 7, dt);
    this.hull.rotation.set(this.pitch, 0, this.roll);
    this.hull.position.y = buzz * (sin(life * 61) + 0.7 * sin(life * 37 + 1)) + 0.008 * sin(life * 2.1 + s * 0.021) * min(1, speed / 160);
    // Somebody sits down behind you, or gets up.
    this.dip += real;
    if (!still) this.hull.position.y -= 0.035 * exp(-4 * this.dip) * Math.abs(sin(this.dip * 7));

    /* the eye: a passenger thrown about a little, who looks where it matters */
    const wide = this.eye.aspect;
    const tall = upright(wide);
    this.headZ = toward(this.headZ, clamp(pull * 0.075, -0.11, 0.07), 6, dt);
    this.headX = toward(this.headX, -side * 0.06, 5, dt);
    this.headY = toward(this.headY, 0, 6, dt);
    this.shake = max(0, this.shake - (real * JOLT.hard) / JOLT.for);
    const jolt = still ? 0 : this.shake ** 2;
    this.eye.position.set(0.3 - 0.24 * tall + this.headX, 1.4 + 0.03 * tall + this.headY - abs(this.headZ) * 0.18, 0.9 + 0.42 * tall + this.headZ);
    let gaze = -0.15 + 0.02 * tall;
    // The people about to cross stand to the right, outside a tall screen's view.
    if (this.place === "crossing" && fishes.s < 640) gaze += 0.08 + 0.13 * tall;
    if (!halting && ride.script.ending.endsWith("stall")) gaze += (ASKS_ABOUT[this.place!] ?? 0) * tall;
    // Into a bend a little ahead of the car. A roundabout bends three ways in three seconds: there the car's own turning is enough.
    if (!waiting && this.place !== "roundabout") gaze += clamp((ride.spotAt("fish", s + 60)!.heading - fishes.heading) * RAD * 0.55, -0.4 * (1 - tall), 0.5);
    // where the goldfish looks before it goes, you look too
    const { glance } = this;
    if (!waiting && glance && t > glance.from && t < glance.to && !this.stare) gaze += clamp(glance.side * frame.fish.turn * RAD, 0, 1.4) * glance.side * (0.34 - 0.12 * tall);
    // On a tall screen, a small turn already takes the goldfish out of the picture.
    gaze = clamp(gaze, -0.8, 0.5 - 0.22 * tall);
    if (this.stare) {
      this.stare.at += real;
      const bearing = this.bearing(this.stare.id);
      if (this.stare.at > LOOKS.for || bearing === null || abs(bearing) > 1.45) this.stare = null;
      else gaze += clamp((clamp(bearing, -0.75, 0.85 - 0.3 * tall) - gaze) * LOOKS.share, -LOOKS.most, LOOKS.most) * bump(this.stare.at / LOOKS.for);
    }
    // Whoever is coming to the car, all the way to the door.
    const { outside } = this.riders;
    if (outside) gaze = clamp(Math.atan2(outside.x - this.eye.position.x, this.eye.position.z - outside.z), -0.4, 1.15);
    if (still) this.yaw = gaze;
    else this.swivel(gaze, real);
    // The jolt turns the head and does not move it: two waves out of step, over in half a second.
    this.eye.rotation.set(-0.075 - 0.01 * tall + this.pitch * 0.4 + jolt * JOLT.pitch * sin(life * 31), -this.yaw, -this.roll * 0.5 + jolt * JOLT.roll * sin(life * 23));
    if (tall !== this.tall) this.cabin.notes.stand((this.tall = tall));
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
    if (!yard) {
      this.others(now, frame, now.stands ? real : dt);
      this.box(now, frame.lights);
      street!.dressing.act(now);
    }
    if (halting && (halting.id === "exam" || halting.id === "fare") && halting.told !== "off") {
      const step = this.riders.wait(halting.id, halting.t, life, real);
      if (step === "sat") this.dip = 0;
      if (step) this.onHalt?.((halting.told = step));
    }
    if (this.riders.tick(life, real, now.stands ?? false) === "out") {
      this.dip = 0;
      this.onOut?.();
    }
    this.shower(real, still);
    // Papers land and words pop at their own pace, however slowly the street goes by.
    this.cabin.tick(real);
    this.marks.tick(real);
    this.flash = max(0, this.flash - real * (this.flash > 0.6 ? 3 : 2.2));

    /* the mirror, on every other frame */
    // The lighter world has one only where someone is coming up from behind.
    if (this.lite ? (this.place === "ambulance" || this.riders.who !== null) && this.frames++ % 4 === 0 : this.frames++ % 2 === 0) {
      this.renderer.setRenderTarget(this.cabin.mirror);
      this.renderer.render(this.scene, this.rear);
      this.renderer.setRenderTarget(null);
    }
    this.renderer.render(this.scene, this.eye);
    if (!still && dt > 0) this.work();
  }

  /** The rain comes and goes by itself, and the wipers with it. */
  private shower(dt: number, still: boolean) {
    this.wetness = still ? Number(this.rains) : toward(this.wetness, Number(this.rains), this.rains ? 0.9 : 1.6, dt);
    this.swept += dt;
    if (this.rains && this.swept > WIPES.every && !still) this.wipe();
    this.rain.set(this.wetness);
    if (this.wetness > 0.01) this.rain.tick(dt, this.swept, this.eye.getWorldPosition(this.seen), this.car, this.air.low);
    const reflects = !this.lite || this.place === "ambulance" || this.riders.who !== null;
    if (reflects !== this.reflects) this.cabin.reflect((this.reflects = reflects), this.air.middle);
  }

  /** Turns the eye towards `to` on a spring that neither overshoots nor leaves with a snap. */
  private swivel(to: number, dt: number) {
    const pull = 2 / TURNS.smooth;
    const far = clamp(this.yaw - to, -TURNS.most * TURNS.smooth, TURNS.most * TURNS.smooth);
    const from = this.yaw - far;
    const drop = exp(-pull * dt);
    const push = (this.swing + pull * far) * dt;
    this.swing = (this.swing - pull * push) * drop;
    this.yaw = from + (far + push) * drop;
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
  private others({ ride, t, waiting, life, still, back }: Now, frame: ReturnType<Staged["frame"]>, dt: number) {
    // While the car comes up the street, whoever stands behind it in its lane comes along behind it.
    const car = frame.actors.find((actor) => actor.kind === "fish")!;
    const follows = (one: { x: number; y: number }) => (this.behind > 0 && one.y > car.y + 40 && abs(one.x - car.x) < 48 ? this.behind : 0);
    for (const actor of frame.actors) {
      const extra = this.extras.get(actor.id);
      if (!extra) continue;
      extra.node.visible = actor.shown;
      if (!actor.shown) continue;
      extra.node.position.set(actor.x * M, 0, (actor.y + follows(actor)) * M);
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
    if (back) return this.unwind(t);
    // Long frames are walked through in short steps, so nobody jumps through anybody.
    const steps = Math.ceil(min(dt, 0.4) / 0.05);
    for (let i = 1; i <= steps && !still; i++) crowd.step(min(dt, 0.4) / steps, ride, max(0, t - (dt * (steps - i)) / steps), waiting);
    this.swarm.begin();
    const { leads } = this;
    this.leads = new Map();
    const [ux, uz] = [sin(car.heading * RAD), -Math.cos(car.heading * RAD)];
    for (const rider of crowd.riders) {
      const [dx, dz] = [(rider.x - car.x) * M, (rider.y + follows(rider) - car.y - this.behind) * M];
      const [lead, side] = [dx * ux + dz * uz, dz * ux - dx * uz];
      const was = leads.get(rider.id);
      this.leads.set(rider.id, lead);
      if (was !== undefined && was * lead < 0 && abs(side) < PASSES.within && abs(lead - was) > PASSES.least * dt && abs(lead - was) < 0.2 + PASSES.most * dt) this.onPass?.(side < 0 ? -EAR : EAR, 1 - abs(side) / PASSES.within);
      const idle = rider.speed < 4 ? 0.012 * sin(life * 2 + rider.id) : 0;
      this.swarm.put(rider.id, rider.x * M, (rider.y + follows(rider)) * M, rider.heading, idle + rider.lean, clamp(rider.push / 5200, -0.14, 0.05));
      if (rider.scare === 0 && !waiting) this.onFright?.();
    }
    this.swarm.end();
    if (!waiting && !still && t - (this.past.at(-1)?.t ?? -1) > 0.066) this.past.push({ t, riders: new Map(crowd.riders.map((rider) => [rider.id, { ...rider }])) });
  }

  /** The crowd, going back the way it came. */
  private unwind(t: number) {
    while (this.past.length > 1 && this.past[this.past.length - 2].t >= t) this.past.pop();
    const after = this.past.at(-1);
    const before = this.past.at(-2) ?? after;
    this.swarm.begin();
    if (before && after) {
      const u = after.t > before.t ? clamp((t - before.t) / (after.t - before.t), 0, 1) : 0;
      for (const [id, a] of before.riders) {
        const b = after.riders.get(id) ?? a;
        this.swarm.put(id, (a.x + (b.x - a.x) * u) * M, (a.y + (b.y - a.y) * u) * M, a.heading, a.lean, 0);
      }
    }
    this.swarm.end();
  }

  /** The street has run back to the question. */
  rewound(held: Staged) {
    const { restore } = this;
    this.begin(held, false);
    restore?.();
    this.restore = restore;
  }

  /** From here on the ride is what a rewind goes back to. */
  mark() {
    this.restore = this.crowd?.keep() ?? null;
  }

  /** One sweep of the wipers. */
  wipe() {
    this.swept = 0;
    this.cabin.wipe();
  }

  /** Gives up sharpness before it gives up smoothness, and takes it back when there is time to spare. What is drawn never changes. */
  pace(ms: number) {
    // The first moments belong to loading; a longer gap means the page was away.
    // Nor does building the streets still to come count against the machine.
    if (ms > 1500 || this.chores.length || (this.paced += ms) < 1500) return;
    const least = this.lite ? 0.42 : 0.6;
    // Milliseconds of trouble: seconds of it, not a hiccup, change what is drawn.
    this.slow = ms > (this.lite ? 45 : 30) ? this.slow + ms : max(0, this.slow - 2 * ms);
    this.fast = ms < (this.lite ? 24 : 19) ? this.fast + ms : 0;
    const before = this.ratio;
    if (this.slow > 700 && this.ratio > least) {
      this.ratio = max(least, this.ratio * 0.8);
      this.slow = 0;
    } else if (this.fast > 7000 && this.ratio < this.sharpest) {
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
    for (const street of this.streets.values()) {
      street.dispose();
      clear(street.node);
    }
    this.yard?.dispose();
    this.riders.dispose();
    this.lamps.dispose();
    this.rain.dispose();
    this.cabin.dispose();
    this.look.dispose();
    this.scene.traverse((child) => {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
