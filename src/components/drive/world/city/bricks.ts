// The ward's own buildings, one function each, from the same bricks as the street. Every one stands with
// its front on z = 0, facing +z (the road), as wide as `w` metres round x = 0.
import * as THREE from "three";
import { Kit, type dice } from "../kit";
import { C } from "../look";

export type Dice = ReturnType<typeof dice>;

export interface Kits {
  /** Everything the street may step back in colour. */
  kit: Kit;
  /** What must keep its full colour. */
  paint: Kit;
  /** What shines by itself. */
  glow: Kit;
  /** For machines without a graphics card: leave out what nobody would miss. */
  lite: boolean;
}

const { PI, cos, sin, round } = Math;
export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** The same spot in all three kits. */
export function inside(kits: Kits, x: number, y: number, z: number, ry: number, build: () => void) {
  kits.kit.inside(x, y, z, ry, () => kits.paint.inside(x, y, z, ry, () => kits.glow.inside(x, y, z, ry, build)));
}

/* ------------------------------------------------------------------ small things */

/** A round-topped opening on a wall that stands at z. */
function arch(kit: Kit, x: number, y: number, z: number, w: number, h: number, color: string, rim: string | null, sides: number) {
  if (rim) {
    kit.box(w + 0.24, h, 0.08, rim, x, y + h / 2, z);
    kit.add(new THREE.CylinderGeometry(w / 2 + 0.12, w / 2 + 0.12, 0.08, sides, 1, false, PI / 2, PI), rim, x, y + h, z, { rx: PI / 2 });
  }
  kit.box(w, h, 0.08, color, x, y + h / 2, z + 0.03);
  kit.add(new THREE.CylinderGeometry(w / 2, w / 2, 0.08, sides, 1, false, PI / 2, PI), color, x, y + h, z + 0.03, { rx: PI / 2 });
}

/** A flame tree in flower, or any tree in the colours given. */
export function crown(kit: Kit, d: Dice, x: number, z: number, tall: number, leaves: readonly string[], lite: boolean, wide = 1) {
  kit.line(v(x, 0, z), v(x + d.between(-0.2, 0.2), tall * 0.66, z), 0.15, C.trunk, 6);
  const lumps = lite ? 5 : 8;
  for (let i = 0; i < lumps; i++) {
    const a = i * 0.9 + d.roll();
    const r = i ? d.between(0.8, 1.5) * wide : 0;
    kit.add(new THREE.IcosahedronGeometry(d.between(0.85, 1.25), lite ? 0 : 1), leaves[i % leaves.length], x + cos(a) * r, tall * 0.82 + d.between(-0.25, 0.5), z + sin(a) * r, { sy: 0.62, sx: wide, sz: wide });
  }
}

export function palm(kit: Kit, d: Dice, x: number, z: number, tall: number, lite: boolean) {
  const lean = d.between(-0.7, 0.7);
  kit.line(v(x, 0, z), v(x + lean * 0.4, tall * 0.5, z), 0.15, C.trunk, 6).line(v(x + lean * 0.4, tall * 0.5, z), v(x + lean, tall, z), 0.11, C.trunk, 6);
  const leaves = lite ? 6 : 9;
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * 2 * PI + d.between(-0.2, 0.2);
    const out = v(x + lean + cos(a) * 1.0, tall + 0.35, z + sin(a) * 1.0);
    const tip = v(x + lean + cos(a) * 2.0, tall - 0.45, z + sin(a) * 2.0);
    kit.line(v(x + lean, tall, z), out, 0.09, C.leaf[i % 3], 3).line(out, tip, 0.06, C.leaf[(i + 1) % 3], 3);
  }
}

/** A big sunshade on a pole, in stripes, with something for sale under it. */
export function shade(kits: Kits, d: Dice, x: number, z: number, wares = true) {
  const { paint, lite } = kits;
  const [a, b] = d.pick(C.awnings);
  const tall = d.between(2.45, 2.75);
  paint.rod(0.03, 0.03, tall, C.pole, x, tall / 2, z, {}, 5);
  for (let i = 0; i < 8; i++) paint.add(new THREE.ConeGeometry(1.25, 0.5, 2, 1, true, (i / 8) * 2 * PI, PI / 4), i % 2 ? a : b, x, tall + 0.1, z);
  if (!wares) return;
  baskets(kits, d, x, z + 0.25, lite ? 2 : 4);
}

const FRUIT = ["#ff9d1c", "#e4402e", "#7fbf3f", "#ffd23f", "#b5479a", "#ff7fa0"];

/** Flat baskets of fruit, on the ground and on crates. */
export function baskets({ paint, lite }: Kits, d: Dice, x: number, z: number, count: number) {
  for (let i = 0; i < count; i++) {
    const bx = x + ((i % 2) - 0.5) * 0.86;
    const bz = z + (Math.floor(i / 2) - 0.3) * 0.72;
    const y = i < 2 ? 0.42 : 0.12;
    const fruit = d.pick(FRUIT);
    if (i < 2) paint.box(0.72, 0.34, 0.62, "#b98a5e", bx, 0.17, bz);
    paint.rod(0.38, 0.28, 0.2, "#c99a5a", bx, y, bz, {}, lite ? 7 : 11);
    if (lite) paint.ball(0.31, fruit, bx, y + 0.1, bz, { sy: 0.55 }, 7);
    else for (let k = 0; k < 9; k++) paint.ball(0.12, fruit, bx + cos(k * 2.4) * 0.075 * Math.sqrt(k) * 1.2, y + 0.2 - k * 0.012, bz + sin(k * 2.4) * 0.075 * Math.sqrt(k) * 1.2, {}, 6);
  }
}

export function bench({ kit }: Kits, x: number, z: number, ry: number) {
  kit.inside(x, 0, z, ry, () => {
    for (const i of [0, 1, 2]) kit.box(1.7, 0.05, 0.13, "#a8683d", 0, 0.46, (i - 1) * 0.16);
    for (const i of [0, 1]) kit.box(1.7, 0.13, 0.04, "#a8683d", 0, 0.66 + i * 0.18, -0.26, { rx: -0.16 });
    for (const side of [-0.7, 0.7]) kit.box(0.07, 0.46, 0.46, C.rail, side, 0.23, 0);
  });
}

/** A silk lantern with its tassel, hanging from y. */
export function lantern(kits: Kits, x: number, y: number, z: number, color: string, size = 1, fat = 1) {
  const { glow, paint, lite } = kits;
  glow.ball(0.26 * size, color, x, y - 0.34 * size, z, { sx: fat, sz: fat, sy: 1.1 }, lite ? 7 : 11);
  paint.rod(0.1 * size, 0.1 * size, 0.06 * size, "#f0b73a", x, y - 0.04 * size, z, {}, 6).rod(0.1 * size, 0.1 * size, 0.06 * size, "#f0b73a", x, y - 0.65 * size, z, {}, 6);
  paint.rod(0.035 * size, 0.06 * size, 0.3 * size, "#e0402f", x, y - 0.83 * size, z, {}, 5);
}

export const SILK = ["#ff5a3c", "#ffb52e", "#ff7fa8", "#ff4a4a", "#ffd76a"] as const;

/** Lanterns on a cord from a to b. */
export function garland(kits: Kits, d: Dice, a: THREE.Vector3, b: THREE.Vector3, count: number, drop: number, size = 1) {
  let last = a;
  for (let i = 1; i <= count + 1; i++) {
    const u = i / (count + 1);
    const p = a.clone().lerp(b, u);
    p.y -= drop * 4 * u * (1 - u);
    kits.paint.line(last, p, 0.014, C.wire, 3);
    if (i <= count) lantern(kits, p.x, p.y, p.z, SILK[(i * 3 + 1) % SILK.length], size * d.between(0.9, 1.15), i % 3 ? 1 : 1.25);
    last = p;
  }
}

function railing(kit: Kit, from: number, to: number, z: number, y: number, tall: number, color: string, step: number) {
  kit.box(to - from, 0.06, 0.06, color, (from + to) / 2, y + tall, z);
  kit.box(to - from, 0.05, 0.05, color, (from + to) / 2, y + tall * 0.2, z);
  for (let x = from; x <= to + 0.01; x += step) kit.box(0.04, tall, 0.04, color, x, y + tall / 2, z);
}

/* ------------------------------------------------------------------ the buildings */

/** The avenue's cinema: a coral front with a fin, bulbs all round the canopy. The poster hangs separately. */
export const CINEMA = { poster: { w: 6.4, h: 3.4, y: 6.6, z: 0.36 }, name: { w: 1.15, h: 4.6, y: 9.1, z: 1.2 } };
export function cinema(kits: Kits, w: number) {
  const { paint, glow, lite } = kits;
  const tall = 10.4;
  paint.box(w, tall, 9, "#e8735a", 0, tall / 2, -4.5);
  paint.box(w + 0.1, 0.3, 9.1, C.trim, 0, tall + 0.1, -4.5);
  for (const x of [-w / 2 + 0.5, w / 2 - 0.5]) paint.box(0.7, tall + 1, 0.5, C.trim, x, (tall + 1) / 2, 0.1);
  for (let i = 0; i < 3; i++) paint.box(w - 1.6, 0.1, 0.12, C.trim, 0, 8.75 + i * 0.4, 0.05);
  paint.box(6.8, 3.8, 0.24, "#8a2f3a", 0, 6.6, 0.18);
  // the way in
  paint.box(w - 2.2, 3.0, 0.08, C.dark, 0, 1.6, 0.04);
  for (let i = 0; i < 4; i++) glow.box(1.4, 2.3, 0.06, C.lampLit, (i - 1.5) * 1.95, 1.4, 0.1);
  for (let i = 0; i < 3; i++) paint.box(w - 2 + i * 0.1, 0.14, 0.5, C.kerb, 0, 0.07 + (2 - i) * 0.12, 0.3 + i * 0.3);
  // the canopy and its bulbs
  paint.box(w - 0.6, 0.5, 2.7, "#c23a4a", 0, 3.95, 1.35);
  paint.box(w - 0.5, 0.08, 2.8, C.trim, 0, 4.22, 1.35);
  const bulbs = lite ? 9 : 17;
  for (let i = 0; i < bulbs; i++) glow.ball(0.09, "#fff1b8", (i / (bulbs - 1) - 0.5) * (w - 1), 3.95, 2.74, {}, 6);
  // the fin, out over the pavement
  paint.box(0.34, 5.2, 1.5, "#c23a4a", w / 2 - 0.9, 9.1, 1.0);
  for (let i = 0; i < (lite ? 5 : 10); i++) glow.ball(0.08, "#fff1b8", w / 2 - 0.9, 6.7 + i * (lite ? 1.1 : 0.53), 1.8, {}, 5);
}

/** The market hall: yellow arches, a long clay roof, a gable with the name on it. */
export const MARKET = { name: { w: 4.6, h: 1.5, y: 6.45, z: 1.0 } };
export function market(kits: Kits, d: Dice, w: number) {
  const { paint, glow, lite } = kits;
  const wall = "#f7c23c";
  const tall = 4.9;
  paint.box(w, tall, 9, wall, 0, tall / 2, -4.5);
  paint.box(w + 0.2, 0.25, 0.3, C.trim, 0, tall, 0.05);
  paint.box(w + 0.05, 0.7, 0.12, "#c9862a", 0, 0.35, 0.02);
  paint.profile([[0.9, tall], [-4.5, tall + 2.5], [-9.6, tall], [-9.6, tall - 0.12], [0.9, tall - 0.12]], w + 0.8, "#c8593a", 0, 0);
  for (let i = 0; i < (lite ? 8 : 22); i++) paint.box(0.09, 0.07, 5.95, "#e07a52", ((i + 0.5) / (lite ? 8 : 22) - 0.5) * w, tall + 1.28, -1.8, { rx: 0.434 });
  const arches = round(w / 2.9);
  for (let i = 0; i < arches; i++) {
    const x = ((i + 0.5) / arches - 0.5) * w;
    if (Math.abs(x) < 2.6) continue;
    arch(paint, x, 0, 0.06, 1.8, 2.3, "#4a2f2a", C.trim, lite ? 7 : 12);
    glow.box(1.1, 0.08, 0.05, C.lampLit, x, 2.5, 0.16);
    if (!lite) paint.box(1.2, 0.5, 0.1, "#6fae93", x, 4.05, 0.05);
  }
  // the gable over the way in
  paint.box(5.6, 6.2, 1.2, wall, 0, 3.1, 0.3);
  paint.inside(0, 7.4, 0.3, PI / 2, () => paint.profile([[-3.2, 0], [0, 1.6], [3.2, 0]], 1.5, "#c8593a", 0, 0).profile([[-2.3, 0.02], [0, 1.15], [2.3, 0.02]], 1.56, wall, 0, 0));
  paint.box(5.6, 1.9, 1.2, wall, 0, 6.5, 0.3);
  arch(paint, 0, 0, 0.92, 3.0, 2.9, "#3b2623", C.trim, lite ? 9 : 16);
  glow.box(1.9, 0.1, 0.05, C.lampLit, 0, 3.0, 1.02);
  // shades and baskets all along the pavement in front
  const shades = round(w / 3.1);
  for (let i = 0; i < shades; i++) {
    const x = ((i + 0.5) / shades - 0.5) * w;
    if (Math.abs(x) > 2) shade(kits, d, x + d.between(-0.2, 0.2), 2.15 + (i % 2) * 0.35);
  }
}

/** The old crossroads' gallery: wooden doors behind red posts, a low tiled roof. */
export function arcade(kits: Kits, d: Dice, w: number) {
  const { kit, paint, glow, lite } = kits;
  paint.box(w, 3.4, 7, "#e2a43a", 0, 1.7, -4.4);
  paint.profile([[2.0, 3.0], [-3.8, 5.6], [-8.4, 3.4], [-8.4, 3.28], [2.0, 2.88]], w + 0.5, "#8a4a35", 0, 0);
  for (let i = 0; i < (lite ? 7 : 26); i++) paint.box(0.1, 0.08, 6.4, "#a65f45", ((i + 0.5) / (lite ? 7 : 26) - 0.5) * w, 4.36, -0.88, { rx: 0.421 });
  paint.box(w + 0.7, 0.22, 0.3, "#6a3628", 0, 5.66, -3.8);
  for (const side of [-1, 1]) paint.box(0.18, 0.5, 0.5, "#6a3628", side * (w / 2 + 0.3), 5.9, -3.8, { rx: 0.6 });
  const bays = round(w / 2.5);
  for (let i = 0; i <= bays; i++) paint.rod(0.12, 0.14, 2.9, "#b2342a", (i / bays - 0.5) * (w - 0.4), 1.45, 1.5, {}, 7).box(0.4, 0.18, 0.4, C.kerb, (i / bays - 0.5) * (w - 0.4), 0.09, 1.5);
  for (let i = 0; i < bays; i++) {
    const x = ((i + 0.5) / bays - 0.5) * (w - 0.4);
    kit.box(1.9, 2.5, 0.08, "#6e4028", x, 1.25, -0.86);
    for (const k of lite ? [0] : [-0.62, 0, 0.62]) glow.box(lite ? 1.4 : 0.42, 1.1, 0.05, "#ffcf7a", x + k, 1.75, -0.8);
    lantern(kits, x, 2.85, 1.35, SILK[i % SILK.length], 1.05);
    if (i % 2 === 0) kit.rod(0.16, 0.19, 0.4, C.stool[i % 3], x + d.between(-0.4, 0.4), 0.2, 0.6, {}, 7);
  }
}

/** The plaza's theatre: steps, columns, a green dome. */
export function theatre(kits: Kits, w: number) {
  const { paint, glow, lite } = kits;
  const wall = "#f2a58c";
  paint.box(w, 7.4, 10, wall, 0, 3.7, -7.5);
  paint.box(w + 0.4, 0.45, 10.4, C.trim, 0, 7.5, -7.5);
  // both ends face the plaza or the street behind: tall windows there too
  for (const side of [-1, 1]) {
    paint.inside(side * (w / 2 + 0.02), 0, -7.4, (side * PI) / 2, () => {
      for (let i = 0; i < 3; i++) {
        arch(paint, (i - 1) * 3.1, 1.2, 0, 1.5, 2.2, "#5f8f8a", C.trim, lite ? 7 : 12);
        paint.box(1.4, 1.5, 0.1, "#5f8f8a", (i - 1) * 3.1, 6.3, 0.03).box(1.8, 0.14, 0.16, C.trim, (i - 1) * 3.1, 5.45, 0.05);
      }
      paint.box(10.7, 0.8, 0.12, C.trim, 0, 0.4, 0);
    });
  }
  for (const side of [-1, 1]) paint.box(3.4, 8.6, 10.6, wall, side * (w / 2 - 1.7), 4.3, -7.4).box(3.8, 0.4, 11, C.trim, side * (w / 2 - 1.7), 8.7, -7.4);
  const bays = 5;
  const between = (w - 7) / bays;
  for (let i = 0; i < bays; i++) {
    const x = (i - (bays - 1) / 2) * between;
    arch(paint, x, 0.6, -2.46, between * 0.55, 2.3, "#5b4038", C.trim, lite ? 7 : 12);
    glow.box(between * 0.4, 1.5, 0.05, C.lampLit, x, 1.6, -2.36);
    paint.box(between * 0.5, 1.4, 0.1, "#5f8f8a", x, 5.7, -2.45);
  }
  for (let i = 0; i <= bays; i++) paint.rod(0.27, 0.32, 4.4, C.trim, (i - bays / 2) * between, 2.9, -1.2, {}, lite ? 7 : 12);
  paint.box(w - 6.2, 0.5, 2.0, C.trim, 0, 5.2, -1.6);
  for (let i = 0; i < 4; i++) paint.box(w - 6 + i * 0.3, 0.15, 0.5 + 0.02, C.kerb, 0, 0.075 + (3 - i) * 0.15, -0.9 + i * 0.4);
  paint.box(w - 6, 0.6, 2.4, C.kerb, 0, 0.3, -2);
  // the dome
  paint.rod(3.1, 3.3, 1.7, wall, 0, 8.4, -7, {}, lite ? 12 : 22);
  paint.add(new THREE.SphereGeometry(3.15, lite ? 12 : 22, lite ? 5 : 9, 0, 2 * PI, 0, PI / 2), "#5fa596", 0, 9.2, -7);
  paint.rod(0.05, 0.3, 1.5, "#f0b73a", 0, 12.9, -7, {}, 6);
}

/** Lawn, beds in flower, a path with benches. */
export function garden(kits: Kits, d: Dice, w: number) {
  const { kit, paint, lite } = kits;
  kit.box(w, 0.1, 13, C.grass, 0, 0.05, -6.5);
  kit.box(w, 0.22, 0.24, C.kerb, 0, 0.11, 0);
  paint.box(2.2, 0.04, 13, "#d9c49a", 0, 0.11, -6.5);
  for (const side of [-1, 1]) {
    for (let i = 0; i < (lite ? 7 : 16); i++) {
      const x = side * (1.7 + (i / (lite ? 7 : 16)) * (w / 2 - 2));
      paint.ball(lite ? 0.36 : 0.24, C.flower[i % 3], x, 0.24, -0.6 - (i % 2) * 0.42, { sy: 0.8 }, 6);
      if (!lite) paint.ball(0.24, C.flower[(i + 1) % 3], x, 0.24, -1.5, { sy: 0.8 }, 6);
    }
    bench(kits, side * 3.2, -2.9, 0);
    for (let i = 0; i < 3; i++) crown(paint, d, side * (2.6 + i * 2.4), -5 - i * 1.7, d.between(4.6, 6), i % 2 ? ["#f2a3b8", "#ffc4d2", "#e8839f"] : [C.leaf[0], C.leaf[1], C.leaf[3]], lite, 1.1);
  }
}

/** The school: a low wall with a gate, a yard under flame trees, two long yellow floors behind. */
export const SCHOOL = { name: { w: 4.6, h: 0.95, y: 3.55, z: 0.2 }, gate: 2.1, pole: { x: 5.4, z: -5.2, h: 8.2 } };
export function school(kits: Kits, d: Dice, w: number, gate: boolean) {
  const { paint, glow, kit, lite } = kits;
  const wall = "#f6cf5a";
  const spans: [number, number][] = gate ? [[-w / 2, -SCHOOL.gate], [SCHOOL.gate, w / 2]] : [[-w / 2, w / 2]];
  for (const [a, b] of spans) {
    paint.box(b - a, 0.95, 0.24, wall, (a + b) / 2, 0.48, 0);
    paint.box(b - a, 0.1, 0.34, C.trim, (a + b) / 2, 0.98, 0);
    railing(paint, a, b, 0, 1.0, 0.85, "#2f7d6b", lite ? 1.6 : 0.36);
    for (let x = a; x <= b + 0.01; x += (b - a) / Math.max(1, round((b - a) / 4))) paint.box(0.42, 2.1, 0.42, wall, x, 1.05, 0).box(0.54, 0.12, 0.54, C.trim, x, 2.14, 0);
  }
  kit.box(w, 0.04, 9, "#d8b483", 0, 0.03, -4.6);
  for (let i = 0; i < 3; i++) crown(paint, d, (i - 1) * w * 0.33 + d.between(-0.6, 0.6) + (gate && i === 1 ? -4.2 : 0), -2.6 - (i % 2) * 0.8, d.between(4.9, 5.9), ["#e2452c", "#f2643a", "#d8352a", "#6d9a3e"], lite, 1.35);
  if (!gate) return;
  for (const side of [-1, 1]) paint.box(0.6, 4.1, 0.6, "#e06a3f", side * SCHOOL.gate, 2.05, 0).box(0.76, 0.16, 0.76, C.trim, side * SCHOOL.gate, 4.15, 0);
  paint.box(SCHOOL.gate * 2 + 1.2, 1.15, 0.3, "#c4392c", 0, 3.55, 0);
  // the two leaves of the gate stand open
  for (const side of [-1, 1]) paint.inside(side * (SCHOOL.gate - 0.3), 0, -0.2, side * 1.25, () => railing(paint, side < 0 ? 0 : -1.6, side < 0 ? 1.6 : 0, 0, 0.1, 1.9, "#2f7d6b", lite ? 0.4 : 0.2));
  const tall = 7;
  const long = w * 0.94;
  paint.box(long, tall, 5, wall, 0, tall / 2, -12);
  paint.profile([[-8.7, tall], [-12, tall + 1.7], [-15.2, tall], [-15.2, tall - 0.1], [-8.7, tall - 0.1]], long + 0.6, "#c0503a", 0, 0);
  for (const y of [0.05, 3.5]) {
    paint.box(long, 0.16, 1.5, C.trim, 0, y + 0.08, -8.9);
    const doors = round(long / 2.6);
    for (let i = 0; i < doors; i++) {
      const x = ((i + 0.5) / doors - 0.5) * long;
      paint.box(0.85, 2.1, 0.06, "#2f7d6b", x - 0.55, y + 1.2, -9.47);
      (i % 3 ? kit : glow).box(0.9, 1.1, 0.06, i % 3 ? C.glassPane : C.lampLit, x + 0.6, y + 1.65, -9.47);
      paint.box(0.24, 3.3, 0.24, C.trim, x + 1.3, y + 1.75, -8.3);
    }
    if (y > 1) railing(paint, -long / 2, long / 2, -8.2, y + 0.1, 0.9, C.trim, lite ? 1.6 : 0.42);
  }
  const { x, z, h } = SCHOOL.pole;
  paint.rod(0.05, 0.07, h, C.steel, x, h / 2, z, {}, 6).ball(0.12, "#f0b73a", x, h, z, {}, 6).box(1.2, 0.3, 1.2, C.kerb, x, 0.15, z);
}

/** The hospital: white, long windows, a red cross that shines. */
export const HOSPITAL = { name: { w: 6.4, h: 1.1, y: 14.2, z: -3.25 }, way: { w: 3.3, h: 0.7, y: 3.62, z: 1.24 } };
export function hospital(kits: Kits, d: Dice, w: number, deep: number) {
  const { paint, glow, kit, lite } = kits;
  const white = "#f2f5ef";
  const band = "#6fb0b8";
  const floors = 4;
  const [back, tall] = [-3.4, floors * 3.3];
  paint.box(w - 1.6, tall, deep, white, 0, tall / 2, back - deep / 2);
  for (let f = 0; f < floors; f++) {
    const y = f * 3.3 + 1.95;
    for (const side of [0, -1, 1]) {
      // the front, then both ends
      const long = side ? deep : w - 1.6;
      const panes = round(long / 1.9);
      const put = (along: number, wide: number, high: number, out: number, color: string, lit = false) =>
        side
          ? (lit ? glow : paint).box(0.1, high, wide, color, side * ((w - 1.6) / 2 + out), y, back - deep / 2 + along)
          : (lit ? glow : paint).box(wide, high, 0.1, color, along, y, back + out);
      put(0, long * 0.97, 1.5, 0, band);
      for (let i = 0; i < panes; i++) put(((i + 0.5) / panes - 0.5) * long * 0.96, 1.25, 1.2, 0.04, (i * 7 + f * 3) % 5 === 0 ? C.lampLit : "#3f6472", (i * 7 + f * 3) % 5 === 0);
    }
    paint.box(w - 1.3, 0.16, deep + 0.4, C.white, 0, f * 3.3 + 3.25, back - deep / 2);
  }
  paint.box(7.4, 2.1, 0.5, white, 0, tall + 1.0, back + 0.1);
  // the cross, on the roof
  paint.box(3.1, 3.1, 0.3, C.white, w / 2 - 3.2, tall + 1.7, back - 0.4);
  glow.box(2.3, 0.78, 0.34, "#f0372c", w / 2 - 3.2, tall + 1.7, back - 0.36).box(0.78, 2.3, 0.34, "#f0372c", w / 2 - 3.2, tall + 1.7, back - 0.36);
  // the way in for whoever comes by ambulance
  paint.box(6.2, 0.36, 4.7, "#d9352c", 0, 3.6, -1.15).box(6.3, 0.1, 4.8, C.white, 0, 3.84, -1.15);
  for (const x of [-2.8, 2.8]) paint.rod(0.13, 0.13, 3.5, C.white, x, 1.75, 0.8, {}, 7);
  glow.box(4.2, 2.6, 0.06, "#d8f3f0", 0, 1.35, back + 0.09);
  for (const x of [-1.05, 0, 1.05]) paint.box(0.08, 2.6, 0.1, C.white, x, 1.35, back + 0.12);
  // the wall along the street, open where the ramp is
  for (const side of [-1, 1]) {
    const [a, b] = side < 0 ? [-w / 2, -3.8] : [3.8, w / 2];
    paint.box(b - a, 1.15, 0.22, white, (a + b) / 2, 0.57, 0).box(b - a, 0.16, 0.3, band, (a + b) / 2, 1.2, 0);
    for (let i = 0; i < 2; i++) crown(kit, d, a + (b - a) * (0.3 + 0.45 * i), -1.7, d.between(3.6, 4.6), [C.leaf[0], C.leaf[2], C.leaf[1]], lite, 0.8);
  }
}

/** Open water behind a railing, boats on it, palms and far roofs on the other bank. `far` metres across. */
export function canal(kits: Kits, d: Dice, w: number, far: number) {
  const { kit, paint, lite } = kits;
  const top = 0.06;
  paint.box(w, 0.06, far, "#3f9fae", 0, 0, -far / 2);
  for (let i = 0; i < (lite ? 24 : 70); i++) {
    paint.box(d.between(1.2, 4.5), 0.012, d.between(0.06, 0.16), i % 3 ? "#7fd0d2" : "#ffdf9e", d.between(-w / 2 + 3, w / 2 - 3), top - 0.024, -d.between(1.4, far - 3));
  }
  paint.box(w, 0.42, 0.5, C.kerb, 0, 0.2, 0);
  for (let x = -w / 2; x <= w / 2; x += 2.6) paint.box(0.26, 1.0, 0.26, C.trim, x, 0.86, 0).ball(0.15, C.trim, x, 1.42, 0, {}, 6);
  for (const y of [0.78, 1.14]) paint.box(w, 0.07, 0.07, C.rail, 0, y, 0);
  // the far bank
  kit.box(w, 0.9, 1.2, C.kerb, 0, 0.4, -far);
  for (let x = -w / 2; x < w / 2; ) {
    const wide = d.between(4, 9);
    const high = d.between(3, 9);
    kit.box(wide - 0.3, high, 6, d.pick(C.walls), x + wide / 2, high / 2, -far - 5);
    kit.profile([[-far - 1.6, high], [-far - 5, high + 1.5], [-far - 8.4, high]], wide, C.roof, x + wide / 2, 0);
    if (d.chance(0.6)) palm(kit, d, x + wide / 2, -far + 0.8, d.between(4.5, 7), lite);
    x += wide;
  }
}

/** A long wooden boat with a round roof of woven leaf, pointing along x. */
export function boat(kit: Kit, long: number, color: string) {
  const half = long / 2;
  kit.profile([[-0.7, 0.42], [-0.45, -0.05], [0.45, -0.05], [0.7, 0.42], [0.6, 0.46], [-0.6, 0.46]], long * 0.7, color, 0, 0);
  for (const side of [-1, 1]) kit.add(new THREE.ConeGeometry(0.62, long * 0.2, 4), color, side * half * 0.88, 0.3, 0, { rz: (-side * PI) / 2 + side * 0.18, sz: 1, sx: 0.55 });
  kit.add(new THREE.CylinderGeometry(0.66, 0.66, long * 0.34, 10, 1, true, 0, PI), "#c9a25c", -long * 0.06, 0.42, 0, { rz: PI / 2 });
  kit.box(long * 0.3, 0.06, 0.12, "#ffe9b0", half * 0.5, 0.5, 0);
}

/** A cart that sells filled bread: a glass case, a striped roof, loaves in the window. */
export function breadCart(kits: Kits) {
  const { paint, glow, lite } = kits;
  paint.box(1.5, 0.72, 0.68, "#ffb52e", 0, 0.72, 0).box(1.56, 0.06, 0.74, C.white, 0, 1.1, 0);
  for (const x of [-0.5, 0.5]) paint.rod(0.24, 0.24, 0.07, C.tyre, x, 0.24, 0.36, { rx: PI / 2 }, 12);
  paint.box(1.4, 0.06, 0.6, C.white, 0, 1.78, 0);
  for (const x of [-0.68, 0.68]) for (const z of [-0.28, 0.28]) paint.box(0.05, 0.65, 0.05, C.white, x, 1.45, z);
  glow.box(1.24, 0.5, 0.04, "#ffe2a0", 0, 1.42, -0.24);
  const loaves = lite ? 5 : 11;
  for (let i = 0; i < loaves; i++) paint.ball(0.09, i % 2 ? "#e2983e" : "#cf7f2c", (i / (loaves - 1) - 0.5) * 1.12, 1.23 + (i % 2) * 0.13, 0.08, { sz: 2.1 }, 7);
  for (let i = 0; i < 8; i++) paint.box(0.24, 0.05, 1.3, i % 2 ? "#d8432f" : "#fff1d6", (i - 3.5) * 0.24, 2.36, 0.1, { rx: 0.2 });
  for (const x of [-0.85, 0.85]) paint.rod(0.02, 0.02, 1.2, C.pole, x, 1.75, 0, {}, 5);
}
