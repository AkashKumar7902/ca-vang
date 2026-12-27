// The driving school's yard: a wall with a gate, a shed, and the whole ward painted on the ground, as
// driving schools paint their practice roads. The taxi sleeps here, facing the board, the gate and the
// first street. The middle of the board is the origin; metres; north (the gate) is -z.
import * as THREE from "three";
import { LAP, type PlaceId } from "../../../../lib/drive/world/lap";
import { dice, Kit } from "../kit";
import { C, makeSky, type Look } from "../look";
import { crown, inside, bench, type Kits } from "./bricks";
import { board, free, words } from "./letters";

const { PI, sin, cos } = Math;

/** Half the yard, wall to wall, and half the painted square. */
const [WIDE, NORTH, SOUTH, HALF] = [15.5, -14, 17, 7.5];
const GATE = 3.4;

export const YARD = {
  /** Where the taxi stands for the night: the middle of the car, turned `ry` about the upright axis. */
  stand: { x: 0, z: 12.2, ry: 0 },
  /** Through here it leaves, straight ahead. */
  gate: { x: 0, z: NORTH, half: GATE },
  /** Metres of street drawn beyond the gate. */
  road: 60,
  /** For the picture from above: the camera hangs over `look`, north up. `half`: what must be in it, metres each way. */
  above: { look: [0, 0.6] as const, half: [8.6, 9.6] as const },
} as const;

/** Where a place of the ward lies on the painted board. */
export function onBoard(place: PlaceId): { x: number; z: number } {
  const [x, y] = LAP.find((leg) => leg.place === place)!.at;
  return { x: (x - 0.5) * 2 * HALF, z: (y - 0.5) * 2 * HALF };
}

/** How high over the ground the camera hangs so that the board fills a picture of this shape. */
export function aboveHeight(fov: number, aspect: number): number {
  const tan = Math.tan((fov * PI) / 360);
  const [x, z] = YARD.above.half;
  return Math.max(z / tan, x / (tan * aspect));
}

export interface Yard {
  node: THREE.Group;
  dispose(): void;
}

export function buildYard(look: Look): Yard {
  const { lite } = look;
  const d = dice(83);
  const kits: Kits = { kit: new Kit(), paint: new Kit(), glow: new Kit(), lite };
  const { kit, paint, glow } = kits;
  const node = new THREE.Group();
  const boards: ReturnType<typeof board>[] = [];
  const hang = (w: number, h: number, x: number, y: number, z: number, ry: number, draw: Parameters<typeof board>[2]) => {
    const mesh = board(w, h, draw);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    boards.push(mesh);
    node.add(mesh);
    return mesh;
  };

  /* the ground: swept concrete, slab by slab */
  kit.box(260, 0.1, 260, C.walk, 0, -0.12, 0);
  for (let x = -WIDE; x < WIDE - 1; x += 6.2) for (let z = NORTH; z < SOUTH - 1; z += 6.2) kit.box(6.14, 0.06, 6.14, d.pick(["#c8b797", "#c2b08f", "#cdbd9e"]), x + 3.1, -0.035, z + 3.1);
  const map = hang(2 * HALF, 2 * HALF, 0, 0.012, 0, 0, ward);
  map.rotation.set(-PI / 2, 0, 0);

  /* the wall, and the gate with its name */
  const wall = (x: number, z: number, long: number, ry: number) =>
    kit.inside(x, 0, z, ry, () => {
      kit.box(long, 2.1, 0.2, "#f0c257", 0, 1.05, 0).box(long, 0.5, 0.24, "#c9883a", 0, 0.25, 0).box(long + 0.1, 0.12, 0.34, C.trim, 0, 2.14, 0);
      for (let s = -long / 2; s <= long / 2 + 0.01; s += long / Math.max(1, Math.round(long / 3.4))) kit.box(0.36, 2.4, 0.36, "#e6b04a", s, 1.2, 0);
    });
  const side = WIDE - GATE;
  for (const s of [-1, 1]) {
    wall(s * (GATE + side / 2), NORTH, side, 0);
    wall(s * WIDE, (NORTH + SOUTH) / 2, SOUTH - NORTH, PI / 2);
    paint.box(0.62, 4.5, 0.62, "#c4472e", s * (GATE + 0.25), 2.25, NORTH).box(0.86, 0.16, 0.86, C.trim, s * (GATE + 0.25), 4.56, NORTH);
    glow.ball(0.2, C.lampLit, s * (GATE + 0.25), 4.86, NORTH, {}, 8);
    // the leaves of the gate stand open, against the wall inside
    paint.inside(s * (GATE + 0.1), 0, NORTH + 0.3, s > 0 ? -0.32 : PI + 0.32, () => {
      for (const y of [0.25, 1.75]) paint.box(3.0, 0.08, 0.06, "#2f7d6b", 1.5, y, 0);
      for (let i = 0; i <= (lite ? 6 : 11); i++) paint.box(0.05, 1.7, 0.05, "#2f7d6b", (i / (lite ? 6 : 11)) * 3, 1.0, 0);
    });
  }
  wall(0, SOUTH, WIDE * 2, 0);
  paint.box(2 * GATE + 1.1, 1.0, 0.24, "#1f7a66", 0, 5.0 - 0.7, NORTH).box(2 * GATE + 1.4, 0.12, 0.4, C.trim, 0, 4.86, NORTH);
  for (const s of [1, -1]) hang(6.4, 0.8, 0, 4.3, NORTH + 0.14 * s, s > 0 ? 0 : PI, words("DẠY LÁI XE", { ground: "#1f7a66", ink: "#fff4dd" }));

  /* the shed along the east wall: a tin roof on posts, workbench, tyres, models of signs */
  const shed = { x: WIDE - 2.7, from: -6.5, to: 9.5 };
  const [mid, long] = [(shed.from + shed.to) / 2, shed.to - shed.from];
  inside(kits, shed.x, 0, mid, -PI / 2, () => {
    kit.box(long, 2.9, 0.16, "#8fb7a8", 0, 1.45, -2.35).box(long, 0.05, 4.8, "#b3a58c", 0, 0.03, 0);
    paint.profile([[-2.7, 3.0], [2.7, 3.7], [2.7, 3.78], [-2.7, 3.08]], long + 0.6, "#4f8f9c", 0, 0);
    const ribs = lite ? 12 : 34;
    for (let i = 0; i < ribs; i++) paint.box(0.09, 0.07, 5.42, i % 2 ? "#5c9fab" : "#437f8c", ((i + 0.5) / ribs - 0.5) * (long + 0.6), 3.44, 0, { rx: -0.129 });
    for (let i = 0; i < 5; i++) kit.rod(0.07, 0.07, 3.6, C.steel, (i / 4 - 0.5) * (long - 0.3), 1.8, 2.2, {}, 7);
    // workbench and what lies on it
    kit.box(3.6, 0.1, 0.9, "#8a5a38", -4.6, 0.92, -1.7);
    for (const x of [-6.2, -3.0]) kit.box(0.1, 0.9, 0.8, "#6e4630", x, 0.45, -1.7);
    paint.box(0.6, 0.34, 0.34, "#d8432f", -5.4, 1.14, -1.7).box(0.4, 0.06, 0.06, C.steel, -5.4, 1.36, -1.7).rod(0.12, 0.14, 0.32, "#2f73d8", -4.3, 1.13, -1.75);
    // tyres, in piles
    for (const [x, n] of [[-1.6, 4], [-0.8, 3], [-1.2, 2]] as const) for (let i = 0; i < n; i++) kit.add(new THREE.TorusGeometry(0.27, 0.11, lite ? 5 : 7, lite ? 9 : 14), C.tyre, x + d.between(-0.04, 0.04), 0.14 + i * 0.21, x === -1.2 ? -1.0 : -1.75, { rx: PI / 2 });
    // the models learners are quizzed with, in a rack: shapes only
    kit.box(4.6, 0.08, 0.1, "#6e4630", 3.4, 2.5, -2.2);
    paint.rod(0.42, 0.42, 0.05, "#d8262c", 1.7, 1.85, -2.18, { rx: PI / 2 }, 22).box(0.58, 0.13, 0.03, C.white, 1.7, 1.85, -2.14);
    paint.rod(0.42, 0.42, 0.05, "#1f5fbf", 2.8, 1.85, -2.18, { rx: PI / 2 }, 22).box(0.12, 0.42, 0.03, C.white, 2.8, 1.8, -2.14).add(new THREE.ConeGeometry(0.2, 0.24, 3), C.white, 2.8, 2.06, -2.14, { sz: 0.1 });
    paint.add(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 3), "#d8262c", 3.95, 1.78, -2.18, { rx: PI / 2 }).add(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 3), "#ffd23f", 3.95, 1.78, -2.15, { rx: PI / 2 });
paint.rod(0.42, 0.42, 0.05, "#1f5fbf", 5.1, 1.85, -2.18, { rx: PI / 2 }, 22).box(0.42, 0.12, 0.03, C.white, 5.05, 1.85, -2.14).add(new THREE.ConeGeometry(0.2, 0.24, 3), C.white, 5.31, 1.85, -2.14, { rz: -PI / 2, sz: 0.1 });
    for (const x of [-4.5, 3.5]) glow.box(1.5, 0.07, 0.14, C.lampLit, x, 2.98, 0);
  });

  /* practice cones by the board, two trees, a bench, lamps, a hose */
  const cone = (x: number, z: number) => paint.rod(0.03, 0.17, 0.58, "#ff6a1f", x, 0.31, z, {}, 9).rod(0.085, 0.12, 0.14, C.white, x, 0.36, z, {}, 9).box(0.42, 0.04, 0.42, "#e0531a", x, 0.03, z);
  for (const x of [-1, 1]) {
    for (let i = 0; i < 4; i++) cone(x * 9.1, -6 + i * 3.6);
    cone(x * 1.75, 9.1);
  }
  for (const [x, z, tall] of [[-13, 11.4, 6.4], [-13.2, -9.6, 5.8], [10.6, 14.6, 5.6]]) {
    kit.rod(1.0, 1.1, 0.34, C.kerb, x, 0.17, z, {}, 14);
    crown(paint, d, x, z, tall, z === 11.4 ? ["#f0552f", "#ff6f3c", "#4f8f3f"] : ["#4f8f3f", "#6ca345", "#3f7f45"], lite, 1.15);
  }
  bench(kits, -13, 7.6, PI / 2);
  bench(kits, -13, 4.6, PI / 2);
  for (const x of [-10.8, 10.2]) {
    kit.rod(0.06, 0.1, 6, C.casing, x, 3, NORTH + 1, {}, 7).box(0.9, 0.12, 0.3, C.casing, x * 0.965, 6, NORTH + 1);
    glow.box(0.7, 0.05, 0.22, C.lampLit, x * 0.965, 5.92, NORTH + 1);
  }
  for (let i = 0; i < (lite ? 5 : 11); i++) {
    const [x, z] = [-14.6, -5.5 + i * (lite ? 1.8 : 0.82)];
    paint.rod(0.24, 0.18, 0.36, C.pot, x, 0.18, z, {}, 8).ball(0.32, d.pick(C.leaf), x, 0.58, z, { sy: 0.8 }, 6).ball(0.1, d.pick(C.flower), x + 0.18, 0.78, z, {}, 5);
  }

  /* the street beyond the gate, and roofs over the wall on the other sides */
  const lane = 70 * 0.045;
  kit.box(2 * lane, 0.06, YARD.road + 60, C.road, 0, -0.03, NORTH - (YARD.road + 60) / 2 - 0.2);
  for (const s of [-1, 1]) {
    kit.box(0.22, 0.18, YARD.road + 58, C.kerb, s * (lane + 0.12), 0.05, NORTH - (YARD.road + 60) / 2 - 1.2);
    paint.box(0.1, 0.02, YARD.road + 58, C.paint, s * (lane - 0.35), 0.012, NORTH - (YARD.road + 60) / 2 - 1.2);
    for (let z = NORTH - 3; z > NORTH - YARD.road - 40; ) {
      const w = d.between(4, 6);
      facade(s * 8.46, z - w / 2, (-s * PI) / 2, w, 6.5 + 3.1 * Math.floor(d.roll() * 3));
      z -= w + 0.05;
    }
    for (let z = NORTH - 6; z > NORTH - (lite ? 40 : 90); z -= d.between(8, 11)) crown(kit, d, s * 4.9, z, d.between(6, 7.4), C.leaf, true);
  }
  for (let z = NORTH - 2; z > NORTH - YARD.road - 50; z -= 3.2) paint.box(0.11, 0.02, 1.6, C.dash, 0, 0.012, z);
  function facade(x: number, z: number, ry: number, w: number, h: number) {
    inside(kits, x, 0, z, ry, () => {
      const color = d.pick(C.walls);
      kit.box(w, h, 8, color, 0, h / 2, -4).box(w + 0.1, 0.24, 0.5, C.trim, 0, h, -0.1).box(w, 0.2, 0.3, C.trim, 0, 3.1, 0.05);
      kit.box(w * 0.84, 2.4, 0.08, C.dark, 0, 1.25, 0.02);
      for (let y = 4.6; y < h - 0.6; y += 3.1) {
        for (const k of [-1, 1]) (d.chance(0.35) ? glow : kit).box(0.9, 1.5, 0.08, d.chance(0.35) ? C.lampLit : C.glassPane, k * w * 0.24, y, 0.03);
      }
      const [a, b] = d.pick(C.awnings);
      for (let i = 0; i < 6; i++) kit.box((w * 0.9) / 6, 0.05, 1.4, i % 2 ? a : b, ((i + 0.5) / 6 - 0.5) * w * 0.9, 2.85, 0.65, { rx: 0.32 });
    });
  }
  for (const s of [-1, 1]) for (let z = NORTH + 3; z < SOUTH + 8; z += 6.2) facade(s * (WIDE + 5), z, (-s * PI) / 2, 6, 6.5 + 3.1 * Math.floor(d.roll() * 2.6));
  for (let x = -WIDE; x < WIDE + 2; x += 6.2) facade(x, SOUTH + 6, PI, 6, 6.5 + 3.1 * Math.floor(d.roll() * 2.6));
  for (const s of [-1, 1]) for (const x of [21, 27.2]) facade(s * x, NORTH - 4, 0, 6, 6.5 + 3.1 * Math.floor(d.roll() * 2));

  const towers = new Kit();
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 2 * PI + d.between(-0.08, 0.08);
    const [r, h] = [d.between(170, 240), d.between(18, 62)];
    if (Math.abs(sin(a)) < 0.1 && cos(a) > 0) continue; // down the street there is only sky
    towers.box(d.between(10, 22), h, d.between(10, 22), d.pick(C.towers), sin(a) * r, h / 2, -cos(a) * r, { ry: d.between(0, 1.5) });
  }
  for (let i = 0; i < 7; i++) for (let k = 0; k < 4; k++) towers.ball(d.between(9, 15), C.cloud, sin(i * 0.9 + 0.3) * 340 + (k - 1.5) * 15, 100 + (i % 3) * 26, -cos(i * 0.9 + 0.3) * 340, { sy: 0.42 }, 9);
  const far = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const sky = makeSky();
  const meshes = [new THREE.Mesh(quiet(kit.build()), look.solid), new THREE.Mesh(paint.build(), look.solid), new THREE.Mesh(glow.build(true), look.glow), new THREE.Mesh(towers.build(true), far)];
  node.add(...meshes, sky);

  return {
    node,
    dispose() {
      far.dispose();
      for (const mesh of [...meshes, sky]) mesh.geometry.dispose();
      (sky.material as THREE.Material).dispose();
      for (const each of boards) free(each);
    },
  };
}

/** Walls, trees and houses step back towards sand, as they do along the streets, so the board stands out. */
function quiet(geometry: THREE.BufferGeometry) {
  const { color } = geometry.attributes;
  const [c, calm, to] = [new THREE.Color(), new THREE.Color(C.calm), new THREE.Color()];
  for (let i = 0; i < color.count; i++) {
    c.fromBufferAttribute(color, i);
    const light = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;
    c.lerp(to.copy(calm).multiplyScalar(0.25 + light * 1.15), 0.34);
    color.setXYZ(i, c.r, c.g, c.b);
  }
  return geometry;
}

/* ------------------------------------------------------------------ the painted board */

/** The ward as the school paints it: green ground, grey roads, six junctions, each with its own mark. */
function ward(pen: CanvasRenderingContext2D, w: number, h: number) {
  const u = w / 100; // a hundredth of the board
  const at = (place: PlaceId): [number, number] => {
    const { at: spot } = LAP.find((leg) => leg.place === place)!;
    return [spot[0] * w, spot[1] * h];
  };
  const box = (x: number, y: number, bw: number, bh: number, color: string, r = 0) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.roundRect(x - bw / 2, y - bh / 2, bw, bh, r);
    pen.fill();
  };
  const disc = (x: number, y: number, r: number, color: string) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(x, y, r, 0, 2 * PI);
    pen.fill();
  };
  pen.fillStyle = "#1f6b57";
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = "#f6efdd";
  pen.lineWidth = 1.1 * u;
  pen.strokeRect(1.6 * u, 1.6 * u, w - 3.2 * u, h - 3.2 * u);
  pen.fillStyle = "rgba(255,255,255,0.05)";
  for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) if ((i + k) % 2) pen.fillRect((3 + i * 15.7) * u, (3 + k * 15.7) * u, 15.7 * u, 15.7 * u);

  // the canal runs along the last street
  pen.strokeStyle = "#3fa9b5";
  pen.lineWidth = 7 * u;
  pen.beginPath();
  pen.moveTo(24 * u, 74 * u);
  pen.lineTo(74 * u, 74 * u);
  pen.stroke();
  pen.strokeStyle = "rgba(255,255,255,0.55)";
  pen.lineWidth = 0.6 * u;
  for (let i = 0; i < 6; i++) {
    pen.beginPath();
    pen.moveTo((28 + i * 8) * u, (73 + (i % 2) * 2) * u);
    pen.lineTo((32 + i * 8) * u, (73 + (i % 2) * 2) * u);
    pen.stroke();
  }

  // the roads: the loop, and a stub where another street crosses it
  const loop = () => {
    pen.beginPath();
    LAP.forEach(({ at: [x, y] }) => pen.lineTo(x * w, y * h));
    pen.closePath();
  };
  const stubs = () => {
    pen.beginPath();
    for (const place of ["amber", "crossroads", "crossing"] as const) {
      const [x, y] = at(place);
      const across = place === "crossroads" ? [0, 11 * u] : [11 * u, 0];
      pen.moveTo(x - across[0], y - across[1]);
      pen.lineTo(x + across[0], y + across[1]);
    }
    for (const place of ["red_right", "roundabout", "ambulance"] as const) {
      const [x, y] = at(place);
      const [sx, sy] = [x < w / 2 ? -1 : 1, y < h / 2 ? -1 : 1];
      pen.moveTo(x, y);
      pen.lineTo(x + sx * 11 * u, y);
      pen.moveTo(x, y);
      pen.lineTo(x, y + sy * 11 * u);
    }
  };
  pen.lineJoin = "round";
  for (const [wide, color] of [[12.4, "#f6efdd"], [11, "#565a66"]] as const) {
    pen.strokeStyle = color;
    pen.lineWidth = wide * u;
    loop();
    pen.stroke();
    stubs();
    pen.stroke();
  }
  pen.setLineDash([2.6 * u, 2 * u]);
  pen.strokeStyle = "#ffc93c";
  pen.lineWidth = 0.7 * u;
  loop();
  pen.stroke();
  pen.setLineDash([]);

  for (const { place } of LAP) {
    const [x, y] = at(place);
    if (place === "yard") continue;
    if (place !== "roundabout") box(x, y, 10.6 * u, 10.6 * u, "#565a66");
    if (SIGNALS.has(place)) {
      // three lamps in a case, on the corner inside the loop
      const cx = x + (x < w / 2 ? 10.5 : -10.5) * u;
      const cy = y + (y < h * 0.3 ? 12 : -12.5) * u;
      box(cx, cy, 4.6 * u, 11.4 * u, "#23262c", 1.4 * u);
      ["#ff4a3a", "#ffc02f", "#35dd80"].forEach((color, i) => disc(cx, cy + (i - 1) * 3.4 * u, 1.35 * u, color));
    }
  }
  // zebras on the street by the school
  {
    const [x, y] = at("crossing");
    for (const side of [-1, 1]) for (let i = 0; i < 5; i++) box(x + (i - 2) * 2.1 * u, y + side * 7.4 * u, 1.2 * u, 3.4 * u, "#f6efdd");
    // its gate and flag, inside the loop
    box(x - 17 * u, y + 3.4 * u, 11 * u, 6 * u, "#f2b63d", 0.6 * u);
    box(x - 17 * u, y + 0.6 * u, 12.6 * u, 2 * u, "#c9432f", 0.4 * u);
  }
  {
    const [x, y] = at("roundabout");
    disc(x, y, 10.2 * u, "#f6efdd");
    disc(x, y, 9.4 * u, "#565a66");
    disc(x, y, 4.4 * u, "#58a04c");
    for (let i = 0; i < 8; i++) {
      pen.save();
      pen.translate(x, y);
      pen.rotate((i * PI) / 4);
      pen.fillStyle = i % 2 ? "#ffb0c3" : "#ffd0da";
      pen.beginPath();
      pen.ellipse(2.1 * u, 0, 1.9 * u, 0.85 * u, 0, 0, 2 * PI);
      pen.fill();
      pen.restore();
    }
    disc(x, y, 0.9 * u, "#ffd23f");
  }
  {
    // lanterns at the crossroads
    const [x, y] = at("crossroads");
    [-6.5, -2.2, 2.2, 6.5].forEach((dx, i) => {
      disc(x + dx * u, y + (10.6 + (i % 3 ? 1.6 : 0)) * u, 1.9 * u, i % 2 ? "#ffb52e" : "#ff5a3c");
      box(x + dx * u, y + (13.2 + (i % 3 ? 1.6 : 0)) * u, 0.7 * u, 1.8 * u, "#ff5a3c");
    });
  }
  {
    // a cross for the hospital
    const [x, y] = at("ambulance");
    const [cx, cy] = [x - 12 * u, y - 19.5 * u];
    box(cx, cy, 9 * u, 9 * u, "#fbfaf4", 1.4 * u);
    box(cx, cy, 6.4 * u, 2.2 * u, "#e02f2a");
    box(cx, cy, 2.2 * u, 6.4 * u, "#e02f2a");
  }
  {
    // the striped shade of the market
    const [x, y] = at("red_right");
    for (let i = 0; i < 6; i++) {
      pen.fillStyle = i % 2 ? "#fff1d6" : "#f08a24";
      pen.beginPath();
      pen.moveTo(x + 24 * u, y + 13 * u);
      pen.arc(x + 24 * u, y + 13 * u, 4.4 * u, (i * PI) / 3, ((i + 1) * PI) / 3);
      pen.fill();
    }
  }
  {
    // a film reel for the avenue with the cinema
    const [x, y] = at("amber");
    disc(x + 18 * u, y + 2 * u, 4.6 * u, "#c23a4a");
    for (let i = 0; i < 5; i++) disc(x + 18 * u + cos((i * 2 * PI) / 5) * 2.6 * u, y + 2 * u + sin((i * 2 * PI) / 5) * 2.6 * u, 1.05 * u, "#1f6b57");
  }
  {
    // here you are: the yard, a flag of black and white squares
    const [x, y] = at("yard");
    for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) box(x + (i - 2.5) * 1.9 * u, y + (k - 2.5) * 1.9 * u, 1.92 * u, 1.92 * u, (i + k) % 2 ? "#f6efdd" : "#23262c");
  }
  // worn by tyres
  pen.strokeStyle = "rgba(30,30,36,0.16)";
  pen.lineWidth = 2 * u;
  for (const dx of [-6, 6]) {
    pen.beginPath();
    pen.moveTo((50 + dx) * u, h);
    pen.quadraticCurveTo((50 + dx * 1.2) * u, h / 2, (50 + dx) * u, 0);
    pen.stroke();
  }
}
const SIGNALS: ReadonlySet<PlaceId> = new Set<PlaceId>(["amber", "red_right", "crossing"]);
