// The ward on paper: what makes each of the six places itself. Only data and small sums, no 3D, so the
// street, the picture from above and the tests all read the same plan.
import type { Load } from "../traffic";
import { SCENES, type SceneId } from "../../../../lib/drive/types";

/** What can stand along a street instead of shophouses. */
export type Landmark = "cinema" | "market" | "arcade" | "theatre" | "garden" | "school" | "hospital" | "canal";

/**
 * A stretch of frontage kept for a landmark, in timeline units. `corner` is the block, as signs of x and y
 * (y runs south, as in the timelines); `on` the street it faces; from..to the distance from the junction's middle.
 */
export interface Plot {
  what: Landmark;
  corner: readonly [sx: 1 | -1, sy: 1 | -1];
  on: "ns" | "ew";
  from: number;
  to: number;
}

export interface Plan {
  seed: number;
  /** How the ordinary houses look here. */
  houses: {
    walls: readonly string[];
    /** Fewest and most floors. */
    floors: readonly [number, number];
    /** How many have an awning, 0 to 1. */
    awnings: number;
  };
  /** Which of the street's shop signs hang here. */
  signs: readonly string[];
  /** What the motorbikes carry, repeated round. */
  loads: readonly Load[];
  /** Times the usual number of trees, stalls and cables. */
  trees: number;
  stalls: number;
  wires: boolean;
  plots: readonly Plot[];
}

/** Where the shopfronts stand, from the middle of the road: the same line as street.ts. */
export const FRONT = 188;

export const PLANS: Record<SceneId, Plan> = {
  /** The avenue: tall tube houses in every colour, plane trees, a cinema with a painted poster. */
  amber: {
    seed: 11,
    houses: { walls: ["#f3c65f", "#7fc4b0", "#f0917c", "#f5e3c0", "#8fb7d6", "#e8a94f", "#c9d49a", "#f2b8b0"], floors: [3, 5], awnings: 0.72 },
    signs: ["CÀ PHÊ", "PHỞ BÒ", "BÁNH MÌ", "CƠM TẤM", "HỚT TÓC", "MAY ĐO", "ĐIỆN MÁY", "TRÀ SỮA"],
    loads: ["none", "friend", "none", "box", "none", "child", "none", "friend", "none", "none", "sacks", "none"],
    trees: 1,
    stalls: 1,
    wires: true,
    plots: [{ what: "cinema", corner: [-1, -1], on: "ns", from: 193, to: 440 }],
  },
  /** The market corner: a long yellow hall, awnings and baskets all round the right turn. */
  red_right: {
    seed: 23,
    houses: { walls: ["#f5c451", "#f0a93f", "#f3d58b", "#e79a4c", "#f6e3b4"], floors: [2, 3], awnings: 1 },
    signs: ["TẠP HÓA", "HOA TƯƠI", "NƯỚC MÍA", "CHÈ", "BÚN CHẢ", "CÁ CẢNH"],
    loads: ["sacks", "box", "none", "sacks", "friend", "box", "none", "sacks", "none", "tree", "box", "none"],
    trees: 0.35,
    stalls: 1.8,
    wires: true,
    plots: [{ what: "market", corner: [1, -1], on: "ew", from: 188, to: 760 }],
  },
  /** The old crossroads: low houses, and lanterns strung over all four streets. */
  crossroads: {
    seed: 29,
    houses: { walls: ["#e9a63c", "#d98a35", "#efbb58", "#c97a3a"], floors: [2, 2], awnings: 0.35 },
    signs: ["MAY ĐO", "CHÈ", "CÀ PHÊ", "HOA TƯƠI", "HỚT TÓC"],
    loads: ["none", "friend", "none", "none", "child", "none", "friend", "none", "none", "none", "box", "none"],
    trees: 0.5,
    stalls: 0.8,
    wires: false,
    plots: [{ what: "arcade", corner: [1, -1], on: "ns", from: 193, to: 440 }],
  },
  /** The plaza: open ground, flower beds, a pale theatre. */
  roundabout: {
    seed: 47,
    houses: { walls: ["#f5e3c0", "#f2b8b0", "#8fb7d6", "#dccfb4", "#c9d49a"], floors: [3, 5], awnings: 0.4 },
    signs: ["CÀ PHÊ", "TRÀ SỮA", "HOA TƯƠI", "ĐIỆN MÁY"],
    loads: ["none", "friend", "none", "none", "tree", "none", "friend", "none", "box", "none", "none", "child"],
    trees: 0.8,
    stalls: 0.4,
    wires: false,
    plots: [
      { what: "theatre", corner: [-1, -1], on: "ns", from: 262, to: 640 },
      { what: "garden", corner: [1, -1], on: "ns", from: 262, to: 640 },
      { what: "theatre", corner: [-1, -1], on: "ew", from: 262, to: 640 },
      { what: "garden", corner: [1, -1], on: "ew", from: 262, to: 640 },
    ],
  },
  /** The school street: a gate, a flag, flame trees over a low wall. */
  crossing: {
    seed: 61,
    houses: { walls: ["#8fb7d6", "#7fc4b0", "#f5e3c0", "#c9d49a"], floors: [2, 3], awnings: 0.5 },
    signs: ["TRÀ SỮA", "CHÈ", "BÁNH MÌ", "NƯỚC MÍA", "TẠP HÓA"],
    loads: ["child", "none", "child", "friend", "none", "child", "none", "child", "none", "friend", "none", "none"],
    trees: 0.55,
    stalls: 0.6,
    wires: true,
    plots: [
      { what: "school", corner: [1, -1], on: "ew", from: 188, to: 800 },
      { what: "school", corner: [1, -1], on: "ns", from: 193, to: 640 },
    ],
  },
  /** The hospital street: a white wall down the right, open water down the left. */
  ambulance: {
    seed: 83,
    houses: { walls: ["#e4e7dc", "#c4d9dd", "#b9d6cb", "#e9dcc4"], floors: [2, 4], awnings: 0.3 },
    signs: ["NHÀ THUỐC", "HOA TƯƠI", "CÀ PHÊ", "CƠM TẤM", "SỬA XE"],
    loads: ["none", "none", "friend", "none", "box", "none", "none", "none", "friend", "none", "child", "none"],
    trees: 0.6,
    stalls: 0.4,
    wires: false,
    plots: [
      { what: "hospital", corner: [1, -1], on: "ns", from: 193, to: 800 },
      { what: "hospital", corner: [1, -1], on: "ew", from: 188, to: 560 },
      { what: "canal", corner: [-1, -1], on: "ns", from: 193, to: 2700 },
      { what: "canal", corner: [-1, -1], on: "ew", from: 188, to: 900 },
    ],
  },
};

/** Is this stretch of frontage free for an ordinary shophouse? Distances in timeline units. */
export function vacant(place: SceneId, sx: number, sy: number, on: Plot["on"], from: number, to: number): boolean {
  return !PLANS[place].plots.some((p) => p.corner[0] === Math.sign(sx) && p.corner[1] === Math.sign(sy) && p.on === on && from < p.to && to > p.from);
}

/** May a street tree stand here? Not in front of a name, a poster or a gate. */
export function shady(place: SceneId, sx: number, sy: number, on: Plot["on"], at: number): boolean {
  return !PLANS[place].plots.some((p) => {
    if (p.corner[0] !== Math.sign(sx) || p.corner[1] !== Math.sign(sy) || p.on !== on || p.what === "canal" || p.what === "garden") return false;
    return Math.abs(at - (p.from + p.to) / 2) < Math.min(110, (p.to - p.from) / 2);
  });
}

/** Is a spot on the pavement or behind it clear of the carriageway, `room` units from any wheel? */
export function offRoad(place: SceneId, x: number, y: number, room = 0): boolean {
  const [ax, ay] = [Math.abs(x), Math.abs(y)];
  if (SCENES[place].map === "roundabout") {
    const r = Math.hypot(x, y);
    if (r < 78 - room) return true; // the island
    if (r < 172 + room) return false;
    // each arm opens out towards the ring
    const mouth = (along: number) => (along > 236 ? 70 : 70 + (56 * (236 - along)) / 118);
    return ax > mouth(ay) + room && ay > mouth(ax) + room;
  }
  if (ax > 104 + room && ay > 70 + room) return true;
  if (ay > 104 + room && ax > 70 + room) return true;
  // the rounded corner: its centre is at 104,104
  return ax > 70 && ay > 70 && Math.hypot(ax - 104, ay - 104) < 34 - room;
}
