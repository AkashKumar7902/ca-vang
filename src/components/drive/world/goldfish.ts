// The driver: a goldfish with telescope eyes, in a round bowl strapped to the driver's seat.
import * as THREE from "three";
import type { Eyes } from "@/lib/drive/player";
import { Kit } from "./kit";
import { C, type Look } from "./look";

const { PI, sin, cos } = Math;
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const R = 0.27;
/** The water stands this far above the middle of the bowl. */
const LEVEL = 0.1;

export interface Pose {
  /** Radians clockwise from the car's nose, seen from above. */
  turn: number;
  /** Nose up, radians. */
  tip: number;
  roll: number;
  /** Offset in the bowl, metres. */
  x: number;
  y: number;
  z: number;
  size: number;
  eyes: Eyes;
  /** 0 shut, 1 wide open. */
  mouth: number;
  /** How hard it swims, 1 at rest. */
  effort: number;
  /** Where the pupils point: -1 to 1 across and up. */
  gazeX: number;
  gazeY: number;
}

export interface Goldfish {
  node: THREE.Group;
  /** The rim, for whatever is held through it. */
  rim: THREE.Vector3;
  pose(p: Pose, life: number): void;
  /** Tilts the water: slopes along x and z, and a ripple height. */
  slosh(x: number, z: number, ripple: number, life: number): void;
  /** Sends drops out of the bowl. */
  splash(force: number): void;
  bubbles(count: number): void;
  tick(dt: number): void;
  dispose(): void;
}

function fin(points: readonly (readonly [number, number])[], look: Look, inner: string, edge: string): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.splineThru(points.map(([x, y]) => new THREE.Vector2(x, y)));
  shape.closePath();
  const geometry = new THREE.ShapeGeometry(shape, 10);
  // Paler towards the edge, like the real thing.
  const position = geometry.attributes.position;
  let far = 0;
  for (let i = 0; i < position.count; i++) far = Math.max(far, Math.hypot(position.getX(i), position.getY(i)));
  const [a, b, c] = [new THREE.Color(inner), new THREE.Color(edge), new THREE.Color()];
  const colours = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    c.copy(a).lerp(b, (Math.hypot(position.getX(i), position.getY(i)) / far) ** 1.4);
    colours.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return new THREE.Mesh(geometry, look.both);
}

export function makeGoldfish(look: Look): Goldfish {
  const node = new THREE.Group();
  const fish = new THREE.Group();
  fish.rotation.order = "YXZ";

  /* body: a plump teardrop, nose towards -z */
  const round: THREE.Vector2[] = [];
  for (let i = 0; i <= 18; i++) {
    const u = i / 18;
    round.push(new THREE.Vector2(0.098 * Math.sin(PI * u ** 0.72) ** 0.8 + 0.0001, (u - 0.42) * 0.31));
  }
  const skin = new Kit();
  skin.add(new THREE.LatheGeometry(round, 22), C.fish, 0, 0, 0, { rx: PI / 2, sz: 1.12 });
  skin.ball(0.083, C.fishLight, 0, -0.034, -0.03, { sx: 0.93, sy: 0.84, sz: 1.45 }, 16);
  // scales, a darker back
  skin.ball(0.07, C.fishDeep, 0, 0.055, 0.0, { sx: 0.7, sy: 0.75, sz: 1.5 }, 14);
  for (const side of [-1, 1]) {
    for (const [z, y] of [[0.0, 0.02], [0.035, 0.0], [0.03, 0.042], [0.068, 0.018], [-0.004, -0.02]]) {
      skin.add(new THREE.TorusGeometry(0.017, 0.0028, 4, 8, PI), C.fishDeep, side * (0.101 - Math.max(0, z) * 0.32), y, z, { ry: (side * PI) / 2, rz: 0, rx: 0 });
    }
    skin.ball(0.02, "#ff6a4d", side * 0.072, -0.03, -0.088, { sx: 0.5 }, 8);
  }
  fish.add(new THREE.Mesh(skin.build(), look.solid));

  /* fins */
  const back = fin([[0.01, 0.05], [0.05, 0.085], [0.11, 0.07], [0.13, 0.03], [0.1, 0]], look, C.fishDeep, C.fin);
  back.rotation.y = -PI / 2;
  back.position.set(0, 0.075, -0.05);
  const tail = new THREE.Group();
  const lobes = [1, -1].map((up) => {
    const lobe = fin([[0.05, 0.03], [0.12, 0.1], [0.19, 0.135], [0.175, 0.07], [0.16, 0.02], [0.1, -0.012]], look, C.fishDeep, C.finEdge);
    lobe.scale.y = up;
    lobe.rotation.y = -PI / 2;
    return lobe;
  });
  const twin = lobes.map((lobe) => lobe.clone());
  const pair = new THREE.Group();
  pair.add(...lobes);
  pair.rotation.z = 0.38;
  const other = new THREE.Group();
  other.add(...twin);
  other.rotation.z = -0.38;
  tail.add(pair, other);
  tail.scale.setScalar(0.86);
  tail.position.set(0, 0.005, 0.135);
  const arms = [-1, 1].map((side) => {
    const arm = new THREE.Group();
    const flap = fin([[0.05, 0.03], [0.11, 0.03], [0.13, -0.01], [0.09, -0.045], [0.03, -0.03]], look, C.fish, C.finEdge);
    flap.scale.x = side;
    arm.add(flap);
    arm.position.set(side * 0.085, -0.03, -0.02);
    return arm;
  });
  fish.add(back, tail, ...arms);

  /* eyes: big, on stalks, each with a lid and a pupil that looks */
  const eyes = [-1, 1].map((side) => {
    const eye = new THREE.Group();
    eye.position.set(side * 0.084, 0.052, -0.078);
    // They point ahead and outwards.
    const ball = new THREE.Group();
    ball.rotation.y = -side * 0.55;
    const white = new Kit().ball(0.056, C.eyeWhite, 0, 0, 0, {}, 18);
    white.ball(0.052, C.fish, 0, -0.004, 0.02, {}, 14);
    ball.add(new THREE.Mesh(white.build(), look.solid));
    const pupil = new THREE.Group();
    const dot = new Kit();
    dot.ball(0.0335, C.pupil, 0, 0, -0.031, { sz: 0.86 }, 14);
    pupil.add(new THREE.Mesh(dot.build(), look.solid));
    const glints = new Kit().ball(0.0105, C.white, -0.012, 0.014, -0.0585, { sz: 0.4 }, 8).ball(0.005, C.white, 0.011, -0.01, -0.0585, { sz: 0.4 }, 6);
    pupil.add(new THREE.Mesh(glints.build(true), look.glow));
    ball.add(pupil);
    const lid = new THREE.Group();
    lid.add(new THREE.Mesh(new Kit().add(new THREE.SphereGeometry(0.0595, 18, 10, 0, 2 * PI, 0, PI / 2), C.fishDeep).build(), look.both));
    const under = new THREE.Group();
    under.add(new THREE.Mesh(new Kit().add(new THREE.SphereGeometry(0.0592, 18, 10, 0, 2 * PI, 0, PI / 2), C.fish).build(), look.both));
    ball.add(lid, under);
    eye.add(ball);
    return { eye, pupil, lid, under };
  });
  fish.add(...eyes.map(({ eye }) => eye));

  const lips = new THREE.Group();
  lips.add(new THREE.Mesh(new Kit().add(new THREE.TorusGeometry(0.02, 0.0085, 8, 16), C.fishDeep).ball(0.019, C.mouth, 0, 0, 0.004, { sz: 0.3 }, 12).build(), look.solid));
  lips.position.set(0, -0.022, -0.147);
  lips.rotation.x = 0.2;
  fish.add(lips);
  // set back a little and a little smaller, so that the long tail stays inside the glass
  for (const part of fish.children) part.position.z -= 0.035;

  /* the bowl */
  const floor = new Kit();
  floor.add(new THREE.SphereGeometry(R - 0.012, 22, 8, 0, 2 * PI, PI * 0.74, PI * 0.26), C.gravel);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const r = 0.032 * Math.sqrt(i);
    floor.ball(0.021, i % 4 === 0 ? "#c9705a" : i % 3 ? C.gravel : "#f7ecd0", cos(a) * r, -R + 0.05 + r * r * 1.9, sin(a) * r, { sy: 0.7 }, 6);
  }
  const weeds = new THREE.Group();
  for (const [x, z, tall] of [[-0.13, 0.05, 0.2], [-0.1, 0.1, 0.15], [0.1, 0.12, 0.17]]) {
    const leaf = fin([[0.018, tall * 0.4], [0.004, tall * 0.7], [0.012, tall], [-0.012, tall * 0.6], [-0.004, tall * 0.3]], look, C.weed, "#8fd88f");
    leaf.position.set(x, -R + 0.075, z);
    leaf.rotation.y = x * 9;
    weeds.add(leaf);
  }
  const stone = new THREE.Mesh(floor.build(), look.solid);

  const slope = { value: new THREE.Vector3(0, 1, 0) };
  const water = new THREE.Mesh(
    new THREE.SphereGeometry(R - 0.01, 30, 20),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { slope, level: { value: LEVEL }, color: { value: new THREE.Color(C.water) }, edge: { value: new THREE.Color(C.waterTop) } },
      vertexShader: `varying vec3 p; varying vec3 n; varying vec3 v;
        void main() { p = position; vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }`,
      fragmentShader: `varying vec3 p; varying vec3 n; varying vec3 v; uniform vec3 slope, color, edge; uniform float level;
        void main() {
          float h = dot(p, slope) - level;
          if (h > 0.0) discard;
          float rim = pow(1.0 - abs(dot(n, v)), 2.0);
          vec3 c = mix(color, edge, smoothstep(-0.03, 0.0, h) * 0.8 + rim * 0.35);
          gl_FragColor = vec4(c, 0.13 + 0.42 * rim + 0.3 * smoothstep(-0.02, 0.0, h));
          #include <colorspace_fragment>
        }`,
    }),
  );
  water.renderOrder = 3;
  const top = new THREE.Mesh(
    new THREE.CircleGeometry(Math.sqrt(R * R - LEVEL * LEVEL) - 0.012, 30).rotateX(-PI / 2),
    new THREE.MeshBasicMaterial({ color: C.waterTop, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }),
  );
  top.renderOrder = 4;
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(R, 34, 22, 0, 2 * PI, PI * 0.2, PI * 0.8),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { color: { value: new THREE.Color(C.glass) } },
      vertexShader: `varying vec3 n; varying vec3 v; varying vec3 p;
        void main() { p = normalize(position); vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }`,
      fragmentShader: `varying vec3 n; varying vec3 v; varying vec3 p; uniform vec3 color;
        void main() {
          float rim = pow(1.0 - abs(dot(n, v)), 2.6);
          // two painted highlights, like a window seen in the glass
          float a = smoothstep(0.93, 0.955, dot(p, normalize(vec3(0.15, 0.62, 0.72)))) * step(0.012, abs(p.x - 0.16 - (p.y - 0.6) * 0.1));
          float b = smoothstep(0.985, 0.99, dot(p, normalize(vec3(0.82, -0.12, 0.5))));
          gl_FragColor = vec4(color, min(0.92, 0.02 + 0.6 * rim + 0.42 * a + 0.4 * b));
          #include <colorspace_fragment>
        }`,
    }),
  );
  glass.renderOrder = 5;
  const lip = new THREE.Mesh(
    new THREE.TorusGeometry(R * sin(PI * 0.2), 0.0135, 9, 36).rotateX(PI / 2),
    new THREE.MeshToonMaterial({ color: C.glass, gradientMap: look.gradientMap, transparent: true, opacity: 0.88 }),
  );
  lip.position.y = R * cos(PI * 0.2);
  lip.renderOrder = 6;
  node.add(stone, weeds, fish, water, top, glass, lip);

  /* drops and bubbles: a small pool of each */
  interface Speck {
    mesh: THREE.Mesh;
    v: THREE.Vector3;
    left: number;
  }
  const bead = new THREE.SphereGeometry(0.0095, 8, 6);
  const wet = new THREE.MeshBasicMaterial({ color: C.waterTop, transparent: true, opacity: 0.92 });
  const air = new THREE.MeshBasicMaterial({ color: C.white, transparent: true, opacity: 0.62, depthWrite: false });
  const pool = (count: number, material: THREE.Material): Speck[] =>
    Array.from({ length: count }, () => {
      const mesh = new THREE.Mesh(bead, material);
      mesh.visible = false;
      mesh.renderOrder = 4;
      node.add(mesh);
      return { mesh, v: new THREE.Vector3(), left: 0 };
    });
  const drops = pool(26, wet);
  const airs = pool(18, air);
  const mouth = new THREE.Vector3();
  const take = (list: Speck[]) => list.find((speck) => speck.left <= 0);

  return {
    node,
    rim: new THREE.Vector3(0, R * cos(PI * 0.2), 0),
    pose(p, life) {
      fish.position.set(p.x, -0.035 + p.y, p.z);
      fish.rotation.set(p.tip, -p.turn, p.roll);
      fish.scale.setScalar(0.9 * p.size);
      const beat = life * (3.2 + 4.5 * p.effort);
      tail.rotation.y = 0.42 * sin(beat) * (0.5 + 0.5 * p.effort);
      pair.scale.z = other.scale.z = 1 + 0.06 * sin(beat * 2);
      back.rotation.x = 0.08 * sin(beat * 0.5);
      arms.forEach((arm, i) => {
        const side = i ? 1 : -1;
        arm.rotation.z = side * (-0.35 + 0.42 * sin(beat * 0.8 + i * 0.6));
        arm.rotation.y = side * -0.35;
      });
      const wide = p.eyes === "wide" ? 1.16 : 1;
      const blink = p.eyes !== "shut" && p.eyes !== "happy" && life % 4.3 > 4.17 ? 1 : 0;
      for (const [i, { eye, pupil, lid, under }] of eyes.entries()) {
        const side = i ? 1 : -1;
        eye.scale.setScalar(wide);
        // Facing you the eyes meet; side on, the near one rolls round to keep you in sight.
        const facing = clamp01((Math.abs(p.turn) - 1.2) / 0.8);
        pupil.rotation.set(-0.5 * p.gazeY, -0.55 * p.gazeX + side * (0.42 * facing - 0.5 * (1 - facing)), 0);
        const small = p.eyes === "wide" ? 0.72 : 1;
        pupil.scale.set(small, small, 1.04);
        // 0: lid tucked back over the crown; 1: closed.
        const shut = p.eyes === "shut" || blink ? 1 : p.eyes === "happy" ? -0.1 : p.eyes === "wide" ? -0.1 : 0.12;
        lid.rotation.x = 1.5 - shut * 2.3;
        under.rotation.x = PI + (p.eyes === "happy" ? 0.12 : p.eyes === "shut" || blink ? 0.45 : -0.5);
      }
      lips.scale.set(1 + 0.35 * p.mouth, 0.45 + 1.15 * p.mouth, 1);
      mouth.set(-sin(-p.turn) * 0.16 + p.x, p.y - 0.05, -cos(p.turn) * 0.16 + p.z);
      weeds.children.forEach((leaf, i) => (leaf.rotation.z = 0.14 * sin(life * 1.3 + i * 2) - slope.value.x * 1.2));
    },
    slosh(x, z, ripple, life) {
      const n = slope.value.set(x + ripple * 0.35 * sin(life * 13), 1, z + ripple * 0.35 * cos(life * 11)).normalize();
      top.position.copy(n).multiplyScalar(LEVEL);
      top.quaternion.setFromUnitVectors(UP, n);
    },
    splash(force) {
      for (let i = 0; i < Math.round(5 + 9 * force); i++) {
        const speck = take(drops);
        if (!speck) return;
        const a = Math.random() * 2 * PI;
        speck.mesh.position.set(cos(a) * 0.1, LEVEL + 0.09, sin(a) * 0.1);
        speck.v.set(cos(a) * (0.25 + Math.random() * 0.5), 1.1 + Math.random() * 1.1 * force, sin(a) * 0.4 - 0.5 * force * Math.random());
        speck.mesh.scale.setScalar(0.6 + Math.random() * 0.9);
        speck.left = 0.9;
        speck.mesh.visible = true;
      }
    },
    bubbles(count) {
      for (let i = 0; i < count; i++) {
        const speck = take(airs);
        if (!speck) return;
        speck.mesh.position.copy(mouth).add(new THREE.Vector3((Math.random() - 0.5) * 0.03, 0, (Math.random() - 0.5) * 0.03));
        speck.v.set((Math.random() - 0.5) * 0.05, 0.16 + Math.random() * 0.12, (Math.random() - 0.5) * 0.05);
        speck.mesh.scale.setScalar(0.5 + Math.random() * 0.75);
        speck.left = 1.6;
        speck.mesh.visible = true;
      }
    },
    tick(dt) {
      for (const speck of drops) {
        if (speck.left <= 0) continue;
        speck.left -= dt;
        speck.v.y -= 5.2 * dt;
        speck.mesh.position.addScaledVector(speck.v, dt);
        if (speck.left <= 0) speck.mesh.visible = false;
      }
      for (const speck of airs) {
        if (speck.left <= 0) continue;
        speck.left -= dt;
        speck.mesh.position.addScaledVector(speck.v, dt);
        if (speck.left <= 0 || speck.mesh.position.y > LEVEL) {
          speck.left = 0;
          speck.mesh.visible = false;
        }
      }
    },
    dispose() {
      for (const mesh of [water, top, glass, lip]) (mesh.material as THREE.Material).dispose();
      wet.dispose();
      air.dispose();
    },
  };
}

const UP = new THREE.Vector3(0, 1, 0);
