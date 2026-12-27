// The street itself: road, pavements, shophouses, trees, wires, stalls, lights. Built once per
// junction and fused into a handful of meshes; only the lamps change afterwards.
import * as THREE from "three";
import type { Frame } from "@/lib/drive/player";
import { SCENES, type Lamp, type MapId, type SceneId } from "@/lib/drive/types";
import { Cells, Kit, M, dice } from "./kit";
import { C, type Look, makeSky } from "./look";
import { PLANS, dress, shady, vacant, type Dressing } from "./city/places";
import { Boards, shopNumber } from "./signs";
import { bike, glowAt } from "./traffic";
import { Folk, HAWKER, passer, perched } from "./people";

const { PI } = Math;
/** Where the shopfronts stand, in timeline units from the middle of the road. */
const FRONT = 188;
const FAR = 2700;
const SIDE = 1500;
const KERB = 0.16;

export interface Street {
  node: THREE.Group;
  lights(state: Frame["lights"]): void;
  /** Where the enforcement camera fires from; null where there is none. */
  camera: THREE.Vector3 | null;
  /** What makes this place itself: its landmark, its boards, whatever moves there. */
  dressing: Dressing;
  /** A horn or a squeal of brakes: whoever stands near gives a start. */
  startle(): void;
  /** Well driven: whoever stands near is glad. */
  cheer(): void;
  /** Not so: every head turns to the taxi and stays on it. */
  stare(): void;
  dispose(): void;
}

/** What stands along the road steps back in colour, so that the lights, the traffic and the goldfish step forward. */
const QUIET = 0.42;
/** Metres from the middle inside which colour is left alone: the roundabout's island is part of the question. */
const ISLE: Record<MapId, number> = { signal: 0, plain: 0, roundabout: 4 };

function hushed(geometry: THREE.BufferGeometry, inside: number) {
  const { color, position } = geometry.attributes;
  const [c, calm] = [new THREE.Color(), new THREE.Color(C.calm)];
  for (let i = 0; i < color.count; i++) {
    if (Math.hypot(position.getX(i), position.getZ(i)) < inside) continue;
    c.fromBufferAttribute(color, i);
    const light = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;
    // towards one warm stone colour, keeping what is light light and what is dark dark
    c.lerp(calm.clone().multiplyScalar(0.25 + light * 1.15), QUIET);
    color.setXYZ(i, c.r, c.g, c.b);
  }
  return geometry;
}

type Dice = ReturnType<typeof dice>;

/* ------------------------------------------------------------------ ground */

/** One corner block, as seen from above with north up; `edge` is how far its sides stand from the road's middle. */
function corner(map: MapId, sx: number, sy: number, edge: number): THREE.Shape {
  const grow = edge - 70;
  const p = (x: number, y: number) => [sx * x * M, sy * y * M] as const;
  const shape = new THREE.Shape();
  shape.moveTo(...p(edge, FAR));
  if (map === "roundabout") {
    const r = 172 + grow;
    shape.lineTo(...p(edge, 250));
    // open out into the ring, follow it, and close into the other arm
    const from = Math.asin(Math.min(1, (118 + grow) / r));
    shape.quadraticCurveTo(...p(edge + 2, 186 + grow), ...p(Math.sin(from) * r, Math.cos(from) * r));
    const to = PI / 2 - from;
    for (let i = 1; i <= 8; i++) {
      const a = from + ((to - from) * i) / 8;
      shape.lineTo(...p(Math.sin(a) * r, Math.cos(a) * r));
    }
    shape.quadraticCurveTo(...p(186 + grow, edge + 2), ...p(250, edge));
  } else {
    shape.lineTo(...p(edge, 70 + 34));
    shape.quadraticCurveTo(...p(edge, edge), ...p(70 + 34, edge));
  }
  shape.lineTo(...p(SIDE + 400, edge));
  shape.lineTo(...p(SIDE + 400, FAR));
  shape.closePath();
  return shape;
}

function ground(kit: Kit, paint: Kit, map: MapId, d: Dice, lite: boolean) {
  const width = (SIDE + 400) * 2 * M;
  kit.box(width, 0.2, FAR * 2 * M, C.road, 0, -0.1, 0);
  for (const sx of [1, -1]) {
    for (const sy of [1, -1]) {
      for (const [edge, height, color] of [[70, KERB, C.kerb], [77, KERB + 0.02, C.walk]] as const) {
        const block = new THREE.ExtrudeGeometry(corner(map, sx, sy, edge), { depth: height, bevelEnabled: false, curveSegments: 10 });
        kit.add(block.rotateX(-PI / 2), color);
        block.dispose();
      }
      // paving joints
      for (let i = 0; i < (lite ? 0 : 26); i++) {
        const z = (map === "roundabout" ? 260 : 120) + i * 40;
        paint.box(105 * M, 0.004, 0.035, C.walkTile, sx * 131 * M, KERB + 0.022, -sy * z * M);
        paint.box(0.035, 0.004, 105 * M, C.walkTile, sx * z * M, KERB + 0.022, -sy * 131 * M);
      }
    }
  }
  const flat = (w: number, h: number, x: number, y: number, color: string, ry = 0, lift = 0.012) =>
    paint.box(w * M, 0.012, h * M, color, x * M, lift, y * M, { ry });
  // patches of mended road, and a few manhole covers
  for (let i = 0; i < 26; i++) {
    const y = d.between(-900, 900);
    flat(d.between(14, 40), d.between(30, 110), d.between(-52, 52), y, C.roadPatch, 0, 0.004);
    flat(d.between(30, 110), d.between(14, 40), d.between(-900, 900), d.between(-52, 52), C.roadPatch, 0, 0.004);
  }
  for (const [x, y] of [[-48, 330], [52, -330], [420, -48], [-380, 50]]) {
    paint.rod(0.36, 0.36, 0.012, C.drain, x * M, 0.008, y * M, {}, 16);
  }
  const from = map === "signal" ? 172 : map === "plain" ? 106 : 206;
  for (let s = from; s < (lite ? 1100 : FAR); s += 52) {
    for (const way of [1, -1]) {
      flat(4, 30, 0, way * (s + 15), C.dash);
      if (s < SIDE) flat(30, 4, way * (s + 15), 0, C.dash);
    }
  }
  // a white line along each kerb
  for (const side of [-1, 1]) {
    for (const way of [-1, 1]) {
      flat(2.5, FAR - 260, side * 64, way * (260 + (FAR - 260) / 2), C.paint, 0, 0.008);
      flat(SIDE - 260, 2.5, way * (260 + (SIDE - 260) / 2), side * 64, C.paint, 0, 0.008);
    }
  }
  if (map === "signal") {
    for (const arm of [0, 1, 2, 3]) {
      const turn = (arm * PI) / 2;
      const spin = (x: number, y: number): [number, number] => [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)];
      for (let i = 0; i < 6; i++) flat(13, 40, ...spin(-60 + i * 24, 124), C.paint, -turn, 0.014);
      flat(65, 8, ...spin(35.5, 162), C.paint, -turn, 0.014);
    }
  }
  if (map === "roundabout") {
    for (const arm of [0, 1, 2, 3]) {
      const turn = (arm * PI) / 2;
      for (let i = 0; i < 4; i++) {
        const [x, y] = [12 + i * 17, 180];
        flat(11, 8, x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn), C.paint, -turn, 0.014);
      }
    }
  }
}

function island(kit: Kit, glow: Kit, d: Dice) {
  const r = 78 * M;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * 2 * PI;
    kit.box((2 * PI * r) / 28 + 0.02, 0.3, 0.26, i % 2 ? C.kerb : C.kerbRed, Math.cos(a) * r, 0.15, Math.sin(a) * r, { ry: PI / 2 - a });
  }
  kit.rod(r - 0.1, r, 0.36, C.grass, 0, 0.16, 0, {}, 30);
  for (const [ring, count] of [[r - 0.55, 40], [r - 1.0, 32]] as const) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * 2 * PI;
      kit.ball(0.17, ring > r - 0.8 ? C.flower[i % 3] : C.leaf[1], Math.cos(a) * ring, 0.44, Math.sin(a) * ring, {}, 6);
    }
  }
  // a stone lotus, and one tree growing out of it
  kit.rod(1.0, 1.15, 0.5, C.kerb, 0, 0.6, 0, {}, 18);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 2 * PI;
    kit.ball(0.42, "#ffb3c4", Math.cos(a) * 0.95, 1.0, Math.sin(a) * 0.95, { ry: -a, rz: -0.7, sx: 0.35, sy: 1.25 }, 8);
  }
  glow.rod(0.5, 0.5, 0.1, C.lampLit, 0, 0.9, 0, {}, 12);
  tree(kit, d, 0, 0, 5.4, 0.8);
}

/* ------------------------------------------------------------------ things that stand on the pavement */

/** How finely the leaves are cut. */
let leafy = 1;

function tree(kit: Kit, d: Dice, x: number, z: number, tall: number, base = KERB) {
  const lean = d.between(-0.25, 0.25);
  kit.line(new THREE.Vector3(x, base, z), new THREE.Vector3(x + lean, base + tall * 0.62, z), 0.17, C.trunk, 7);
  const top = new THREE.Vector3(x + lean, base + tall * 0.6, z);
  for (let i = 0; i < 3; i++) {
    const a = d.between(0, 2 * PI);
    kit.line(top, new THREE.Vector3(top.x + Math.cos(a) * 1.1, top.y + 1.2, z + Math.sin(a) * 1.1), 0.09, C.trunk, 5);
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 0.95 + d.roll();
    const r = i === 0 ? 0 : d.between(0.9, 1.5);
    const size = d.between(0.95, 1.45);
    kit.add(new THREE.IcosahedronGeometry(size, leafy), C.leaf[i % C.leaf.length], top.x + Math.cos(a) * r, base + tall * 0.82 + d.between(-0.3, 0.8), z + Math.sin(a) * r, { sy: 0.78 });
  }
}

function pot(kit: Kit, d: Dice, x: number, y: number, z: number, size = 1) {
  kit.rod(0.17 * size, 0.12 * size, 0.24 * size, C.pot, x, y + 0.12 * size, z, {}, 8);
  kit.add(new THREE.IcosahedronGeometry(0.24 * size, 0), d.pick(C.leaf), x, y + 0.42 * size, z);
  if (d.chance(0.5)) for (let i = 0; i < 4; i++) kit.ball(0.05 * size, d.pick(C.flower), x + d.between(-0.18, 0.18) * size, y + 0.5 * size, z + d.between(0.05, 0.2) * size, {}, 5);
}

function stall(kit: Kit, glow: Kit, d: Dice, kind: number) {
  const [a, b] = d.pick(C.awnings);
  kit.box(1.5, 0.75, 0.72, kind % 2 ? C.trim : "#f2a413", 0, 0.72, 0);
  kit.box(1.56, 0.05, 0.8, C.chrome, 0, 1.12, 0);
  for (const x of [-0.6, 0.6]) kit.rod(0.2, 0.2, 0.06, C.tyre, x, 0.2, 0.36, { rx: PI / 2 }, 12);
  kit.box(1.3, 0.55, 0.4, C.glassPane, 0, 1.42, -0.12);
  glow.box(1.2, 0.05, 0.3, C.lampLit, 0, 1.66, -0.1);
  for (let i = 0; i < 9; i++) kit.ball(0.1, d.pick(["#e9a24a", "#ffcf6a", "#7aa83f", "#e4572e"]), -0.55 + (i % 5) * 0.27, 1.22 + Math.floor(i / 5) * 0.12, 0.2, {}, 6);
  // the umbrella
  kit.rod(0.025, 0.025, 2.3, C.pole, 0.5, 1.9, -0.2);
  for (let i = 0; i < 8; i++) {
    kit.add(new THREE.ConeGeometry(1.35, 0.55, 3, 1, true, (i / 8) * 2 * PI, PI / 4), i % 2 ? a : b, 0.5, 3.0, -0.2);
  }
  // stools and people on them
  for (let i = 0; i < 3; i++) {
    const x = -1.5 - (i % 2) * 0.7;
    const z = -0.5 + i * 0.75;
    kit.rod(0.15, 0.19, 0.32, C.stool[(i + kind) % 3], x, KERB * 0 + 0.16, z, {}, 8);
    if (i < 2) {
      // three throws, as before: the rest of the street stays where it was
      const [who] = [Math.floor(d.roll() * HAWKER), d.roll(), d.roll()];
      kit.inside(x, 0, z, PI, () => perched(kit, passer(who)));
    }
  }
}

/* ------------------------------------------------------------------ a shophouse: narrow, tall, and never plain */

/** Its front stands on z = 0 and faces +z. `near` false leaves out what nobody could see. */
function house(kit: Kit, glow: Kit, boards: Boards, d: Dice, at: THREE.Matrix4, w: number, near: boolean, place: SceneId, deep = 8.5, end = false) {
  const { houses, signs } = PLANS[place];
  const wall = d.pick(houses.walls);
  const [low, high] = houses.floors;
  const floors = low + Math.floor(d.roll() * (high - low + 0.99));
  const [first, rise] = [3.5, 3.05];
  const tall = first + rise * (floors - 1);
  kit.box(w, tall, deep, wall, 0, tall / 2, -deep / 2);
  kit.box(w + 0.06, 0.16, 0.24, C.trim, 0, first, 0.06);

  // the last house of a row shows its side to the junction
  if (end) {
    for (const side of [-1, 1]) {
      for (let f = 1; f < floors; f++) {
        for (const z of [-2, -4.3, -6.6]) {
          const y = first + rise * (f - 0.5);
          kit.box(0.08, 1.7, 1.2, C.trim, side * w * 0.5, y, z).box(0.1, 1.5, 1.0, C.glassPane, side * w * 0.5, y, z);
        }
      }
      kit.box(0.1, 0.9, deep, C.trim, side * w * 0.5, 0.45, -deep / 2);
    }
  }

  /* the shop */
  const open = w * 0.84;
  kit.box(open, 2.65, 0.06, C.dark, 0, 1.33, 0.03);
  glow.box(open * 0.8, 0.1, 0.05, C.lampLit, 0, 2.5, 0.09);
  if (d.chance(0.22)) {
    for (let i = 0; i < 9; i++) kit.box(open, 0.24, 0.05, i % 2 ? C.steel : "#aeb9bd", 0, 0.16 + i * 0.28, 0.08);
  } else {
    const goods = near ? 7 : 4;
    for (let i = 0; i < goods; i++) {
      const x = ((i % 7) / 6 - 0.5) * open * 0.82;
      kit.box(0.3, d.between(0.25, 0.75), 0.3, d.pick(C.goods), x, 0.32 + Math.floor(i / 7) * 0.85, 0.14 + (i < 7 ? 0.22 : 0));
    }
  }
  if (d.chance(houses.awnings)) {
    const [a, b] = d.pick(C.awnings);
    const stripes = near ? 10 : 5;
    for (let i = 0; i < stripes; i++) {
      const x = ((i + 0.5) / stripes - 0.5) * w * 0.96;
      kit.box((w * 0.96) / stripes, 0.05, 1.5, i % 2 ? a : b, x, 2.78, 0.72, { rx: 0.36 });
      if (near) kit.box((w * 0.96) / stripes, 0.24, 0.03, i % 2 ? a : b, x, 2.42, 1.43);
    }
  }
  const board = new THREE.Matrix4().makeTranslation(0, first + 0.52, 0.27);
  kit.box(w * 0.92, 0.92, 0.18, C.dark, 0, first + 0.52, 0.16);
  boards.add(shopNumber(d.pick(signs)), w * 0.9, 0.86, at.clone().multiply(board));
  // a second sign, hung out over the pavement
  if (d.chance(0.2)) {
    const x = w / 2 - 0.25;
    const y = first + 1.9;
    const shop = shopNumber(d.pick(signs));
    kit.box(0.14, 0.62, 1.6, C.dark, x, y, 1.0);
    for (const side of [-1, 1]) {
      boards.add(shop, 1.54, 0.56, at.clone().multiply(new THREE.Matrix4().makeRotationY((side * PI) / 2).setPosition(x + side * 0.08, y, 1.0)));
    }
  }

  /* the floors above */
  for (let f = 1; f < floors; f++) {
    const y = first + rise * (f - 1) + (f === 1 ? 0.95 : 0.12);
    const room = f === 1 ? 1.95 : 2.5;
    const shutter = d.pick(C.shutters);
    const lit = d.chance(0.35);
    const balcony = f > 1 && d.chance(0.72);
    const panes = w > 4.1 ? [-w * 0.25, w * 0.25] : [0];
    for (const x of panes) {
      kit.box(1.2, room - 0.25, 0.08, C.trim, x, y + room / 2, 0.03);
      (lit ? glow : kit).box(1.0, room - 0.45, 0.06, lit ? C.lampLit : C.glassPane, x, y + room / 2, 0.06);
      kit.box(0.06, room - 0.45, 0.04, C.trim, x, y + room / 2, 0.1);
      for (const side of [-1, 1]) kit.box(0.46, room - 0.35, 0.06, shutter, x + side * 0.84, y + room / 2, 0.08, { ry: side * -0.25 });
    }
    if (balcony) {
      kit.box(w * 0.94, 0.14, 1.0, C.trim, 0, y - 0.06, 0.5);
      kit.box(w * 0.94, 0.05, 0.05, C.rail, 0, y + 0.86, 0.96);
      const bars = near ? Math.round(w * 4) : 6;
      for (let i = 0; i <= bars; i++) kit.box(0.03, 0.86, 0.03, C.rail, (i / bars - 0.5) * w * 0.92, y + 0.43, 0.96);
      if (near) for (let i = 0; i < 3; i++) if (d.chance(0.7)) pot(kit, d, (i - 1) * w * 0.3, y, 0.72);
      if (near && d.chance(0.45)) {
        for (let i = 0; i < 5; i++) kit.box(0.34, d.between(0.4, 0.62), 0.03, d.pick(C.shirts), (i - 2) * 0.46, y + 1.72, 0.7);
        kit.box(w * 0.8, 0.015, 0.015, C.wire, 0, y + 2.02, 0.7);
      }
    } else if (d.chance(0.6)) {
      kit.box(0.8, 0.52, 0.32, C.steel, w * 0.28, y + 0.1, 0.2).rod(0.19, 0.19, 0.03, C.dark, w * 0.28, y + 0.1, 0.37, { rx: PI / 2 }, 12);
    }
  }

  /* the roof */
  kit.box(w, 0.6, 0.14, C.trim, 0, tall + 0.3, -0.06);
  if (d.chance(0.55)) {
    kit.rod(0.55, 0.55, 1.5, C.steel, d.between(-0.6, 0.6), tall + 1.55, -1.8, { rz: PI / 2 }, 12);
    for (const x of [-0.6, 0.6]) kit.box(0.08, 1.1, 0.8, C.rail, x, tall + 0.55, -1.8);
  }
  if (d.chance(0.5)) kit.box(w * 0.6, 2.2, 3, d.pick(C.walls), -w * 0.14, tall + 1.1, -4).box(w * 0.68, 0.14, 3.4, C.roof, -w * 0.14, tall + 2.24, -3.9);
  if (near) for (let i = 0; i < 3; i++) if (d.chance(0.6)) pot(kit, d, d.between(-w * 0.4, w * 0.4), tall + 0.6, -0.1, 1.2);
  kit.rod(0.015, 0.015, 2.2, C.rail, w * 0.3, tall + 1.6, -1).box(0.9, 0.02, 0.02, C.rail, w * 0.3, tall + 2.5, -1).box(0.6, 0.02, 0.02, C.rail, w * 0.3, tall + 2.2, -1);
}

/** A row of houses along one side of one arm. `ry` turns their fronts to the road. */
function* row(kits: { kit: Kit; glow: Kit; boards: Boards; close: number; place: SceneId }, plot: readonly [sx: number, sy: number, on: "ns" | "ew"] | null, d: Dice, from: number, to: number, place: (along: number) => [x: number, z: number, ry: number], deep?: number) {
  let s = from * M;
  while (s < to * M) {
    const w = d.between(3.5, 5);
    if (plot && !vacant(kits.place, ...plot, s / M, (s + w) / M)) {
      s += w;
      continue; // a landmark stands here
    }
    const [x, z, ry] = place(s + w / 2);
    const at = new THREE.Matrix4().makeRotationY(ry).setPosition(x, KERB, z);
    kits.kit.inside(x, KERB, z, ry, () =>
      kits.glow.inside(x, KERB, z, ry, () => house(kits.kit, kits.glow, kits.boards, d, at, w - 0.08, Math.hypot(x, z) < kits.close, kits.place, deep, s === from * M)),
    );
    s += w;
    yield;
  }
}

/* ------------------------------------------------------------------ wires: a street here is half made of them */

function* wires(kit: Kit, d: Dice, from: number) {
  const sag = (a: THREE.Vector3, b: THREE.Vector3, drop: number, r: number) => {
    let before = a;
    for (let i = 1; i <= 5; i++) {
      const u = i / 5;
      const p = a.clone().lerp(b, u);
      p.y -= drop * 4 * u * (1 - u);
      kit.line(before, p, r, C.wire, 3);
      before = p;
    }
  };
  for (const side of [-1, 1]) {
    const x = side * 92 * M;
    for (const way of [1, -1]) {
      let last: THREE.Vector3 | null = null;
      for (let s = from; s < 2000; s += 430) {
        const z = way * s * M;
        kit.rod(0.11, 0.17, 8.4, C.pole, x, 4.2, z, {}, 7);
        for (const y of [6.7, 7.3, 7.9]) kit.box(1.5, 0.09, 0.09, C.rail, x, y, z);
        if (d.chance(0.5)) kit.rod(0.34, 0.34, 0.9, C.steel, x + side * 0.42, 6.0, z, {}, 10);
        // the tangle: a coil of spare cable
        for (let i = 0; i < 4; i++) kit.add(new THREE.TorusGeometry(d.between(0.24, 0.42), 0.02, 4, 12), C.wire, x, d.between(5.4, 6.2), z + d.between(-0.1, 0.1), { ry: d.between(0, 3) });
        const top = new THREE.Vector3(x, 0, z);
        if (last) {
          for (let i = 0; i < 11; i++) {
            const y = 5.7 + (i % 6) * 0.42;
            const dx = ((i % 5) - 2) * 0.33;
            sag(new THREE.Vector3(last.x + dx, y, last.z), new THREE.Vector3(top.x + dx, y, top.z), d.between(0.3, 1.1), i % 3 ? 0.014 : 0.024);
          }
        }
        // one or two across the road
        if (side === 1) sag(new THREE.Vector3(x, 7.3, z), new THREE.Vector3(-x, 7.0, z + d.between(-2, 2)), 0.7, 0.016);
        last = top;
        yield;
      }
    }
  }
}

/* ------------------------------------------------------------------ lights */

const ORDER: readonly Lamp[] = ["red", "amber", "green"];

interface Head {
  axis: "ns" | "ew";
  lamps: Record<Lamp, THREE.Object3D>;
}

/** A signal head facing +z, its middle lamp at the origin. */
function head(kit: Kit, look: Look, node: THREE.Group, axis: Head["axis"]): Head {
  const r = 0.36;
  kit.box(1.0, 2.86, 0.34, C.casing, 0, 0, -0.1);
  const lamps = {} as Head["lamps"];
  ORDER.forEach((lamp, i) => {
    const y = (1 - i) * 0.9;
    kit.rod(r, r, 0.06, C.lampOff, 0, y, 0.09, { rx: PI / 2 }, 18);
    kit.add(new THREE.CylinderGeometry(r + 0.06, r + 0.06, 0.34, 18, 1, true, PI * 0.5, PI), C.casing, 0, y, 0.22, { rx: PI / 2 });
    const lit = new THREE.Group();
    const bulb = new Kit().rod(r, r, 0.08, C[lamp], 0, y, 0.11, { rx: PI / 2 }, 20).ball(0.09, C.white, -0.08, y + 0.09, 0.15, { sz: 0.3 }, 8);
    lit.add(new THREE.Mesh(bulb.build(true), look.glow), glowAt(look, 0, y, 0.5, C[lamp], 3));
    lamps[lamp] = lit;
    node.add(lit);
  });
  return { axis, lamps };
}

/** The seconds left, in lamps. */
class Countdown {
  readonly mesh: THREE.Mesh;
  private readonly pen: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  constructor() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    this.pen = canvas.getContext("2d")!;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), new THREE.MeshBasicMaterial({ map: this.texture }));
    this.mesh.userData.shines = true;
  }
  show(count: number | null, color: string) {
    const { pen } = this;
    pen.fillStyle = C.casing;
    pen.fillRect(0, 0, 128, 128);
    if (count !== null) {
      pen.fillStyle = color;
      pen.font = "700 104px ui-monospace, Menlo, Consolas, monospace";
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.fillText(String(count), 64, 70);
    }
    this.texture.needsUpdate = true;
  }
  dispose() {
    this.texture.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

/**
 * Who sees how a ride ends: a few people where it ends, in timeline units, each a number of the pavement's
 * cast. They stand back from the kerb, so that nobody takes them for people about to cross.
 */
type Witness = readonly [who: number, x: number, y: number];
const NEAR: readonly Witness[] = [[1, 113, 118], [6, 128, 131]];
const ACROSS: readonly Witness[] = [[5, 128, -146], [2, 146, -138], [2, -112, -152], [7, -129, -160]];
const NORTH: readonly Witness[] = [[1, 101, -384], [6, 118, -396]];
const EAST: readonly Witness[] = [[1, 352, 101], [6, 366, 117]];
const WITNESSES: Record<SceneId, readonly Witness[]> = {
  amber: [...NEAR, ...ACROSS, ...NORTH],
  red_right: [...NORTH, ...EAST],
  crossroads: [...ACROSS, ...NORTH],
  roundabout: NORTH,
  crossing: EAST, // its corners belong to the people who cross
  ambulance: [...ACROSS, ...NORTH],
};

/* ------------------------------------------------------------------ the whole street */

/** Puts a street up piece by piece: every `yield` is a place to stop and draw a frame. What it yields is ready to be drawn. */
export function* raiseStreet(look: Look, place: SceneId): Generator<THREE.Object3D | undefined, Street> {
  const { lite } = look;
  const { map } = SCENES[place];
  const plan = PLANS[place];
  leafy = lite ? 0 : 1;
  // Without a graphics card the street ends sooner, in thicker haze, and leaves out what nobody would miss.
  const [long, wide, close] = lite ? [1120, 560, 0] : [FAR - 100, SIDE, 46];
  const d = dice(plan.seed);
  const node = new THREE.Group();
  const [kit, paint, glow, boards] = [new Cells(lite ? 15 : 30), new Kit(), new Kit(), new Boards()];
  const heads: Head[] = [];
  const counts: Countdown[] = [];
  const folk = new Folk(look, lite ? 4 : 12, QUIET);
  const round = map === "roundabout";
  const open = round ? 262 : FRONT;

  ground(kit, paint, map, d, lite);
  yield;
  for (const side of [-1, 1]) {
    for (const way of [-1, 1]) {
      const kits = { kit, glow, boards, close, place };
      yield* row(kits, [side, way, "ns"], d, open + (round ? 0 : 5), long, (s) => [side * FRONT * M, way * s, (-side * PI) / 2]);
      yield* row(kits, [side, way, "ew"], d, open + 195, wide, (s) => [side * s, way * FRONT * M, way > 0 ? PI : 0]);
      // the corner house has shops on both its streets
      if (!round) yield* row(kits, [side, way, "ew"], d, open + 6, open + 150, (s) => [side * s, way * FRONT * M, way > 0 ? PI : 0], 2.6);
    }
    // something at the end of the crossing road, so it does not run off into nothing
    yield* row({ kit, glow, boards, close, place }, null, d, 0, lite ? 0 : 700, (s) => [side * (SIDE + 260) * M, s - 350 * M, (-side * PI) / 2]);
  }

  /* pavement life */
  const clearOf = round ? 300 : 250;
  for (const side of [-1, 1]) {
    for (const way of [-1, 1]) {
      for (let s = clearOf + d.between(0, 60); s < (lite ? 1000 : 1900); s += d.between(150, 240) / plan.trees) {
        if (shady(place, side, way, "ns", s)) tree(kit, d, side * 108 * M, way * s * M, d.between(6.4, 8.4));
        yield;
      }
      for (let s = clearOf + 90; s < (lite ? 500 : 1100); s += d.between(170, 260) / plan.trees) {
        if (shady(place, side, way, "ew", s)) tree(kit, d, side * s * M, way * 108 * M, d.between(6, 7.6));
        yield;
      }
      for (let s = clearOf + 30; s < (lite ? 330 : 900); s += d.between(95, 170) / plan.stalls) {
        if (!vacant(place, side, way, "ns", s - 60, s + 60)) continue;
        const kind = Math.floor(d.roll() * 4);
        const [x, z] = [side * 150 * M, way * s * M];
        if (kind === 0) kit.inside(x, KERB, z, (-side * PI) / 2, () => glow.inside(x, KERB, z, (-side * PI) / 2, () => stall(kit, glow, d, Math.floor(d.roll() * 9))));
        else if (kind === 1) for (let i = 0; i < 3; i++) kit.inside(x + side * 0.3, KERB, z + i * 0.85, side * 1.2, () => bike(kit, d.pick(C.scooters), null, "none"));
        else if (kind === 2) for (let i = 0; i < 3; i++) pot(kit, d, side * 170 * M, KERB, z + i * 0.7, d.between(1.2, 1.9));
        else {
          // four throws, as before: the rest of the street stays where it was
          const [turn, who, , hawker] = [d.between(0, 6), Math.floor(d.roll() * HAWKER), d.roll(), d.chance(0.3)];
          folk.add(hawker ? HAWKER : who, side * 126 * M, KERB, z, turn);
        }
        yield;
      }
    }
  }
  for (const [who, x, y] of WITNESSES[place]) folk.add(who, x * M, KERB, y * M, Math.atan2(x, y));
  if (!lite && plan.wires) yield* wires(kit, d, round ? 330 : 270);

  /* lights and the camera */
  let camera: THREE.Vector3 | null = null;
  if (map === "signal") {
    // [corner x, corner y, the way its traffic comes from, how far its arm reaches over the road]
    const posts = [
      [132, -158, 0, "ns", true],
      [-132, 158, PI, "ns", false],
      [-164, 132, -PI / 2, "ew", false],
      [164, -132, PI / 2, "ew", false],
    ] as const;
    for (const [x, y, ry, axis, ours] of posts) {
      const post = new THREE.Group();
      const bones = new Kit();
      const tall = 5.5;
      bones.rod(0.09, 0.13, tall + 0.7, C.casing, 0, (tall + 0.7) / 2, -0.3, {}, 9);
      const low = new THREE.Group();
      // Ours stands in from its post, towards the road: an upright phone sees no further to the side.
      const [aside, up] = ours ? [-1.35, 3.1] : [0, 3.5];
      low.position.set(aside, up, 0);
      bones.inside(aside, up, 0, 0, () => heads.push(head(bones, look, low, axis)));
      if (ours) for (const y of [2.6, 3.7]) bones.box(1.4, 0.07, 0.07, C.casing, aside / 2, y, -0.3);
      post.add(low);
      // the arm carries a second head over the lane
      const reach = ours ? 97 * M : 88 * M;
      const arm = ours || axis === "ew";
      if (arm) bones.rod(0.06, 0.08, reach + 0.3, C.casing, -reach / 2, tall + 0.4, -0.3, { rz: PI / 2 }, 7);
      // over the lane of those coming towards us there is only the low one: its back would hang in our view
      const high = new THREE.Group();
      high.position.set(-reach, tall, 0);
      if (arm) bones.inside(-reach, tall, 0, 0, () => heads.push(head(bones, look, high, axis)));
      post.add(high);
      if (ours) {
        for (const [cx, cy] of [[-reach + 1.15, tall + 0.4], [-2.45, 3.4]]) {
          const count = new Countdown();
          bones.box(1.16, 1.16, 0.24, C.casing, cx, cy, -0.02);
          count.mesh.position.set(cx, cy, 0.11);
          counts.push(count);
          post.add(count.mesh);
        }
      }
      post.add(new THREE.Mesh(bones.build(), look.solid));
      post.position.set(x * M, KERB, y * M);
      post.rotation.y = ry;
      node.add(post);
    }
    const [cx, cz] = [-118 * M, -118 * M];
    paint.rod(0.08, 0.12, 5.2, C.casing, cx, 2.7, cz, {}, 8);
    paint.inside(cx, 5.3, cz, PI - 0.55, () => {
      paint.box(0.34, 0.34, 0.8, C.white, 0, 0, 0, { rx: 0.28 }).box(0.4, 0.05, 0.95, C.white, 0, 0.22, -0.05, { rx: 0.28 });
      paint.rod(0.13, 0.13, 0.12, C.dark, 0, -0.12, -0.42, { rx: PI / 2 + 0.28 }, 12);
      paint.box(0.5, 0.3, 0.24, C.steel, 0.52, 0, -0.1, { rx: 0.28 });
    });
    camera = new THREE.Vector3(cx + 0.2, 5.2, cz + 0.6);
  }
  if (round) {
    island(kit, glow, d);
    paint.rod(0.05, 0.05, 2.7, C.pole, 104 * M, 1.4, 214 * M);
    paint.rod(0.5, 0.5, 0.05, "#1f5fbf", 104 * M, 2.75, 215.4 * M, { rx: PI / 2 }, 26);
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * PI) / 3 + 0.4;
      const [x, y, z] = [104 * M, 2.75, 216.3 * M];
      paint.add(new THREE.TorusGeometry(0.29, 0.045, 5, 10, 1.35), C.white, x, y, z, { rz: a });
      const tip = a + 1.55;
      paint.add(new THREE.ConeGeometry(0.11, 0.2, 3), C.white, x + Math.cos(tip) * 0.29, y + Math.sin(tip) * 0.29, z, { rz: tip, sz: 0.3 });
    }
  }

  const dressing = dress(place, { kit, paint, glow, lite }, dice(plan.seed + 1), look);
  node.add(dressing.node, folk.node);
  const act = dressing.act;
  dressing.act = (beat) => {
    act(beat);
    folk.tick(beat.life, beat.still);
  };
  yield;

  /* the end of the street: towers in the haze */
  const towers = new Kit();
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * 2 * PI + d.between(-0.06, 0.06);
    const r = d.between(190, 270);
    const h = d.between(18, 74);
    towers.box(d.between(10, 24), h, d.between(10, 24), d.pick(C.towers), Math.sin(a) * r, h / 2, -Math.cos(a) * r, { ry: d.between(0, 1.5) });
    if (d.chance(0.3)) towers.rod(0.3, 0.6, 14, d.pick(C.towers), Math.sin(a) * r, h + 7, -Math.cos(a) * r);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 2 * PI + 0.3;
    for (let k = 0; k < 5; k++) towers.ball(d.between(9, 17), C.cloud, Math.sin(a) * 340 + (k - 2) * 15, 105 + (i % 3) * 26 + d.between(-3, 3), -Math.cos(a) * 340, { sy: 0.42 }, 9);
  }
  const far = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const signs = boards.build();
  const put = (mesh: THREE.Mesh) => {
    mesh.matrixAutoUpdate = false;
    node.add(mesh);
    return mesh;
  };
  for (const part of kit.parts()) yield put(new THREE.Mesh(hushed(part, ISLE[map]), look.solid));
  yield put(new THREE.Mesh(paint.build(), look.solid));
  yield put(new THREE.Mesh(glow.build(true), look.glow));
  yield put(new THREE.Mesh(towers.build(true), far));
  yield put(signs);
  node.add(makeSky());

  let shown = "";
  return {
    node,
    camera,
    dressing,
    lights(state) {
      const key = state ? `${state.ns} ${state.ew} ${state.count}` : "-";
      if (key === shown || !state) return;
      shown = key;
      for (const { axis, lamps } of heads) for (const lamp of ORDER) lamps[lamp].visible = state[axis] === lamp;
      for (const count of counts) count.show(state.count, C[state.ns]);
    },
    startle: () => folk.startle(),
    cheer: () => folk.cheer(),
    stare: () => folk.stare(),
    dispose() {
      folk.dispose();
      dressing.dispose();
      for (const count of counts) count.dispose();
      far.dispose();
      signs.material.map?.dispose();
      signs.material.dispose();
    },
  };
}
