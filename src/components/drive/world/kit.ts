// A box of bricks: simple shapes with a colour each, fused into one geometry so a whole house,
// street or motorbike costs one draw.
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { WORLD } from "@/lib/drive/types";

/** Metres in one unit of the timelines: a car is 96 units, 4.3 metres. */
export const M = 4.32 / WORLD.car.l;

export interface Turn {
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
}

const colour = new THREE.Color();
const euler = new THREE.Euler();
const quaternion = new THREE.Quaternion();

/** The light of look.ts worked out once per corner, for the lite world: the three steps, and a cooler shade. */
const SUN = new THREE.Vector3(-0.62, 0.62, -0.28).normalize();
const normal = new THREE.Vector3();
let baked = false;
/** From now on, kits built with `look.solid` or `look.both` in mind carry their light in their colours. */
export const bakeLight = (on: boolean) => void (baked = on);

export class Kit {
  private readonly pieces: THREE.BufferGeometry[] = [];
  private at = new THREE.Matrix4();

  /** Everything added inside `build` is placed relative to this spot. */
  inside(x: number, y: number, z: number, ry: number, build: () => void) {
    const before = this.at.clone();
    this.at.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
    build();
    this.at = before;
  }

  add(geometry: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, turn: Turn = {}) {
    const piece = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(piece.attributes)) if (name !== "position" && name !== "normal") piece.deleteAttribute(name);
    piece.morphAttributes = {};
    if (!piece.attributes.normal) piece.computeVertexNormals();
    quaternion.setFromEuler(euler.set(turn.rx ?? 0, turn.ry ?? 0, turn.rz ?? 0));
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      quaternion,
      new THREE.Vector3(turn.sx ?? 1, turn.sy ?? 1, turn.sz ?? 1),
    );
    piece.applyMatrix4(local.premultiply(this.at));
    const count = piece.attributes.position.count;
    const colours = new Float32Array(count * 3);
    colour.set(color);
    for (let i = 0; i < count; i++) colours.set([colour.r, colour.g, colour.b], i * 3);
    piece.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    this.pieces.push(piece);
    return this;
  }

  box(w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, turn?: Turn) {
    return this.add(BOX, color, x, y, z, { ...turn, sx: w, sy: h, sz: d });
  }

  /** Standing on end unless turned. */
  rod(top: number, bottom: number, h: number, color: string, x = 0, y = 0, z = 0, turn?: Turn, sides = 8) {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, sides), color, x, y, z, turn);
  }

  ball(r: number, color: string, x = 0, y = 0, z = 0, turn: Turn = {}, detail = 10) {
    if (baked && detail < 14) detail = Math.max(5, Math.round(detail * 0.65));
    return this.add(new THREE.SphereGeometry(r, detail, Math.max(baked ? 4 : 5, Math.round(detail * 0.7))), color, x, y, z, turn);
  }

  /** A thin straight line between two points. */
  line(from: THREE.Vector3, to: THREE.Vector3, r: number, color: string, sides = 4) {
    const way = to.clone().sub(from);
    const piece = new THREE.CylinderGeometry(r, r, way.length(), sides, 1, true);
    piece.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way.clone().normalize()));
    const middle = from.clone().add(to).multiplyScalar(0.5);
    return this.add(piece, color, middle.x, middle.y, middle.z);
  }

  /** A side view given as [z, y] points, made w wide across x, with softened edges. */
  profile(points: readonly (readonly [number, number])[], w: number, color: string, x = 0, bevel = 0.04) {
    const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
    const piece = new THREE.ExtrudeGeometry(shape, {
      depth: w - 2 * bevel,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
      curveSegments: 6,
    });
    piece.translate(0, 0, -(w - 2 * bevel) / 2);
    // The profile was drawn in x,y: turn it so its x runs along z.
    piece.rotateY(-Math.PI / 2);
    return this.add(piece, color, x);
  }

  /** `lit`: it shines by itself, so it takes no light. */
  build(lit = false): THREE.BufferGeometry {
    const whole = this.pieces.length ? mergeGeometries(this.pieces, false) : new THREE.BufferGeometry();
    if (baked && !lit && whole.attributes.color) {
      const { normal: n, color } = whole.attributes;
      for (let i = 0; i < color.count; i++) {
        const sun = normal.fromBufferAttribute(n, i).normalize().dot(SUN);
        const k = 0.56 + 0.08 * normal.y + (sun > 0.55 ? 0.38 : sun > 0 ? 0.24 : 0.06);
        color.setXYZ(i, color.getX(i) * k, color.getY(i) * k * 0.985, color.getZ(i) * k * 0.96);
      }
      whole.deleteAttribute("normal");
      const shared = mergeVertices(whole);
      shared.computeBoundingSphere();
      for (const piece of this.pieces) piece.dispose();
      this.pieces.length = 0;
      return shared;
    }
    for (const piece of this.pieces) piece.dispose();
    this.pieces.length = 0;
    whole.computeBoundingSphere();
    return whole;
  }
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);

/** The same numbers every time: the street looks the same on every visit. */
export function dice(seed: number) {
  let state = seed >>> 0;
  const roll = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    roll,
    between: (a: number, b: number) => a + (b - a) * roll(),
    pick: <T>(list: readonly T[]): T => list[Math.floor(roll() * list.length)],
    chance: (p: number) => roll() < p,
  };
}

/** Cuts a whole street into squares, so that what is behind you is not drawn. */
export function squares(whole: THREE.BufferGeometry, side: number): THREE.BufferGeometry[] {
  const flat = whole.index ? whole.toNonIndexed() : whole;
  const names = Object.keys(flat.attributes);
  const p = flat.attributes.position;
  const lists = new Map<string, number[]>();
  for (let i = 0; i < p.count; i += 3) {
    const x = p.getX(i) + p.getX(i + 1) + p.getX(i + 2);
    const z = p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2);
    const key = `${Math.floor(x / 3 / side)} ${Math.floor(z / 3 / side)}`;
    const list = lists.get(key);
    if (list) list.push(i);
    else lists.set(key, [i]);
  }
  const cut = [...lists.values()].map((list) => {
      const part = new THREE.BufferGeometry();
      for (const name of names) {
        const from = flat.attributes[name].array as Float32Array;
        const to = new Float32Array(list.length * 9);
        list.forEach((i, k) => to.set(from.subarray(i * 3, i * 3 + 9), k * 9));
        part.setAttribute(name, new THREE.BufferAttribute(to, 3));
      }
      const made = baked ? mergeVertices(part) : part;
      made.computeBoundingSphere();
      return made;
    });
  whole.dispose();
  return cut;
}

/** Frees everything below a node that is not a shared material. */
export function clear(node: THREE.Object3D) {
  node.traverse((child) => {
    if (child instanceof THREE.Mesh) child.geometry.dispose();
    if (child instanceof THREE.InstancedMesh) child.dispose();
  });
  node.removeFromParent();
}
