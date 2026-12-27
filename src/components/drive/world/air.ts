// The time of day and the weather: what the light, the sky and the haze are, and the lamps that go on
// when it gets dark. Feeling only; no rule of the road depends on any of it.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Light } from "@/lib/drive/types";
import { Kit, M } from "./kit";
import { C, LIGHT, type Look } from "./look";

const { PI } = Math;

/** One moment of the sky. */
export interface Air {
  top: THREE.Color;
  middle: THREE.Color;
  low: THREE.Color;
  sun: THREE.Color;
  haze: THREE.Color;
  above: THREE.Color;
  below: THREE.Color;
  beam: THREE.Color;
  /** What shines by itself in daylight only: far towers, clouds, shop boards. */
  dim: THREE.Color;
  /** The same for the lighter world, whose light is in its colours. */
  baked: THREE.Color;
  ambient: number;
  power: number;
  /** The glow round the sun. */
  halo: number;
  from: number;
  to: number;
  /** Street lamps and headlights, 0 to 1. */
  lamps: number;
}

const air = (colours: Record<"top" | "middle" | "low" | "sun" | "haze" | "above" | "below" | "beam" | "dim" | "baked", string>, numbers: Pick<Air, "ambient" | "power" | "halo" | "from" | "to" | "lamps">): Air => ({
  ...(Object.fromEntries(Object.entries(colours).map(([name, colour]) => [name, new THREE.Color(colour)])) as Record<keyof typeof colours, THREE.Color>),
  ...numbers,
});

const DAY = air(
  { top: C.skyTop, middle: C.skyMiddle, low: C.skyLow, sun: C.sun, haze: C.haze, above: LIGHT.sky, below: LIGHT.ground, beam: LIGHT.sun, dim: "#ffffff", baked: "#ffffff" },
  { ambient: LIGHT.ambient, power: LIGHT.sunPower, halo: 0.55, from: LIGHT.hazeFrom, to: LIGHT.hazeTo, lamps: 0 },
);
const AIRS: Record<Light, Air> = {
  afternoon: DAY,
  dawn: DAY, // no day begins in the yard yet
  dusk: air(
    { top: "#38407e", middle: "#c8707f", low: "#ffa65e", sun: "#ffe0a0", haze: "#d88d74", above: "#ffdcc8", below: "#6b5a7c", beam: "#ffb482", dim: "#c98f8c", baked: "#dba596" },
    { ambient: 1.2, power: 1.7, halo: 0.6, from: 24, to: 115, lamps: 0.75 },
  ),
  night: air(
    { top: "#0c1638", middle: "#1b2b5e", low: "#4a4778", sun: "#dfe6ff", haze: "#2c3158", above: "#94a6ea", below: "#41365c", beam: "#a9baff", dim: "#5a5f8c", baked: "#7078a8" },
    { ambient: 1.35, power: 0.8, halo: 0.14, from: 18, to: 105, lamps: 1 },
  ),
};

const COLOURS = ["top", "middle", "low", "sun", "haze", "above", "below", "beam", "dim", "baked"] as const;

const copyOf = (one: Air): Air => ({ ...one, ...(Object.fromEntries(COLOURS.map((name) => [name, one[name].clone()])) as Pick<Air, (typeof COLOURS)[number]>) });

/** A time of day; under rain the sky closes, the sun goes and the far end of the street with it. */
export function airOf(light: Light, rain: boolean): Air {
  const one = copyOf(AIRS[light]);
  if (!rain) return one;
  const cloud = new THREE.Color("#8d9ba6").multiply(one.dim);
  for (const name of ["top", "middle", "low", "sun"] as const) one[name].lerp(cloud, 0.72);
  one.haze.lerp(cloud, 0.66);
  one.above.lerp(new THREE.Color("#c9d6e4"), 0.4);
  one.power *= 0.45;
  one.halo = 0;
  one.from *= 0.55;
  one.to *= 0.72;
  one.lamps = Math.max(one.lamps, 0.55); // everybody drives with their lights on
  return one;
}

/* ------------------------------------------------------------------ lamps */

/** A soft light, flat, w × h: it faces +z, or lies on the ground. `strength` goes into its colour, because it is added to what is behind it. */
function pane(w: number, h: number, color: string, strength: number, x: number, y: number, z: number, how: "back" | "front" | "ground") {
  const piece = new THREE.PlaneGeometry(w, h);
  if (how === "front") piece.rotateY(PI);
  if (how === "ground") piece.rotateX(-PI / 2);
  piece.translate(x, y, z);
  const c = new THREE.Color(color).multiplyScalar(strength);
  const count = piece.attributes.position.count;
  piece.setAttribute("color", new THREE.BufferAttribute(new Float32Array(Array.from({ length: count }, () => [c.r, c.g, c.b]).flat()), 3));
  return piece;
}
const fuse = (pieces: THREE.BufferGeometry[]) => {
  const whole = mergeGeometries(pieces, false);
  for (const piece of pieces) piece.dispose();
  return whole;
};

/** Head and tail lights of one vehicle, in its own axes: nose towards -z. */
export const bikeLights = () => fuse([pane(0.9, 0.9, C.brake, 0.9, 0, 0.62, 0.96, "back"), pane(1.0, 1.0, C.beam, 0.8, 0, 0.9, -0.66, "front"), pane(1.8, 5, C.beam, 0.2, 0, 0.05, -3.1, "ground")]);
export const carLights = () =>
  fuse([
    ...[-0.7, 0.7].flatMap((x) => [pane(1.2, 1.2, C.brake, 0.9, x, 0.8, 2.2, "back"), pane(1.6, 1.6, C.beam, 0.9, x, 0.72, -2.2, "front")]),
    pane(4, 9, C.beam, 0.3, 0, 0.05, -6.4, "ground"),
  ]);
/** What the taxi throws on the road ahead of it. */
export const ownLights = () => fuse([pane(4.6, 13, C.beam, 0.5, 0, 0.055, -9.5, "ground")]);

/** Lamp posts along both roads, lit at dusk. One set serves every place: only the posts too near a roundabout step back. */
export class Lamps {
  readonly node = new THREE.Group();
  private readonly posts: THREE.InstancedMesh;
  private readonly bulbs: THREE.InstancedMesh;
  private readonly glows: THREE.InstancedMesh;

  constructor(look: Look, private readonly lite: boolean) {
    const [bones, bulb] = [new Kit(), new Kit()];
    // The post stands at the origin; its arm reaches out along -x, over the road.
    bones.rod(0.055, 0.09, 5.9, C.casing, 0, 2.95, 0, {}, 7).rod(0.04, 0.05, 1.7, C.casing, -0.8, 5.95, 0, { rz: PI / 2 - 0.12 }, 6).box(0.8, 0.1, 0.3, C.casing, -1.75, 6.08, 0);
    bulb.box(0.66, 0.06, 0.24, C.lampLit, -1.75, 6.01, 0);
    const light = fuse([pane(3.4, 3.4, "#ffc46a", 0.62, -1.75, 5.95, 0.05, "back"), pane(3.4, 3.4, "#ffc46a", 0.62, -1.75, 5.95, -0.05, "front"), pane(8, 9, "#ffb861", 0.3, -2.4, 0.045 - 0.16, 0, "ground")]);
    const most = 48;
    this.posts = new THREE.InstancedMesh(bones.build(), look.solid, most);
    this.bulbs = new THREE.InstancedMesh(bulb.build(true), look.glow, most);
    this.glows = new THREE.InstancedMesh(light, look.beam, most);
    this.glows.renderOrder = 3;
    for (const mesh of this.meshes) {
      mesh.frustumCulled = false;
      this.node.add(mesh);
    }
    this.set(false);
  }

  private get meshes() {
    return [this.posts, this.bulbs, this.glows];
  }

  /** Spaced so that none stands between a passenger at the kerb and the taxi. */
  set(round: boolean) {
    const STEP = 310;
    const at = new THREE.Matrix4();
    let n = 0;
    const put = (x: number, y: number, ry: number) => {
      at.makeRotationY(ry).setPosition(x * M, 0.16, y * M);
      for (const mesh of this.meshes) mesh.setMatrixAt(n, at);
      n++;
    };
    for (let s = round ? 330 : 236; s < (this.lite ? 900 : 2000); s += STEP) {
      for (const way of [-1, 1]) {
        for (const side of [-1, 1]) {
          put(side * 80, way * (s + (side > 0 ? 0 : 155)), side > 0 ? 0 : PI);
          if (s < 900) put(way * (s + (side > 0 ? 0 : 155)), side * 80, side > 0 ? -PI / 2 : PI / 2);
        }
      }
    }
    for (const mesh of this.meshes) {
      mesh.count = Math.min(n, 48);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    for (const mesh of this.meshes) mesh.dispose();
  }
}
