// The inside of the car, seen from the passenger's side: dashboard, wheel, windscreen, mirror, and the
// driver's seat with a bowl belted into it. The car's own axes: nose -z, floor y = 0, middle x = 0, metres.
import * as THREE from "three";
import { Kit } from "./kit";
import { C, type Look } from "./look";
import { type Goldfish, makeGoldfish } from "./goldfish";
import { Notes } from "./notes";

const { PI, sin, cos } = Math;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** The middle of the bowl. */
export const BOWL = v(-0.36, 1.055, -0.02);
export const MIRROR = v(-0.02, 1.7, -0.42);
const WHEEL = v(-0.37, 1.0, -0.56);

export interface Cabin {
  node: THREE.Group;
  goldfish: Goldfish;
  /** Radians, clockwise as the driver sees it. */
  steer(angle: number): void;
  /** Speed 0 to 1 on the dial; which indicator lamp is lit. */
  dials(speed: number, lit: "left" | "right" | null): void;
  mirror: THREE.WebGLRenderTarget;
  /** One sweep of the wipers. */
  wipe(): void;
  tick(dt: number): void;
  notes: Notes;
  /** Whether the mirror shows the street behind, or only a bit of sky. */
  reflect(on: boolean, sky?: THREE.Color): void;
  dispose(): void;
}

/** `lite`: a coarser picture in the mirror. */
export function makeCabin(look: Look, lite: boolean): Cabin {
  const node = new THREE.Group();
  const kit = new Kit();
  const glow = new Kit();

  /* bonnet, seen over the dashboard */
  kit.profile([[-2.16, 0.72], [-2.08, 0.9], [-1.7, 1.0], [-1.1, 1.045], [-1.1, 0.7], [-2.1, 0.6]], 1.5, C.bonnet, 0, 0.09);
  for (const x of [-0.055, 0.055]) kit.box(0.055, 0.008, 0.62, C.fish, x, 1.042, -1.4, { rx: 0.075 });
  for (const side of [-1, 1]) {
    kit.add(new THREE.SphereGeometry(0.2, 16, 10), C.bonnet, side * 0.68, 0.86, -1.86, { sx: 0.9, sy: 0.86, sz: 1.5 });
    kit.ball(0.05, C.blink, side * 0.72, 1.01, -1.74, { sz: 1.4 }, 8);
    // wing mirrors shaped like fins
    kit.line(v(side * 0.86, 1.08, -0.72), v(side * 1.02, 1.17, -0.76), 0.018, C.chrome, 6);
    kit.ball(0.12, C.bonnet, side * 1.06, 1.19, -0.79, { sx: 0.95, sy: 0.75, sz: 0.42 }, 14);
    kit.rod(0.094, 0.094, 0.01, C.chrome, side * 1.06, 1.19, -0.737, { rx: PI / 2, sz: 0.75 }, 18).rod(0.083, 0.083, 0.012, C.skyMiddle, side * 1.06, 1.19, -0.735, { rx: PI / 2, sz: 0.75 }, 18);
  }

  /* dashboard: one long padded shelf over a painted face */
  kit.profile([[-1.24, 1.0], [-0.72, 1.005], [-0.64, 0.965], [-0.655, 0.92], [-1.24, 0.9]], 1.68, C.dashTop, 0, 0.03);
  kit.profile([[-0.9, 0.93], [-0.68, 0.925], [-0.66, 0.7], [-0.74, 0.56], [-0.95, 0.56]], 1.7, C.dash1, 0, 0.03);
  kit.box(1.62, 0.016, 0.02, C.piping, 0, 0.9, -0.63);
  kit.box(1.62, 0.016, 0.02, C.piping, 0, 0.7, -0.622);
  // glovebox, vents, radio
  kit.box(0.5, 0.15, 0.02, C.dash2, 0.5, 0.79, -0.632, { rx: 0.04 }).box(0.09, 0.02, 0.03, C.chrome, 0.5, 0.845, -0.62);
  for (const x of [0.17, -0.13]) {
    kit.rod(0.055, 0.055, 0.03, C.chrome, x, 0.83, -0.63, { rx: PI / 2 }, 16).rod(0.043, 0.043, 0.034, C.dark, x, 0.83, -0.628, { rx: PI / 2 }, 14);
    for (let i = -1; i < 2; i++) kit.box(0.075, 0.008, 0.012, C.chrome, x, 0.83 + i * 0.022, -0.612);
  }
  kit.box(0.21, 0.09, 0.03, C.dark, 0.02, 0.74, -0.625);
  glow.box(0.11, 0.032, 0.012, "#8dffd2", 0.02, 0.755, -0.606);
  for (const x of [-0.055, 0.095]) kit.rod(0.014, 0.014, 0.03, C.chrome, x, 0.752, -0.603, { rx: PI / 2 }, 10);

  /* the dial, right behind the wheel */
  const hood = v(-0.37, 1.0, -0.78);
  kit.add(new THREE.CylinderGeometry(0.115, 0.125, 0.16, 24, 1, false), C.dashTop, hood.x, hood.y, hood.z, { rx: PI / 2 - 0.22 });
  const dial = new THREE.Group();
  dial.position.set(hood.x, hood.y + 0.018, hood.z + 0.083);
  dial.rotation.x = -0.22;
  const face = new Kit();
  face.rod(0.1, 0.1, 0.008, C.chrome, 0, 0, 0, { rx: PI / 2 }, 26).rod(0.09, 0.09, 0.01, C.dialFace, 0, 0, 0.001, { rx: PI / 2 }, 26);
  for (let i = 0; i <= 10; i++) {
    const a = (-125 + i * 25) * (PI / 180);
    face.box(0.005, i % 2 ? 0.01 : 0.017, 0.003, i > 7 ? C.needle : C.dark, sin(a) * 0.077, cos(a) * 0.077, 0.008, { rz: -a });
  }
  dial.add(new THREE.Mesh(face.build(), look.solid));
  const needle = new THREE.Group();
  needle.add(new THREE.Mesh(new Kit().box(0.007, 0.076, 0.004, C.needle, 0, 0.03, 0.012).rod(0.012, 0.012, 0.01, C.dark, 0, 0, 0.012, { rx: PI / 2 }, 12).build(), look.solid));
  dial.add(needle);
  const arrows = ([-1, 1] as const).map((side) => {
    const arrow = new THREE.Mesh(new Kit().add(new THREE.ConeGeometry(0.02, 0.034, 3), C.green, side * 0.135, 0.075, -0.004, { rz: (-side * PI) / 2, sz: 0.3 }).build(true), look.glow);
    dial.add(arrow);
    return arrow;
  });

  /* windscreen frame: pillars, header, sill */
  const [base, top] = [1.0, 1.82];
  const [baseZ, topZ] = [-1.18, -0.5];
  for (const side of [-1, 1]) {
    const foot = v(side * 0.86, base, baseZ);
    const head = v(side * 0.7, top, topZ);
    kit.line(foot, head, 0.036, C.pillar, 8);
    kit.line(head, v(side * 0.7, top, 1.9), 0.05, C.pillar, 8); // roof rail
    kit.line(v(side * 0.86, 1.0, 1.02), v(side * 0.71, top, 1.1), 0.05, C.pillar, 8); // door post
    kit.box(0.1, 0.09, 2.2, C.dash1, side * 0.88, 0.98, 0.0).box(0.06, 0.5, 2.2, C.cream, side * 0.89, 0.7, 0.0);
    kit.box(0.05, 0.016, 2.2, C.piping, side * 0.842, 0.93, 0.0);
    kit.rod(0.016, 0.016, 0.1, C.chrome, side * 0.82, 0.86, -0.22, { rz: PI / 2 }).box(0.02, 0.025, 0.16, C.chrome, side * 0.78, 0.86, -0.16);
    // sun visors
    kit.box(0.46, 0.03, 0.15, C.cream, side * 0.36, top - 0.045, topZ + 0.1, { rx: 0.5 });
  }
  kit.line(v(-0.72, top, topZ), v(0.72, top, topZ), 0.045, C.pillar, 8);
  // the canvas roof is rolled back: the street goes on overhead
  for (const side of [-1, 1]) kit.box(0.2, 0.04, 2.5, C.roofLining, side * 0.62, top + 0.05, 0.75);
  kit.box(1.44, 0.04, 0.16, C.roofLining, 0, top + 0.05, topZ + 0.06).box(1.44, 0.04, 0.7, C.roofLining, 0, top + 0.05, 1.75);
  for (const side of [-1, 1]) kit.box(0.02, 0.05, 2.0, C.piping, side * 0.515, top + 0.045, 0.5);
  // wipers, at rest along the bottom of the glass
  const wipers = [-0.52, 0.16].map((x) => {
    const lean = new THREE.Group();
    lean.position.set(x, 1.03, -1.17);
    lean.rotation.x = 0.69;
    const arm = new THREE.Group();
    arm.add(new THREE.Mesh(new Kit().line(v(0, 0, 0), v(0.5, 0, 0), 0.008, C.dark, 5).box(0.36, 0.026, 0.01, C.dark, 0.34, 0.012, 0).build(), look.solid));
    arm.rotation.z = 0.05;
    lean.add(arm);
    node.add(lean);
    return arm;
  });
  let sweeping = 9;

  /* the driver's seat, a pile of law books, a belt */
  kit.box(0.52, 0.16, 0.52, C.seat, BOWL.x, 0.56, 0.02).box(0.52, 0.3, 0.12, C.seat, BOWL.x, 0.72, 0.36, { rx: 0.14 });
  for (const x of [-0.13, 0, 0.13]) kit.box(0.012, 0.28, 0.01, C.seatDark, BOWL.x + x, 0.72, 0.29, { rx: 0.14 });
  [["#d8332b", 0.42, 0.05], ["#1f5fbf", 0.38, -0.08]].forEach(([color, size, turn], i) => {
    const y = 0.68 + i * 0.066;
    kit.box(Number(size), 0.05, 0.3, C.white, BOWL.x, y, 0, { ry: Number(turn) });
    for (const lift of [-0.029, 0.029]) kit.box(Number(size) + 0.02, 0.009, 0.32, String(color), BOWL.x, y + lift, 0, { ry: Number(turn) });
  });
  kit.add(new THREE.TorusGeometry(0.13, 0.026, 8, 24), C.belt, BOWL.x, 0.812, 0, { rx: PI / 2 });
  // a lap belt: from the door, across the bowl, and clicked in by the lever
  const strap = new THREE.CatmullRomCurve3([v(-0.82, 0.93, 0.1), v(-0.64, 1.0, 0.1), v(-0.5, 1.03, 0.2), v(-0.36, 1.0, 0.268), v(-0.22, 0.9, 0.2), v(-0.14, 0.74, 0.12)]);
  const band = new THREE.TubeGeometry(strap, 30, 0.013, 6);
  kit.add(band, C.belt);
  band.dispose();
  kit.box(0.06, 0.11, 0.06, C.cross, -0.12, 0.7, 0.12);
  // gear lever and handbrake between the seats
  kit.box(0.2, 0.3, 0.9, C.dash2, 0.0, 0.42, -0.1);
  kit.line(v(-0.03, 0.5, -0.2), v(-0.03, 0.61, -0.16), 0.012, C.chrome, 6).ball(0.034, C.cream, -0.03, 0.63, -0.15, {}, 10);

  /* the mirror */
  const back = MIRROR;
  kit.rod(0.012, 0.012, 0.13, C.chrome, back.x, back.y + 0.1, back.z - 0.02);
  kit.add(new THREE.CapsuleGeometry(0.096, 0.41, 4, 14), C.dash1, back.x, back.y, back.z - 0.014, { rz: PI / 2, sz: 0.42 });
  const mirror = new THREE.WebGLRenderTarget(lite ? 192 : 384, lite ? 64 : 128, { samples: 0 });
  const picture = new THREE.PlaneGeometry(0.52, 0.163);
  const uv = picture.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const reflection = new THREE.Mesh(picture, new THREE.MeshBasicMaterial({ map: mirror.texture, fog: false }));
  reflection.position.copy(back).add(v(0, 0, 0.03));

  /* the steering wheel, worked with a pair of chopsticks */
  const column = new THREE.Group();
  column.position.copy(WHEEL);
  column.rotation.x = -0.36;
  const wheel = new THREE.Group();
  const rim = new Kit();
  rim.add(new THREE.TorusGeometry(0.19, 0.0165, 10, 36), C.wheelRim);
  for (const a of [PI / 2, PI / 2 + 2.15, PI / 2 - 2.15]) rim.line(v(0, 0, 0), v(cos(a) * 0.18, sin(a) * 0.18, 0), 0.011, C.chrome, 6);
  rim.rod(0.046, 0.05, 0.03, C.dash1, 0, 0, 0.006, { rx: PI / 2 }, 18).ball(0.022, C.fish, 0, 0, 0.02, { sx: 1.3, sz: 0.4 }, 10).add(new THREE.ConeGeometry(0.018, 0.026, 3), C.fish, 0.036, 0, 0.02, { rz: PI / 2, sz: 0.4 });
  for (const a of [2.6, 0.54]) rim.add(new THREE.TorusGeometry(0.022, 0.007, 6, 12), C.piping, cos(a) * 0.19, sin(a) * 0.19, 0, { rx: PI / 2 });
  wheel.add(new THREE.Mesh(rim.build(), look.solid));
  column.add(wheel);
  kit.line(WHEEL, v(WHEEL.x, 0.86, -0.78), 0.03, C.dashTop, 10);
  const sticks = [2.6, 0.54].map(() => {
    const stick = new THREE.Mesh(new Kit().rod(0.0065, 0.0105, 1, "#b9773f", 0, 0, 0, {}, 7).rod(0.0108, 0.0108, 0.1, C.cross, 0, -0.44, 0, {}, 7).build(), look.solid);
    node.add(stick);
    return stick;
  });

  const goldfish = makeGoldfish(look);
  const notes = new Notes(look);
  goldfish.node.position.copy(BOWL);
  const body = new THREE.Mesh(kit.build(), look.both);
  const lamps = new THREE.Mesh(glow.build(true), look.glow);
  node.add(body, lamps, notes.node, dial, reflection, column, goldfish.node);

  const tip = new THREE.Vector3();
  const butt = new THREE.Vector3();

  const cabin: Cabin = {
    node,
    goldfish,
    notes,
    wipe() {
      sweeping = 0;
    },
    tick(dt) {
      notes.tick(dt);
      sweeping += dt;
      const u = Math.min(1, sweeping / 1.1);
      for (const arm of wipers) arm.rotation.z = 0.05 + 1.75 * sin(PI * u) ** 1.2;
    },
    mirror,
    steer(angle) {
      wheel.rotation.z = -angle;
      node.updateMatrix();
      column.updateMatrix();
      sticks.forEach((stick, i) => {
        const a = [2.6, 0.54][i] - angle;
        tip.set(cos(a) * 0.19, sin(a) * 0.19, 0).applyMatrix4(column.matrix);
        butt.copy(BOWL).add(goldfish.rim).add(v(i ? 0.05 : -0.05, 0.05 - Math.abs(angle) * 0.02, 0.09));
        const way = tip.clone().sub(butt);
        stick.position.copy(butt).addScaledVector(way, 0.5);
        stick.scale.set(1, way.length() * 1.04, 1);
        stick.quaternion.setFromUnitVectors(UP, way.normalize());
      });
    },
    dials(speed, lit) {
      needle.rotation.z = ((125 - 250 * Math.min(1, speed)) * PI) / 180;
      arrows[0].visible = lit === "left";
      arrows[1].visible = lit === "right";
    },
    reflect(on, sky) {
      reflection.material.map = on ? mirror.texture : null;
      reflection.material.color.set(on ? C.white : (sky ?? C.skyMiddle));
      reflection.material.needsUpdate = true;
    },
    dispose() {
      goldfish.dispose();
      notes.dispose();
      mirror.dispose();
      reflection.material.dispose();
    },
  };
  cabin.steer(0);
  cabin.dials(0, null);
  // The mirror's own camera must not see the inside of the car.
  node.traverse((child) => child.layers.set(1));
  return cabin;
}

const UP = new THREE.Vector3(0, 1, 0);
