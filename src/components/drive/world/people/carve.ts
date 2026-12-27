// The carver's tools. A water puppet is turned and cut from one block of fig wood, then lacquered:
// round where the lathe went, with a clean edge wherever the chisel stopped. So heads are balls,
// bodies are posts and bells that are round all the way about, and a hem or a hat's rim is a hard line.
// The world's three steps of light then fall on them as they do on a lacquered toy.
import * as THREE from "three";
import type { Kit, Turn } from "../kit";

const { PI, sin, cos } = Math;
const UP = new THREE.Vector3(0, 1, 0);

export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Everything cut while `build` runs is this many times life size: a child is a small grown-up puppet. */
let size = 1;
export function sized(times: number, build: () => void) {
  const before = size;
  size *= times;
  build();
  size = before;
}

/** Everything cut inside `build` stands relative to this spot. */
export function inside(kit: Kit, x: number, y: number, z: number, ry: number, build: () => void) {
  kit.inside(x * size, y * size, z * size, ry, build);
}

/** Chisel marks: no rounding between one face and the next. */
export function chiselled(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.computeVertexNormals();
  return flat;
}

/** Any shape, in wood. */
export function wood(kit: Kit, shape: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, turn: Turn = {}) {
  kit.add(shape.scale(size, size, size), color, x * size, y * size, z * size, turn);
}

export function box(kit: Kit, w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, turn?: Turn) {
  kit.box(w * size, h * size, d * size, color, x * size, y * size, z * size, turn);
}

export interface Plane {
  sides?: number;
  /** Front to back, as a share of side to side. */
  flat?: number;
  wide?: number;
  /** Radians its top goes back (positive) or forward. */
  lean?: number;
  /** No lids: for a piece whose ends are inside something else. */
  open?: boolean;
}

/** A post from the lathe, round, with a sharp rim at each end. Its middle stands at (x, y, z). */
export function post(kit: Kit, color: string, top: number, bottom: number, tall: number, x: number, y: number, z: number, { sides = 10, flat = 1, wide = 1, lean = 0, open = false }: Plane = {}) {
  wood(kit, new THREE.CylinderGeometry(top, bottom, tall, sides, 1, open), color, x, y, z, { rx: lean, sx: wide, sz: flat });
}

/** A straight limb from one point to another, `r0` thick where it starts. Its ends are open: a hand or a shoe closes them. */
export function stick(kit: Kit, color: string, from: THREE.Vector3, to: THREE.Vector3, r0: number, r1 = r0, sides = 6) {
  const way = to.clone().sub(from);
  const limb = new THREE.CylinderGeometry(r1, r0, way.length(), sides, 1, true);
  limb.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way.normalize()));
  const middle = from.clone().add(to).multiplyScalar(0.5);
  wood(kit, limb, color, middle.x, middle.y, middle.z);
}

export interface Squash {
  sx?: number;
  sy?: number;
  sz?: number;
}

/** A ball: `fine` 3 for a head, 2 for a head seen from afar, 1 for a bun or a balloon, 0 for a hand or a fruit. */
export function ball(kit: Kit, color: string, r: number, x: number, y: number, z: number, squash: Squash = {}, fine = 0) {
  const [around, down] = fine === 3 ? [14, 9] : fine === 2 ? [12, 7] : fine === 1 ? [9, 6] : fine === 0 ? [6, 4] : [5, 3];
  wood(kit, new THREE.SphereGeometry(r, around, down), color, x, y, z, squash);
}

export interface Bowl extends Squash {
  /** How far down from its top it reaches, as a share of a half turn: 0.5 is a half ball. */
  reach?: number;
  /** Radians its top is tipped to the back, which lifts its front edge and lowers its back. */
  tilt?: number;
  around?: number;
  rings?: number;
  /** Radians left open at the front, for a face. */
  open?: number;
}

/** The top of a ball: hair, a helmet, a hood. */
export function dome(kit: Kit, color: string, r: number, x: number, y: number, z: number, { reach = 0.5, tilt = 0, around = 14, rings = 5, open = 0, ...squash }: Bowl = {}) {
  // In three's sphere the front of somebody who faces -z is at 3/2 PI.
  wood(kit, new THREE.SphereGeometry(r, around, rings, 1.5 * PI + open / 2, 2 * PI - open, 0, PI * reach), color, x, y, z, { rx: tilt, ...squash });
}

/** A strip round the front of a ball, between two heights (shares of a half turn from its top): a cloth over nose and mouth. */
export function band(kit: Kit, color: string, r: number, x: number, y: number, z: number, half: number, from: number, to: number) {
  wood(kit, new THREE.SphereGeometry(r, 7, 2, 1.5 * PI - half, 2 * half, PI * from, PI * (to - from)), color, x, y, z);
}

export type Dab = "spot" | "smile" | "arch" | "stroke";

/**
 * A dab of paint on a round head, flat against it, for somebody who faces -z. `yaw` to their right,
 * `pitch` upwards, in radians from the tip of the nose; `w` and `h` are half its width and height.
 * A smile is the lower half of a ring, an arch the upper half (eyes shut in a laugh), a stroke a
 * brush line, `slant` radians off level.
 */
export function dab(kit: Kit, color: string, centre: THREE.Vector3, r: number, yaw: number, pitch: number, w: number, h = w, shape: Dab = "spot", slant = 0) {
  const out = v(sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch));
  const across = new THREE.Vector3().crossVectors(UP, out).normalize();
  const up = new THREE.Vector3().crossVectors(out, across);
  const paint =
    shape === "spot" ? new THREE.CircleGeometry(1, 8) : shape === "stroke" ? new THREE.PlaneGeometry(2, 2) : new THREE.RingGeometry(0.48, 1, 7, 1, shape === "smile" ? PI : 0, PI);
  const where = new THREE.Matrix4().makeBasis(across, up, out).multiply(new THREE.Matrix4().makeRotationZ(slant)).multiply(new THREE.Matrix4().makeScale(w, h, 1));
  const lift = r * 1.025;
  where.setPosition(centre.x + out.x * lift, centre.y + out.y * lift, centre.z + out.z * lift);
  paint.applyMatrix4(where);
  // paint lies on the wood and takes the wood's light: every corner is given the head's own way out
  const normals = paint.attributes.normal;
  for (let i = 0; i < normals.count; i++) normals.setXYZ(i, out.x, out.y, out.z);
  wood(kit, paint, color);
}
