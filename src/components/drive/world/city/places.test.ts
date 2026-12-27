import * as THREE from "three";
import { beforeAll, describe, expect, test, vi } from "vitest";
import { ROUTE, SCENES } from "../../../../lib/drive/types";
import { Kit, M, bakeLight, dice } from "../kit";
import { makeLook } from "../look";
import { offRoad, PLANS, shady, vacant } from "./plan";
import { dress } from "./places";

// The test runner does not know the project's short paths.
vi.mock("@/lib/drive/types", () => import("../../../../lib/drive/types"));

beforeAll(() => {
  // Lettering is painted on a canvas; here a pen that does nothing will do.
  const pen = new Proxy({}, { get: (_, name) => (name === "measureText" ? () => ({ width: 1 }) : name === "createLinearGradient" ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => pen }), body: {} });
  vi.stubGlobal("getComputedStyle", () => ({ fontFamily: "x", getPropertyValue: () => "" }));
});

function build(place: (typeof ROUTE)[number], lite = false) {
  bakeLight(lite);
  const kits = { kit: new Kit(), paint: new Kit(), glow: new Kit(), lite };
  const dressing = dress(place, kits, dice(PLANS[place].seed), makeLook(lite));
  const fused = [kits.kit.build(), kits.paint.build(), kits.glow.build(true)];
  bakeLight(false);
  return { dressing, fused };
}

/** Every corner of everything, in timeline units, with its height in metres. */
function corners(node: THREE.Object3D, fused: THREE.BufferGeometry[]) {
  node.updateMatrixWorld(true);
  const all: [x: number, y: number, up: number][] = [];
  const p = new THREE.Vector3();
  const take = (geometry: THREE.BufferGeometry, at?: THREE.Matrix4) => {
    const { position } = geometry.attributes;
    for (let i = 0; i < (position?.count ?? 0); i++) {
      p.fromBufferAttribute(position, i);
      if (at) p.applyMatrix4(at);
      all.push([p.x / M, p.z / M, p.y]);
    }
  };
  for (const geometry of fused) take(geometry);
  node.traverse((child) => child instanceof THREE.Mesh && take(child.geometry, child.matrixWorld));
  return all;
}

describe.each(ROUTE)("%s", (place) => {
  test("nothing the ward adds stands where anyone drives or walks across", () => {
    const { dressing, fused } = build(place);
    const wrong = corners(dressing.node, fused).filter(([x, y, up]) => {
      if (up > 4) return false; // hung over the street, above an ambulance
      if (!offRoad(place, x, y)) return true;
      if (SCENES[place].map === "roundabout") return false;
      // riders come out of their front rooms here, up the street on the right
      if (up < 2.6 && x > 77 && x < 178 && [470, 820].some((out) => Math.abs(y + out) < 12)) return true;
      return place === "crossing" && Math.abs(Math.abs(y) - 92) < 12 && x > 96 && x < 150;
    });
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  test("it is cheap enough: few draws of its own, and fewer corners for a machine without a graphics card", () => {
    const [full, lite] = [build(place), build(place, true)];
    const triangles = ({ dressing, fused }: ReturnType<typeof build>) => {
      let sum = 0;
      const count = (g: THREE.BufferGeometry) => (sum += (g.index?.count ?? g.attributes.position?.count ?? 0) / 3);
      fused.forEach(count);
      dressing.node.traverse((child) => child instanceof THREE.Mesh && count(child.geometry));
      return sum;
    };
    let draws = 0;
    full.dressing.node.traverse((child) => void (child instanceof THREE.Mesh && draws++));
    if (process.env.COST) console.log(place, "draws", draws, "triangles", triangles(full), "lite", triangles(lite));
    expect(draws).toBeLessThanOrEqual(45);
    expect(triangles(full)).toBeLessThan(45_000);
    expect(triangles(lite)).toBeLessThan(20_000);
  });

  test("a landmark's plot is closed to shophouses, the rest is open", () => {
    for (const plot of PLANS[place].plots) {
      expect(vacant(place, ...plot.corner, plot.on, plot.from + 10, plot.from + 90)).toBe(false);
      expect(vacant(place, ...plot.corner, plot.on, plot.to, plot.to + 90)).toBe(true);
    }
    expect(vacant(place, -1, 1, "ns", 300, 390)).toBe(true);
    expect(shady(place, -1, 1, "ns", 300)).toBe(true);
  });

  test("what moves keeps moving, and still means still", () => {
    const { dressing } = build(place);
    for (let life = 0; life < 9; life += 0.1) dressing.act({ life, still: false });
    dressing.node.traverse((child) => expect(child.position.toArray().every(Number.isFinite)).toBe(true));
    dressing.act({ life: 3, still: true });
    const once = dressing.node.children.map((child) => child.position.y);
    dressing.act({ life: 8, still: true });
    expect(dressing.node.children.map((child) => child.position.y)).toEqual(once);
    dressing.banner("x");
    dressing.banner(null);
    dressing.dispose();
  });
});
