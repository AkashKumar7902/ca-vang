// People who move. A water puppet has few joints and so have these: the head turns on its neck, the
// arms swing on their pins, somebody who walks has two legs that swing from the hip, and the whole
// figure rocks and bobs as if it floated. Nothing bends. Three small meshes for somebody who stands,
// six for somebody who walks.
//
// The first half is what city/places.ts already calls (person, reach, wave, stride, during, hop,
// faces, round), with the same meaning; `watch`, `float` and `walker` are new.
import * as THREE from "three";
import { Kit } from "../kit";
import type { Look } from "../look";
import { v } from "./carve";
import { HIP, NECK, PIN, SHOULDER, arm as fixedArm, baton, crownOf, cutOf, head as carveHead, leg, limb, sizeOf, trunk, yoke, type Who } from "./figure";
import { CAST } from "./paint";

const { PI, sin, cos, abs, min, max } = Math;

export interface Person {
  node: THREE.Group;
  /** The right arm, from the shoulder: 0 hangs down, PI points straight up. */
  arm: THREE.Group;
  /** Empty unless `who.walks`. */
  legs: THREE.Group[];
  /** The left arm; null unless `who.walks`. */
  left: THREE.Group | null;
  head: THREE.Group;
  /** All of them above the ground: what rocks and bobs. */
  body: THREE.Group;
  /** Each keeps their own time, so that no two move together. */
  beat: number;
  /** Set by `stride` while they walk. */
  gait: number;
  /** Where whoever last drew them was looking from: in this world, the taxi. */
  eye: THREE.Vector3;
}

let born = 0;

/**
 * Facing -z, feet on y = 0. `holds` draws into the right hand, in the arm's own frame: the pin at
 * (0, 0, 0), the hand at (0.02, -0.5, -0.03). `wears` draws onto the body, in the figure's frame.
 */
export function person(look: Look, who: Who, holds?: (kit: Kit) => void, wears?: (kit: Kit) => void): Person {
  const node = new THREE.Group();
  const body = new THREE.Group();
  node.add(body);
  const mesh = (kit: Kit) => new THREE.Mesh(kit.build(), look.solid);
  const pin = PIN[cutOf(who)];

  const block = new Kit();
  trunk(block, who);
  if (!who.walks) {
    for (const side of [-1, 1]) leg(block, who, side * 0.1);
    fixedArm(block, who, -1);
  }
  if (who.carries) yoke(block);
  wears?.(block);
  body.add(mesh(block));

  const head = new THREE.Group();
  const top = new Kit();
  carveHead(top, who, crownOf(who));
  const face = mesh(top);
  const eye = new THREE.Vector3(0, 0, 1e6);
  face.onBeforeRender = (_renderer, _scene, camera) => eye.setFromMatrixPosition(camera.matrixWorld);
  head.add(face);
  head.position.set(0, NECK, 0);
  body.add(head);

  const hinge = (side: number, more?: (kit: Kit) => void) => {
    const group = new THREE.Group();
    const bones = new Kit();
    limb(bones, who, v(0, 0, 0), v(side * 0.02, -0.5, -0.03), side);
    more?.(bones);
    group.add(mesh(bones));
    group.position.set(side * pin, SHOULDER, 0);
    group.rotation.order = "ZXY";
    // at rest it hangs a little away from the body: air between arm and side keeps the outline a person's
    group.rotation.z = side * 0.14;
    body.add(group);
    return group;
  };
  const arm = hinge(1, holds ?? (who.hat === "officer" ? (kit) => baton(kit, v(0.02, -0.5, -0.03)) : undefined));
  const left = who.walks ? hinge(-1) : null;
  // one hand steadies the pole
  if (who.carries) arm.rotation.set(1.72, 0, 0.1);

  const legs = who.walks
    ? [-1, 1].map((side) => {
        const group = new THREE.Group();
        const bones = new Kit();
        leg(bones, who, 0, -HIP);
        group.add(mesh(bones));
        group.position.set(side * 0.1, HIP, 0);
        body.add(group);
        return group;
      })
    : [];

  node.scale.setScalar(sizeOf(who));
  return { node, arm, legs, left, head, body, beat: (born++ * 2.399) % (2 * PI), gait: 0, eye };
}

const toward = (value: number, target: number, rate: number, dt: number) => target + (value - target) * Math.exp(-rate * dt);
/** The short way round. */
const wrap = (a: number) => Math.atan2(sin(a), cos(a));

/** Raises the arm to `up` (0 to PI, sideways), swings it by `wave`, and bends it forward by `out`. */
export function reach({ arm }: Person, up: number, out: number, wave: number, dt: number) {
  arm.rotation.z = toward(arm.rotation.z, max(up, 0.14), 9, dt);
  arm.rotation.x = toward(arm.rotation.x, out, 9, dt);
  arm.rotation.y = wave;
}

/** A wave of the whole raised arm; `on` 0 to 1. */
export function wave(who: Person, on: number, life: number, dt: number) {
  reach(who, on > 0 ? 2.55 + 0.35 * sin(life * 9) : 0.08, on > 0 ? -0.2 : 0, 0, dt);
}

/**
 * Walking: the legs swing from the hip, the free arm answers them, and the whole figure rocks from
 * foot to foot, the way a puppet is walked along by hand. `walked` in timeline units.
 */
export function stride(who: Person, walked: number, moving: boolean) {
  const step = moving ? sin(walked * 0.16) : 0;
  who.legs.forEach((each, i) => (each.rotation.x = (i ? 0.5 : -0.5) * step));
  if (who.left) who.left.rotation.x = 0.45 * step;
  who.gait = moving ? 1 : 0;
  if (!moving) return;
  who.body.rotation.z = 0.075 * step;
  who.body.position.y = 0.022 * abs(cos(walked * 0.16));
}

const spot = new THREE.Vector3();
const facing = new THREE.Quaternion();
const turned = new THREE.Euler(0, 0, 0, "YXZ");

/**
 * The head turns to a spot on the ground (metres, the street's own frame), as far as a neck allows;
 * `x` null turns it back to the front. Call it every frame, for those within sight of the taxi.
 * It asks where the person really stands, so it also serves somebody who is carried inside another node.
 */
export function watch(who: Person, x: number | null, z: number, dt: number, within = 22) {
  let turn = 0;
  if (x !== null) {
    who.node.getWorldPosition(spot);
    const [dx, dz] = [x - spot.x, z - spot.z];
    if (dx * dx + dz * dz < within * within) {
      const ry = turned.setFromQuaternion(who.node.getWorldQuaternion(facing)).y;
      turn = min(1.25, max(-1.25, wrap(faces(dx, dz) - ry - who.body.rotation.y)));
    }
  }
  who.head.rotation.y = toward(who.head.rotation.y, turn, 5.5, dt);
}

/** The head follows whoever is looking, which here is the taxi going by: `watch` without having to be told where. */
export function heed(who: Person, dt = 1 / 60, within = 22) {
  watch(who, who.eye.x, who.eye.z, dt, within);
}

/** Standing is never quite still: a slow bob and sway, as on water, and a tilt of the head. */
export function float(who: Person, life: number) {
  who.head.rotation.z = 0.035 * sin(life * 0.83 + who.beat * 1.3);
  if (who.gait) return;
  who.body.position.y = 0.011 * sin(life * 1.7 + who.beat);
  who.body.rotation.z = 0.017 * sin(life * 1.13 + who.beat * 1.7);
}

/** 0 before and after, rising to 1 in between, over `lasts` seconds. */
export const during = (u: number, lasts: number) => (u <= 0 || u >= lasts ? 0 : min(1, u * 5, (lasts - u) * 3));
export const hop = (life: number, i: number) => max(0, sin(life * 9 + i * 1.7)) * 0.16;
export const faces = (dx: number, dz: number) => Math.atan2(-dx, -dz);
export const round = (a: number, r: number): [number, number] => [cos(a) * r, sin(a) * r];

/**
 * The two who cross the road in the timelines, for makeActor in traffic.ts: "hat" is the vendor under
 * her shoulder pole, "walker" a pupil on the way home. world.ts swings `legs` and lifts `body` as it
 * does today; the arms and the rocking follow from the legs by themselves, one frame behind.
 */
export function walker(look: Look, kind: "walker" | "hat"): { body: THREE.Group; legs: THREE.Group[]; person: Person } {
  const carries = kind === "hat";
  const made = person(look, carries ? { ...CAST.vendor, walks: true, carries: true } : { ...CAST.pupil, small: 0.86, walks: true });
  (made.body.children[0] as THREE.Mesh).onBeforeRender = () => {
    const swing = made.legs[1].rotation.x;
    if (made.left) made.left.rotation.x = 0.9 * swing;
    if (!carries) made.arm.rotation.x = -0.9 * swing;
    made.body.rotation.z = 0.15 * swing;
  };
  return { body: made.node, legs: made.legs, person: made };
}
