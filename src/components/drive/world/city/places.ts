// The six places of the ward. `dress` adds to a street what makes it this place and no other: the
// buildings that stand on the plots of plan.ts, what hangs over the road, and what stands on the pavements.
import * as THREE from "three";
import type { SceneId } from "../../../../lib/drive/types";
import { Kit, M } from "../kit";
import { C, type Look } from "../look";
import * as B from "./bricks";
import type { Dice, Kits } from "./bricks";
import { board, cameraSign, free, poster, words } from "./letters";
import { CAST, faces, float, heed, person, reach } from "../people";
import { FRONT, PLANS, type Landmark, type Plot } from "./plan";

export { PLANS, shady, vacant, type Plan } from "./plan";
export type { Kits } from "./bricks";

const { PI, sin, cos, min } = Math;
const KERB = 0.18;

/** How far up the street the cloth hangs, in timeline units. */
const CLOTH_AT = -345;

/**
 * The traffic policeman, in timeline units: on the pavement a little beyond where a fined taxi pulls over, and
 * looking back at it. `from` is where it stands. None where nobody whistles.
 */
const NORTH = { x: 84, y: -430, from: [43, -225] } as const;
const EAST = { x: 402, y: 84, from: [198, 35] } as const;
const OFFICERS: Record<SceneId, readonly (typeof NORTH | typeof EAST)[]> = {
  amber: [NORTH],
  red_right: [NORTH, EAST],
  crossroads: [NORTH],
  roundabout: [NORTH],
  crossing: [EAST],
  ambulance: [],
};
/** Seconds his arm stays up when he has whistled. */
const ARM_UP = 1.2;

/** What moves here goes by this; the rig's own `Now` fits it. */
export interface Beat {
  /** A clock that never stops. */
  life: number;
  still: boolean;
}

export interface Dressing {
  /** Lettering and whatever moves. Goes into the street's node. */
  node: THREE.Group;
  /** Every frame. */
  act(beat: Beat): void;
  /** Whoever whistles here: his arm goes up. */
  whistle(): void;
  /** Where he stands, in metres; a street may have two of them. */
  readonly officers: readonly THREE.Vector3[];
  /** Hangs a cloth over the street with these words on it; null takes it down. */
  banner(text: string | null): void;
  /** The camera's last picture, as a data URL, for the board on the camera's pole; null brings the sign back. */
  photo(url: string | null): void;
  dispose(): void;
}

const plotOf = (place: SceneId, what: Landmark, on?: Plot["on"]) => PLANS[place].plots.find((plot) => plot.what === what && (!on || plot.on === on))!;

/** Where a plot's front stands, in metres, and which way it turns. */
function spot({ corner: [sx, sy], on, from, to }: Plot) {
  const middle = ((from + to) / 2) * M;
  const w = (to - from) * M;
  return on === "ns"
    ? { x: sx * FRONT * M, z: sy * middle, ry: (-sx * PI) / 2, w }
    : { x: sx * middle, z: sy * FRONT * M, ry: sy > 0 ? PI : 0, w };
}

export function dress(place: SceneId, kits: Kits, d: Dice, look: Look): Dressing {
  const node = new THREE.Group();
  const boards: ReturnType<typeof board>[] = [];
  const acts: ((beat: Beat) => void)[] = [];

  /** Builds on a plot, in a frame whose front is z = 0. */
  const on = (plot: Plot, build: (w: number) => void) => {
    const { x, z, ry, w } = spot(plot);
    B.inside(kits, x, KERB, z, ry, () => build(w));
  };
  /** Hangs a painted board in a plot's frame. */
  const hang = (plot: Plot, [w, h]: readonly [number, number], [bx, by, bz]: readonly [number, number, number], paint: Parameters<typeof board>[2], turn = 0) => {
    const { x, z, ry } = spot(plot);
    const mesh = board(w, h, paint);
    mesh.position.set(bx, KERB + by, bz).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).add(new THREE.Vector3(x, 0, z));
    mesh.rotation.y = ry + turn;
    boards.push(mesh);
    node.add(mesh);
  };
  switch (place) {
    case "amber": {
      const plot = plotOf(place, "cinema");
      on(plot, (w) => B.cinema(kits, w));
      const { poster: p, name } = B.CINEMA;
      const w = spot(plot).w;
      hang(plot, [p.w, p.h], [0, p.y, p.z], poster);
      for (const side of [-1, 1]) hang(plot, [name.w + 0.25, name.h], [w / 2 - 0.9 + side * 0.18, name.y, name.z - 0.2], column("RẠP SEN"), (side * PI) / 2);
      B.inside(kits, 152 * M, KERB, -222 * M, 0.5, () => B.breadCart(kits));
      const mark = board(1.7, 0.42, words("BÁNH MÌ", { ground: "#d8332b", ink: "#fff4dd" }));
      mark.position.set(152 * M + sin(0.5) * 0.36, KERB + 0.72, -222 * M + cos(0.5) * 0.36);
      mark.rotation.y = 0.5;
      mark.scale.setScalar(0.82);
      boards.push(mark);
      node.add(mark);
      break;
    }
    case "red_right": {
      const plot = plotOf(place, "market");
      on(plot, (w) => B.market(kits, d, w));
      const { name } = B.MARKET;
      hang(plot, [name.w, name.h], [0, name.y, name.z], words("CHỢ SỚM", { ground: "#b8322a", ink: "#ffe9b0", frame: true }));
      // shades and baskets round the corner it turns at, clear of the kerb
      for (const [x, y, ry] of [[158, 142, 0.8], [222, 150, 0], [292, 152, 0], [362, 150, 0], [156, 208, 1.57]] as const) {
        B.inside(kits, x * M, KERB, y * M, ry, () => B.shade(kits, d, 0, 0));
      }
      for (const y of kits.lite ? [-225, -430] : [-225, -390, -560, -760]) pennants(kits, B.v(97 * M, 6.4, y * M), B.v(-97 * M, 6.4, y * M), 15);
      break;
    }
    case "crossroads": {
      on(plotOf(place, "arcade"), (w) => B.arcade(kits, d, w));
      const across = kits.lite ? 6 : 9;
      const up = 188 * M;
      B.inside(kits, 0, 0, 0, 0, () => {
        for (const s of [-215, -330, -470, 300, 520]) B.garland(kits, d, B.v(-up, 6.2, s * M), B.v(up, 6.2, s * M), across, 0.42, 1.35);
        for (const s of [-215, 215]) B.garland(kits, d, B.v(s * M, 6.2, -up), B.v(s * M, 6.2, up), across, 0.42, 1.35);
      });
      break;
    }
    case "roundabout": {
      on(plotOf(place, "theatre", "ns"), (w) => B.theatre(kits, w));
      on(plotOf(place, "garden", "ns"), (w) => B.garden(kits, d, w));
      lotus(kits);
      // benches and beds in a ring round the plaza, one arc a corner
      for (const sx of [1, -1]) {
        for (const sy of [1, -1]) {
          const middle = Math.atan2(sy, sx);
          for (const off of [-0.2, 0, 0.2]) {
            const a = middle + off;
            const [x, z] = [cos(a) * 268 * M, sin(a) * 268 * M];
            if (off) B.inside(kits, x, KERB, z, -a - PI / 2, () => B.bench(kits, 0, 0, 0));
            else B.inside(kits, x, KERB, z, -a - PI / 2, () => bed(kits, d));
          }
        }
      }
      break;
    }
    case "crossing": {
      const [front, side] = [plotOf(place, "school", "ew"), plotOf(place, "school", "ns")];
      on(front, (w) => B.school(kits, d, w, true));
      on(side, (w) => B.school(kits, d, w, false));
      const { name, pole: mast } = B.SCHOOL;
      hang(front, [name.w, name.h], [0, name.y, name.z], words("TRƯỜNG HOA PHƯỢNG", { ground: "#c4392c", ink: "#fff4dd" }));
      // flame trees in flower down the street, so it is the school's street from any window
      for (const side of [-1, 1]) for (const y of kits.lite ? [-330, -560] : [-290, -400, -560, -690]) B.inside(kits, side * 128 * M, KERB, y * M, 0, () => B.crown(kits.paint, d, 0, 0, d.between(5.8, 6.8), ["#f0552f", "#ff6f3c", "#4f8f3f"], kits.lite));
      // the flag in the yard, stirring
      hang(front, [2.1, 1.4], [mast.x + 1.1, mast.h - 0.85, mast.z], star);
      const cloth = boards[boards.length - 1];
      cloth.geometry.dispose();
      cloth.geometry = new THREE.PlaneGeometry(2.1, 1.4, 8, 1);
      cloth.material.side = THREE.DoubleSide;
      acts.push(({ life, still }) => {
        const p = cloth.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) p.setZ(i, still ? 0 : 0.13 * (p.getX(i) + 1.05) * sin(p.getX(i) * 2.6 - life * 3.4));
        p.needsUpdate = true;
      });
      break;
    }
    case "ambulance": {
      const plot = plotOf(place, "hospital", "ns");
      const deep = (plotOf(place, "hospital", "ew").to - FRONT) * M - 4.5;
      on(plot, (w) => B.hospital(kits, d, w, deep));
      const { name, way } = B.HOSPITAL;
      hang(plot, [name.w, name.h], [0, name.y, name.z], words("BỆNH VIỆN", { ground: "#f2f5ef", ink: "#c4281f" }));
      hang(plot, [way.w, way.h], [0, way.y, way.z], words("CẤP CỨU", { ground: "#d9352c", ink: "#ffffff" }));
      const [bank, end] = [plotOf(place, "canal", "ns"), plotOf(place, "canal", "ew")];
      // one sheet of water behind both railings
      const reachBack = kits.lite ? 1300 : bank.to;
      on({ ...bank, to: reachBack }, (w) => B.canal(kits, d, w, (end.to - FRONT) * M));
      on(end, (w) => {
        for (let x = -w / 2; x <= w / 2; x += 2.6) kits.paint.box(0.26, 1.0, 0.26, C.trim, x, 0.86, 0);
        for (const y of [0.78, 1.14]) kits.paint.box(w, 0.07, 0.07, C.rail, 0, y, 0);
        kits.paint.box(w, 0.42, 0.5, C.kerb, 0, 0.2, 0);
      });
      for (const [x, y, ry, color] of [[-330, -300, 1.2, "#a8653a"], [-430, -560, 1.75, "#3f7f8c"], [-290, -820, 1.5, "#b8503a"]] as const) {
        const kit = new Kit();
        B.boat(kit, 6.4, color);
        const hull = new THREE.Mesh(kit.build(), look.both);
        hull.position.set(x * M, KERB + 0.02, y * M);
        hull.rotation.y = ry;
        node.add(hull);
        acts.push(({ life, still }) => {
          hull.position.y = KERB + 0.05 + (still ? 0 : 0.035 * sin(life * 1.3 + x));
          hull.rotation.z = still ? 0 : 0.03 * sin(life * 1.1 + y);
        });
      }
      for (const [x, y] of [[-176, -250], [-176, -420], [-176, -640], [-300, -176], [-480, -176]]) B.inside(kits, x * M, KERB, y * M, 0, () => B.palm(kits.kit, d, 0, 0, d.between(6, 7.6), kits.lite));
      break;
    }
  }

  let armUp = 0;
  const officers = OFFICERS[place].map(({ x, y, from }) => {
    const p = person(look, CAST.officer);
    p.node.position.set(x * M, KERB, y * M);
    p.node.rotation.y = faces((from[0] - x) * M, (from[1] - y) * M);
    node.add(p.node);
    let last = 0;
    acts.push(({ life, still }) => {
      const dt = min(0.1, Math.max(0, life - last));
      last = life;
      if (still) return;
      float(p, life);
      heed(p, dt);
      reach(p, armUp > 0 ? 2.6 : 0, 0, 0, dt);
    });
    return p.node.position;
  });
  if (officers.length) {
    let last = 0;
    acts.push(({ life }) => {
      armUp = Math.max(0, armUp - min(0.1, Math.max(0, life - last)));
      last = life;
    });
  }

  /* the board on the camera's pole: a sign, or the last picture it took */
  let sign: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
  let snapshot: THREE.Texture | null = null;
  if (place === "amber" || place === "red_right" || place === "crossing") {
    sign = board(1.0, 1.0, cameraSign);
    sign.position.set(-118 * M, 3.55, -118 * M + 0.16);
    sign.rotation.y = 0.32;
    boards.push(sign);
    node.add(sign);
  }
  const plain = sign?.material.map ?? null;

  let cloth: ReturnType<typeof board> | null = null;
  const takeDown = () => {
    if (!cloth) return;
    node.remove(cloth);
    free(cloth);
    cloth = null;
  };

  return {
    node,
    act(beat) {
      for (const act of acts) act(beat);
    },
    whistle() {
      armUp = ARM_UP;
    },
    officers,
    banner(text) {
      takeDown();
      if (!text) return;
      cloth = board(8.6, 1.15, words(text, { ground: "#c4281f", ink: "#ffe14d", hand: true }), true);
      cloth.position.set(0, 6.9, CLOTH_AT * M);
      node.add(cloth);
    },
    photo(url) {
      if (!sign) return;
      const face = sign;
      const show = (map: THREE.Texture | null, wide: number) => {
        if (snapshot && snapshot !== map) snapshot.dispose();
        snapshot = map === plain ? null : map;
        face.material.map = map;
        face.material.needsUpdate = true;
        face.scale.set(wide, 1, 1);
      };
      if (!url) return show(plain, 1);
      new THREE.TextureLoader().load(url, (map) => {
        map.colorSpace = THREE.SRGBColorSpace;
        show(map, 1.6);
      });
    },
    dispose() {
      takeDown();
      snapshot?.dispose();
      if (sign) sign.material.map = plain;
      for (const each of boards) free(each);
    },
  };
}

/* ------------------------------------------------------------------ what hangs, floats or grows here */

/** A name down a tall sign, one letter under the other. */
function column(text: string): Parameters<typeof board>[2] {
  return (pen, w, h) => {
    pen.fillStyle = "#c23a4a";
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = "#fff1b8";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    const letters = [...text];
    const step = h / (letters.length + 0.4);
    pen.font = `700 ${min(step * 0.92, w * 0.8)}px ${getComputedStyle(document.body).fontFamily || "sans-serif"}`;
    letters.forEach((letter, i) => pen.fillText(letter, w / 2, step * (i + 0.75)));
  };
}

function pennants({ paint }: Kits, a: THREE.Vector3, b: THREE.Vector3, count: number) {
  let last = a;
  for (let i = 1; i <= count; i++) {
    const u = i / count;
    const p = a.clone().lerp(b, u);
    p.y -= 0.7 * 4 * u * (1 - u);
    paint.line(last, p, 0.012, C.wire, 3);
    paint.add(new THREE.ConeGeometry(0.2, 0.46, 3), B.SILK[i % B.SILK.length], (last.x + p.x) / 2, (last.y + p.y) / 2 - 0.23, p.z, { rx: PI, sz: 0.12 });
    last = p;
  }
}

/** Two rings of stone petals round the island's tree, big enough to know the plaza by. */
function lotus({ paint, lite }: Kits) {
  for (const [count, r, y, lean, size, color] of [[lite ? 9 : 14, 1.9, 0.75, 0.95, 1.15, "#ffb0c3"], [lite ? 7 : 10, 1.35, 1.15, 0.55, 1.3, "#ffd0da"]] as const) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * 2 * PI;
      paint.inside(cos(a) * r, y, sin(a) * r, -a, () => paint.ball(0.5 * size, color, 0, 0.25, 0, { rz: -lean, sx: 0.28, sy: 1.25, sz: 0.62 }, lite ? 6 : 9));
    }
  }
}

function bed({ paint, kit, lite }: Kits, d: Dice) {
  kit.box(3.2, 0.3, 1.1, C.kerb, 0, 0.15, 0).box(3.0, 0.1, 0.9, C.grass, 0, 0.3, 0);
  for (let i = 0; i < (lite ? 6 : 15); i++) paint.ball(lite ? 0.24 : 0.16, d.pick(C.flower), (lite ? (i / 5 - 0.5) * 2.6 : ((i % 8) / 7 - 0.5) * 2.7), 0.46, (i % 2 ? 0.24 : -0.2) + d.between(-0.06, 0.06), {}, 6);
}

function star(pen: CanvasRenderingContext2D, w: number, h: number) {
  pen.fillStyle = "#da251d";
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = "#ffde00";
  pen.beginPath();
  for (let i = 0; i < 10; i++) {
    const [a, r] = [-PI / 2 + (i * PI) / 5, i % 2 ? h * 0.115 : h * 0.3];
    pen.lineTo(w / 2 + cos(a) * r, h / 2 + sin(a) * r);
  }
  pen.fill();
}
