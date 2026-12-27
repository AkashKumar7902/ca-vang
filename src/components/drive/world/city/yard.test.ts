import * as THREE from "three";
import { beforeAll, expect, test, vi } from "vitest";
import { LAP } from "../../../../lib/drive/world/lap";
import { bakeLight } from "../kit";
import { makeLook } from "../look";
import { aboveHeight, buildYard, onBoard, YARD } from "./yard";

vi.mock("@/lib/drive/types", () => import("../../../../lib/drive/types"));

beforeAll(() => {
  const pen = new Proxy({}, { get: (_, name) => (name === "measureText" ? () => ({ width: 1 }) : () => {}), set: () => true });
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => pen }), body: {} });
  vi.stubGlobal("getComputedStyle", () => ({ fontFamily: "x", getPropertyValue: () => "" }));
});

test.each([false, true])("the taxi can stand in the yard and drive straight out of the gate (lite: %s)", (lite) => {
  bakeLight(lite);
  const { node, dispose } = buildYard(makeLook(lite));
  bakeLight(false);
  node.updateMatrixWorld(true);
  const p = new THREE.Vector3();
  const wrong: number[][] = [];
  let triangles = 0;
  // the car is 4.4 m long and under 2 m wide and high; half a metre is left on each side
  const [half, back] = [1.5, YARD.stand.z + 2.7];
  node.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const { position } = child.geometry.attributes;
    triangles += (child.geometry.index?.count ?? position.count) / 3;
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld);
      if (Math.abs(p.x) < half && p.z < back && p.z > YARD.gate.z - YARD.road && p.y > 0.05 && p.y < 2.4) wrong.push(p.toArray());
    }
  });
  expect(wrong.slice(0, 5)).toEqual([]);
  if (process.env.COST) console.log("yard triangles", triangles);
  expect(triangles).toBeLessThan(lite ? 20_000 : 45_000);
  dispose();
});

test("every place of the lap lies on the painted board, and the board fits a picture of any shape", () => {
  for (const { place } of LAP) {
    const { x, z } = onBoard(place);
    expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThan(7);
  }
  for (const aspect of [390 / 844, 1366 / 768]) {
    const tan = Math.tan((50 * Math.PI) / 360) * aboveHeight(50, aspect);
    expect(tan + 1e-9).toBeGreaterThanOrEqual(YARD.above.half[1]);
    expect(tan * aspect + 1e-9).toBeGreaterThanOrEqual(YARD.above.half[0]);
  }
});
