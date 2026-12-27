// Everyone else on the road, built from bricks: nose towards -z, wheels on y = 0, in metres.
import * as THREE from "three";
import type { ActorKind } from "@/lib/drive/types";
import { Kit, dice } from "./kit";
import { C, type Look } from "./look";

const { PI } = Math;

export type Load = "none" | "friend" | "box" | "tree" | "balloons" | "sacks" | "child";

interface Person {
  shirt: string;
  trousers: string;
  helmet: string;
}

/** Head, helmet, body and arms of someone sitting; hip at (0, y, z). */
function sitting(kit: Kit, who: Person, y: number, z: number, reach: number, mask = false) {
  kit.add(new THREE.CapsuleGeometry(0.17, 0.3, 3, 9), who.shirt, 0, y + 0.3, z - 0.05, { rx: -0.16, sx: 1.15, sz: 0.82 });
  kit.ball(0.125, C.skin, 0, y + 0.74, z - 0.12);
  if (mask) kit.ball(0.1, "#a7d3e8", 0, y + 0.69, z - 0.17);
  kit.add(new THREE.SphereGeometry(0.17, 12, 7, 0, 2 * PI, 0, PI * 0.56), who.helmet, 0, y + 0.76, z - 0.1);
  kit.box(0.2, 0.02, 0.1, C.dark, 0, y + 0.765, z - 0.27, { rx: 0.2 });
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Vector3(side * 0.2, y + 0.48, z - 0.06);
    const elbow = new THREE.Vector3(side * 0.29, y + 0.27, z - 0.06 - reach * 0.45);
    const hand = new THREE.Vector3(side * 0.27, y + 0.24, z - 0.06 - reach);
    kit.line(shoulder, elbow, 0.055, who.shirt, 6).line(elbow, hand, 0.042, C.skin, 6);
    // thigh out along the seat, shin down to the footboard
    const hip = new THREE.Vector3(side * 0.1, y, z);
    const knee = new THREE.Vector3(side * 0.17, y - 0.03, z - 0.4);
    const foot = new THREE.Vector3(side * 0.15, y - 0.43, z - 0.34);
    kit.line(hip, knee, 0.078, who.trousers, 6).line(knee, foot, 0.06, who.trousers, 6);
    kit.box(0.09, 0.06, 0.2, C.dark, side * 0.15, y - 0.45, z - 0.39);
  }
}

/** `who` null: parked, on its stand. */
export function bike(kit: Kit, paint: string, who: Person | null, load: Load, seed = 1) {
  const { pick, between } = dice(seed);
  for (const z of [-0.68, 0.62]) {
    kit.add(new THREE.TorusGeometry(0.215, 0.062, 6, 14), C.tyre, 0, 0.275, z, { ry: PI / 2 });
    kit.rod(0.13, 0.13, 0.07, C.chrome, 0, 0.275, z, { rz: PI / 2 }, 10);
  }
  // front shield, footboard, the fat back of a scooter
  kit.profile([[-0.62, 0.42], [-0.5, 0.4], [-0.4, 0.86], [-0.46, 0.98], [-0.56, 0.96], [-0.66, 0.6]], 0.34, paint, 0, 0.05);
  kit.box(0.3, 0.08, 0.46, C.dark, 0, 0.3, -0.24);
  kit.profile([[-0.06, 0.34], [0.2, 0.3], [0.84, 0.5], [0.88, 0.7], [0.2, 0.72], [0, 0.6]], 0.3, paint, 0, 0.05);
  kit.add(new THREE.CapsuleGeometry(0.13, 0.52, 3, 8), C.dark, 0, 0.76, 0.34, { rx: PI / 2, sx: 1, sz: 0.6 });
  kit.add(new THREE.SphereGeometry(0.2, 10, 6, 0, 2 * PI, 0, PI / 2), paint, 0, 0.34, -0.68, { sx: 0.55, sz: 1.35 });
  kit.rod(0.02, 0.02, 0.6, C.dark, 0, 1.02, -0.45, { rz: PI / 2 });
  for (const side of [-1, 1]) {
    kit.line(new THREE.Vector3(side * 0.2, 1.02, -0.45), new THREE.Vector3(side * 0.32, 1.24, -0.47), 0.012, C.dark);
    kit.ball(0.07, C.chrome, side * 0.33, 1.27, -0.47, { sz: 0.35 }, 7);
  }
  kit.ball(0.095, C.beam, 0, 0.9, -0.57, { sz: 0.6 }, 9);
  kit.box(0.2, 0.09, 0.04, C.cross, 0, 0.62, 0.91);
  kit.box(0.2, 0.14, 0.02, C.white, 0, 0.44, 0.92);

  if (!who) return;
  const wearsMask = seed % 3 === 0;
  sitting(kit, who, 0.86, 0.14, 0.48, wearsMask);
  if (load === "friend" || load === "child") {
    const friend = { shirt: pick(C.shirts), trousers: pick(C.trousers), helmet: pick(C.helmets) };
    if (load === "friend") sitting(kit, friend, 0.9, 0.52, 0.28);
    else kit.inside(0, 0.36, -0.22, 0, () => {
      kit.add(new THREE.CapsuleGeometry(0.12, 0.2, 3, 8), friend.shirt, 0, 0.32, 0.02);
      kit.ball(0.11, C.skin, 0, 0.62, 0);
      kit.add(new THREE.SphereGeometry(0.145, 10, 6, 0, 2 * PI, 0, PI * 0.55), friend.helmet, 0, 0.63, 0.01);
    });
  }
  if (load === "box") {
    kit.box(0.52, 0.5, 0.5, pick(["#f07b1d", "#1f9e6a", "#e0b13c"]), 0, 1.08, 0.78);
    kit.box(0.54, 0.05, 0.52, C.white, 0, 1.24, 0.78);
  }
  if (load === "sacks") {
    for (let i = 0; i < 4; i++) kit.ball(0.27, i % 2 ? "#e9dcc0" : "#d9c39a", (i % 2 ? 0.17 : -0.17) * 1.2, 0.98 + Math.floor(i / 2) * 0.32, 0.72, { sy: 0.7, sz: 1.2 }, 8);
  }
  if (load === "tree") {
    // a kumquat tree in its pot, riding home for Tết
    kit.rod(0.24, 0.17, 0.32, C.pot, 0, 0.98, 0.74, {}, 10);
    kit.rod(0.03, 0.04, 0.4, C.trunk, 0, 1.3, 0.74);
    for (const [r, y] of [[0.42, 1.55], [0.36, 1.85], [0.24, 2.12]] as const) kit.add(new THREE.IcosahedronGeometry(r, 1), C.leaf[0], 0, y, 0.74);
    for (let i = 0; i < 26; i++) {
      const y = between(1.3, 2.25);
      const r = 0.44 - (y - 1.4) * 0.26;
      const a = between(0, 2 * PI);
      kit.ball(0.05, "#ff9d1c", Math.cos(a) * r, y, 0.74 + Math.sin(a) * r, {}, 5);
    }
  }
  if (load === "balloons") {
    const root = new THREE.Vector3(0, 0.95, 0.78);
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4;
      const r = 0.12 + 0.13 * Math.sqrt(i);
      const p = new THREE.Vector3(Math.cos(a) * r, 2.25 + (i % 4) * 0.17 - r * 0.4, 0.8 + Math.sin(a) * r);
      kit.line(root, p, 0.006, C.white, 3);
      kit.ball(0.2, pick(["#ff4d5a", "#ffd23f", "#3aa7ff", "#ff8fc7", "#5fd38a", "#fff4dd"]), p.x, p.y, p.z, { sy: 1.18 }, 9);
    }
  }
}

function wheels(kit: Kit, x: number, front: number, back: number, r = 0.33) {
  for (const side of [-1, 1]) {
    for (const z of [front, back]) {
      kit.rod(r, r, 0.24, C.tyre, side * x, r, z, { rz: PI / 2 }, 16);
      kit.rod(r * 0.55, r * 0.55, 0.26, C.chrome, side * x, r, z, { rz: PI / 2 }, 10);
    }
  }
}

/** A round little city car. */
export function car(kit: Kit, paint: string, taxi = false) {
  wheels(kit, 0.86, -1.32, 1.28);
  kit.profile(
    [[-2.05, 0.32], [2, 0.32], [2.1, 0.62], [2.02, 0.98], [1.2, 1.02], [-0.95, 1.0], [-1.85, 0.86], [-2.12, 0.62]],
    1.92,
    paint,
    0,
    0.09,
  );
  kit.profile([[-0.98, 0.98], [1.52, 0.98], [1.02, 1.5], [-0.28, 1.52]], 1.62, C.carGlass, 0, 0.05);
  kit.profile([[-0.34, 1.47], [1.06, 1.45], [0.94, 1.57], [-0.2, 1.59]], 1.56, paint, 0, 0.05);
  for (const side of [-1, 1]) {
    kit.line(new THREE.Vector3(side * 0.8, 1.0, -0.98), new THREE.Vector3(side * 0.76, 1.52, -0.3), 0.035, paint, 5);
    kit.line(new THREE.Vector3(side * 0.82, 1.0, 0.3), new THREE.Vector3(side * 0.78, 1.52, 0.34), 0.04, paint, 5);
    kit.box(0.2, 0.13, 0.1, paint, side * 1.04, 1.04, -0.72);
    kit.add(new THREE.SphereGeometry(0.17, 12, 8), C.beam, side * 0.66, 0.72, -2.06, { sz: 0.42 });
    kit.box(0.34, 0.14, 0.05, C.cross, side * 0.7, 0.8, 2.09);
  }
  kit.box(1.0, 0.16, 0.06, C.dark, 0, 0.54, -2.13);
  kit.box(1.86, 0.12, 0.1, C.chrome, 0, 0.4, -2.12);
  kit.box(1.86, 0.12, 0.1, C.chrome, 0, 0.4, 2.12);
  kit.box(0.48, 0.13, 0.03, C.white, 0, 0.5, -2.18);
  kit.box(0.48, 0.15, 0.03, C.white, 0, 0.6, 2.17);
  // someone is at the wheel
  kit.ball(0.13, C.skin, -0.36, 1.26, -0.02);
  if (taxi) kit.box(0.5, 0.16, 0.2, "#ffd23f", 0, 1.68, 0.3);
}

export function ambulance(kit: Kit) {
  wheels(kit, 0.94, -1.72, 1.6, 0.38);
  kit.profile([[-2.42, 0.4], [2.5, 0.4], [2.5, 2.42], [-1.2, 2.42], [-1.62, 2.2], [-2.05, 1.32], [-2.5, 1.16]], 2.1, C.white, 0, 0.1);
  kit.profile([[-2.06, 1.32], [-1.62, 2.16], [-1.54, 2.16], [-1.9, 1.3]], 1.78, C.carGlass, 0, 0);
  for (const side of [-1, 1]) {
    kit.box(0.03, 0.62, 0.8, C.carGlass, side * 1.055, 1.72, -1.2);
    kit.box(0.03, 0.26, 4.6, C.cross, side * 1.06, 1.06, 0.1);
    kit.box(0.04, 0.72, 0.24, C.cross, side * 1.06, 1.76, 0.9).box(0.04, 0.24, 0.72, C.cross, side * 1.06, 1.76, 0.9);
    kit.ball(0.18, C.beam, side * 0.72, 0.86, -2.46, { sz: 0.4 });
    kit.box(0.2, 0.3, 0.12, C.dark, side * 1.2, 1.5, -1.78);
    kit.box(0.24, 0.34, 0.05, C.cross, side * 0.86, 0.9, 2.55);
  }
  kit.box(0.9, 0.24, 0.06, C.cross, 0, 1.02, -2.56);
  kit.box(1.2, 0.18, 0.08, C.dark, 0, 0.66, -2.55);
  kit.box(1.5, 0.14, 0.34, C.dark, 0, 2.52, -0.9);
  kit.box(0.42, 0.15, 0.03, C.white, 0, 0.5, -2.58);
}

export function standing(kit: Kit, who: Person, hat: boolean) {
  kit.add(new THREE.CapsuleGeometry(0.18, 0.36, 3, 10), who.shirt, 0, 1.12, 0, { sx: 1.12, sz: 0.78 });
  kit.ball(0.13, C.skin, 0, 1.55, 0);
  if (hat) {
    kit.rod(0.0, 0.33, 0.25, C.leafHat, 0, 1.73, 0, {}, 18);
    kit.add(new THREE.TorusGeometry(0.325, 0.012, 4, 20), "#b89a55", 0, 1.61, 0, { rx: PI / 2 });
    // a shoulder pole with two baskets
    kit.rod(0.02, 0.02, 1.7, "#a87b45", 0.16, 1.4, 0, { rx: PI / 2 });
    for (const z of [-0.8, 0.8]) {
      for (const a of [0, 2.1, 4.2]) kit.line(new THREE.Vector3(0.16, 1.4, z), new THREE.Vector3(0.16 + Math.cos(a) * 0.22, 0.72, z + Math.sin(a) * 0.22), 0.008, "#a87b45", 3);
      kit.rod(0.25, 0.17, 0.17, "#c99a5a", 0.16, 0.66, z, {}, 12);
      for (let i = 0; i < 7; i++) kit.ball(0.075, i % 2 ? "#ff9d1c" : "#7fbf3f", 0.16 + Math.cos(i) * 0.12, 0.78, z + Math.sin(i * 1.7) * 0.12, {}, 6);
    }
  } else {
    kit.add(new THREE.SphereGeometry(0.145, 12, 8, 0, 2 * PI, 0, PI * 0.6), C.hair, 0, 1.57, 0.02);
    kit.box(0.3, 0.34, 0.14, "#e4572e", 0, 1.16, 0.2);
  }
  for (const side of [-1, 1]) kit.line(new THREE.Vector3(side * 0.22, 1.34, 0), new THREE.Vector3(side * 0.27, 0.86, -0.06), 0.048, who.shirt, 6);
}

/* ------------------------------------------------------------------ one actor of a timeline */

/** A lamp that is on or off, with its glow. */
function lamp(look: Look, spots: readonly (readonly [number, number, number])[], color: string, size: number, halo: number): THREE.Group {
  const group = new THREE.Group();
  const kit = new Kit();
  for (const [x, y, z] of spots) kit.ball(size, color, x, y, z, { sz: 0.5 }, 8);
  group.add(new THREE.Mesh(kit.build(true), look.glow));
  for (const [x, y, z] of spots) group.add(glowAt(look, x, y, z, color, halo));
  group.visible = false;
  return group;
}

/** A soft light in the air that always faces the eye. */
export function glowAt(look: Look, x: number, y: number, z: number, color: string, size: number): THREE.Sprite {
  const material = new THREE.SpriteMaterial({ map: look.halo.map, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
  const sprite = new THREE.Sprite(material);
  sprite.position.set(x, y, z);
  sprite.scale.setScalar(size);
  return sprite;
}

export interface Extra {
  node: THREE.Group;
  /** What tips over in a bend or dives under braking; its shadow does not. */
  body: THREE.Group;
  brake: THREE.Object3D;
  left: THREE.Object3D;
  right: THREE.Object3D;
  beacons: THREE.Object3D[];
  legs: THREE.Object3D[];
}

const SHADOWS: Record<ActorKind, [number, number]> = { fish: [2.3, 4.6], car: [2.3, 4.7], bike: [0.8, 2.2], ambulance: [2.5, 5.4], walker: [0.6, 0.6], hat: [0.7, 0.7] };

export function shadow(look: Look, w: number, d: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), look.shade);
  mesh.rotation.x = -PI / 2;
  mesh.scale.set(w, d, 1);
  mesh.position.set(0.12, 0.03, 0.1);
  mesh.renderOrder = 1;
  return mesh;
}

export function makeActor(look: Look, kind: Exclude<ActorKind, "fish">, tint?: string): Extra {
  const node = new THREE.Group();
  const body = new THREE.Group();
  node.add(body, shadow(look, ...SHADOWS[kind]));
  const kit = new Kit();
  const extra: Extra = { node, body, brake: new THREE.Group(), left: new THREE.Group(), right: new THREE.Group(), beacons: [], legs: [] };
  if (kind === "car") {
    car(kit, tint === "grey" ? C.carGrey : C.carBlue, tint !== "grey");
    extra.brake = lamp(look, [[-0.7, 0.8, 2.12], [0.7, 0.8, 2.12]], C.brake, 0.14, 1.1);
    extra.left = lamp(look, [[-0.92, 0.7, -1.95], [-0.92, 0.7, 2.02]], C.blink, 0.09, 0.8);
    extra.right = lamp(look, [[0.92, 0.7, -1.95], [0.92, 0.7, 2.02]], C.blink, 0.09, 0.8);
  } else if (kind === "bike") {
    bike(kit, C.scooters[0], { shirt: C.shirts[0], trousers: C.trousers[0], helmet: C.helmets[0] }, "none", 2);
    extra.brake = lamp(look, [[0, 0.62, 0.93]], C.brake, 0.09, 0.7);
  } else if (kind === "ambulance") {
    ambulance(kit);
    extra.brake = lamp(look, [[-0.86, 0.9, 2.58], [0.86, 0.9, 2.58]], C.brake, 0.16, 1.2);
    extra.beacons = [lamp(look, [[-0.48, 2.66, -0.9]], C.red, 0.2, 3.2), lamp(look, [[0.48, 2.66, -0.9]], C.red, 0.2, 3.2)];
  } else {
    standing(kit, { shirt: kind === "hat" ? "#7d4f9e" : "#3f86d8", trousers: C.trousers[0], helmet: "" }, kind === "hat");
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      const bones = new Kit();
      bones.rod(0.075, 0.055, 0.78, C.trousers[side < 0 ? 0 : 0], 0, -0.38, 0, {}, 7).box(0.1, 0.07, 0.24, C.dark, 0, -0.78, -0.05);
      leg.add(new THREE.Mesh(bones.build(), look.solid));
      leg.position.set(side * 0.1, 0.82, 0);
      extra.legs.push(leg);
      body.add(leg);
    }
  }
  body.add(new THREE.Mesh(kit.build(), look.solid), extra.brake, extra.left, extra.right, ...extra.beacons);
  return extra;
}

/* ------------------------------------------------------------------ the crowd: many bikes, few draws */

const LOADS: Load[] = ["none", "friend", "none", "box", "none", "child", "none", "friend", "sacks", "none", "none", "tree"];

export class Swarm {
  readonly node = new THREE.Group();
  private readonly kinds: THREE.InstancedMesh[];
  private readonly shades: THREE.InstancedMesh;
  private readonly used: number[];
  private readonly matrix = new THREE.Matrix4();
  private readonly place = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler(0, 0, 0, "YXZ");
  private readonly one = new THREE.Vector3(1, 1, 1);
  private count = 0;

  constructor(look: Look, private readonly most: number) {
    const { pick } = dice(77);
    this.kinds = LOADS.map((load, i) => {
      const kit = new Kit();
      bike(kit, C.scooters[i % C.scooters.length], { shirt: pick(C.shirts), trousers: pick(C.trousers), helmet: C.helmets[(i * 5) % C.helmets.length] }, load, i + 3);
      const mesh = new THREE.InstancedMesh(kit.build(), look.solid, most);
      mesh.frustumCulled = false;
      this.node.add(mesh);
      return mesh;
    });
    const circle = new THREE.CircleGeometry(0.5, 14).rotateX(-PI / 2).scale(0.8, 1, 2.2);
    this.shades = new THREE.InstancedMesh(circle, look.shade, most);
    this.shades.frustumCulled = false;
    this.shades.renderOrder = 1;
    this.node.add(this.shades);
    this.used = this.kinds.map(() => 0);
  }

  begin() {
    this.used.fill(0);
    this.count = 0;
  }

  /** `heading` in degrees clockwise from north; `lean` and `dip` in radians. */
  put(kind: number, x: number, z: number, heading: number, lean: number, dip: number, bounce = 0) {
    const k = kind % this.kinds.length;
    if (this.count >= this.most) return;
    this.euler.set(dip, (-heading * PI) / 180, lean);
    this.matrix.compose(this.place.set(x, bounce, z), this.turn.setFromEuler(this.euler), this.one);
    this.kinds[k].setMatrixAt(this.used[k]++, this.matrix);
    this.euler.set(0, (-heading * PI) / 180, 0);
    this.matrix.compose(this.place.set(x + 0.1, 0.03, z + 0.08), this.turn.setFromEuler(this.euler), this.one);
    this.shades.setMatrixAt(this.count++, this.matrix);
  }

  end() {
    this.kinds.forEach((mesh, i) => {
      mesh.count = this.used[i];
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    });
    this.shades.count = this.count;
    this.shades.instanceMatrix.needsUpdate = true;
  }
}
