// Rain: threads of it in the air, drops on the windscreen that the wipers take away, a wet road, and the
// canvas roof pulled shut. Four draws, each worked out on the graphics card from one clock.
import * as THREE from "three";
import { Kit } from "./kit";
import { C, type Look } from "./look";

const HEAD = "precision highp float;";
const DICE = "float dice(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }";

/** The box of air round the eye that it rains in, in metres. */
const BOX = [13, 8, 15] as const;
const THREADS = { full: 520, lite: 200 };
/** Seconds from one sweep to the next, and the sweep itself. */
export const WIPES = { every: 1.7, sweep: 1.1 };

export class Rain {
  /** Hangs in the street. */
  readonly out = new THREE.Group();
  /** Hangs in the car. */
  readonly inside = new THREE.Group();
  private readonly threads: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly glass: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly road: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly roof: THREE.Mesh;
  private readonly clock = { value: 0 };
  private readonly wet = { value: 0 };
  private readonly swept = { value: 0 };
  private readonly shine = { value: new THREE.Color() };
  private readonly eye = { value: new THREE.Vector3() };
  private readonly car = { value: new THREE.Matrix4() };

  constructor(look: Look, lite: boolean) {
    /* threads */
    const count = lite ? THREADS.lite : THREADS.full;
    const strip = new THREE.InstancedBufferGeometry();
    strip.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    strip.setIndex([0, 1, 2, 0, 2, 3]);
    strip.setAttribute("seed", new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: count * 3 }, () => Math.random())), 3));
    strip.instanceCount = count;
    this.threads = new THREE.Mesh(
      strip,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { clock: this.clock, wet: this.wet, eye: this.eye, car: this.car, shine: this.shine },
        vertexShader: `${HEAD}
          attribute vec3 seed; uniform float clock, wet; uniform vec3 eye; uniform mat4 car; varying float a;
          void main() {
            vec3 box = vec3(${BOX.map((n) => n.toFixed(1)).join(",")});
            vec3 fall = vec3(0.9, -11.0, 0.5) * (0.85 + 0.3 * seed.x);
            vec3 p = mod(seed * box + fall * clock - eye, box) - 0.5 * box;
            vec3 at = p + eye;
            // none falls inside the car
            vec3 c = (car * vec4(at, 1.0)).xyz;
            float in_ = step(abs(c.x), 1.0) * step(-2.0, c.z) * step(c.z, 2.4) * step(c.y, 2.6);
            float far = length(p.xz);
            a = (1.0 - in_) * smoothstep(0.7, 1.6, far) * (1.0 - smoothstep(4.5, 7.0, far)) * step(seed.y, wet);
            vec3 way = normalize(fall);
            vec3 across = normalize(cross(way, p + vec3(0.001)));
            at += across * position.x * (0.0035 + 0.0011 * far) + way * position.y * -0.55;
            gl_Position = a > 0.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
          }`,
        fragmentShader: `${HEAD} varying float a; uniform vec3 shine; void main() { gl_FragColor = vec4(mix(shine, vec3(1.0), 0.55), 0.34 * a); \n#include <colorspace_fragment>\n }`,
      }),
    );
    this.threads.frustumCulled = false;
    this.threads.renderOrder = 4;

    /* the windscreen: x across, y up along the glass, in metres from its lower edge */
    const pane = new THREE.BufferGeometry();
    const [foot, top] = [[1.03, -1.185], [1.79, -0.525]];
    pane.setAttribute("position", new THREE.Float32BufferAttribute([-0.83, ...foot, 0.83, ...foot, 0.69, ...top, -0.69, ...top], 3));
    pane.setAttribute("at", new THREE.Float32BufferAttribute([-0.83, 0, 0.83, 0, 0.69, 1.006, -0.69, 1.006], 2));
    pane.setIndex([0, 1, 2, 0, 2, 3]);
    this.glass = new THREE.Mesh(
      pane,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { clock: this.clock, wet: this.wet, swept: this.swept, shine: this.shine },
        vertexShader: "attribute vec2 at; varying vec2 g; void main() { g = at; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `${HEAD}
          varying vec2 g; uniform float clock, wet, swept; uniform vec3 shine; ${DICE}
          const float EVERY = ${WIPES.every.toFixed(2)}, SWEEP = ${WIPES.sweep.toFixed(2)};
          // Seconds since a blade last came over this spot; long ago where none reaches.
          float dry(vec2 pivot) {
            vec2 d = g - pivot;
            float r = length(d), a = atan(d.y, d.x);
            if (r < 0.08 || r > 0.54 || a < 0.05 || a > 1.8) return 9.0;
            float up = asin(pow(clamp((a - 0.05) / 1.75, 0.0, 1.0), 0.833)) / 3.14159 * SWEEP;
            float down = SWEEP - up;
            return swept >= down ? swept - down : swept >= up ? swept - up : swept + EVERY - down;
          }
          float drops(vec2 p, float size, float since) {
            vec2 cell = floor(p / size), f = fract(p / size) - 0.5;
            float n = dice(cell + size * 71.0);
            // each comes down at its own moment and dries at its own
            float beat = fract(clock * 0.12 + n * 7.0);
            float r = 0.13 + 0.22 * fract(n * 31.0);
            vec2 off = (vec2(fract(n * 17.0), fract(n * 53.0)) - 0.5) * 0.4;
            float there = step(0.5, fract(n * 91.0)) * step(n * 1.5, since) * smoothstep(1.0, 0.9, beat) * smoothstep(0.0, 0.03, beat);
            vec2 q = (f - off) / r;
            float d = length(q);
            // a drop is a small lens: dark above, bright below
            return there * smoothstep(1.0, 0.75, d) * (0.35 + 0.65 * smoothstep(0.3, -0.8, q.y));
          }
          void main() {
            float since = min(dry(vec2(-0.52, 0.0)), dry(vec2(0.16, 0.0)));
            float a = max(drops(g, 0.05, since), drops(g + 3.7, 0.027, since * 0.8)) * wet;
            if (a < 0.01) discard;
            gl_FragColor = vec4(mix(shine, vec3(1.0), 0.5), 0.5 * a);
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.glass.renderOrder = 5;

    /* the road, wet: it darkens near by and gives back the sky far off */
    this.road = new THREE.Mesh(
      new THREE.PlaneGeometry(170, 170).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2,
        uniforms: { wet: this.wet, eye: this.eye, shine: this.shine },
        vertexShader: "varying vec3 p; void main() { vec4 w = modelMatrix * vec4(position, 1.0); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: `${HEAD}
          varying vec3 p; uniform float wet; uniform vec3 eye, shine; ${DICE}
          float noise(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(dice(i), dice(i + vec2(1, 0)), f.x), mix(dice(i + vec2(0, 1)), dice(i + vec2(1, 1)), f.x), f.y); }
          void main() {
            vec3 d = eye - p; float far = length(d);
            float low = pow(1.0 - clamp(d.y / far, 0.0, 1.0), 5.0);
            float pool = smoothstep(0.42, 0.62, noise(p.xz * vec2(0.55, 0.32)) * 0.7 + noise(p.xz * 1.7) * 0.3);
            float back = low * (0.3 + 0.7 * pool);
            vec3 c = mix(vec3(0.02, 0.025, 0.045), shine, clamp(back * 1.15, 0.0, 1.0));
            gl_FragColor = vec4(c, wet * (0.3 + 0.4 * back) * (1.0 - smoothstep(35.0, 75.0, far)));
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.road.position.y = 0.024;
    this.road.renderOrder = 0;
    this.road.visible = !lite;
    this.out.add(this.threads, this.road);

    /* the canvas over your head: it is rolled up behind you and slides forward */
    const canvas = new Kit().box(1.06, 0.025, 1.9, C.roofLining, 0, 0, -0.95);
    for (let i = 0; i < 5; i++) canvas.box(1.06, 0.03, 0.035, C.pillar, 0, -0.018, -0.15 - i * 0.4);
    this.roof = new THREE.Mesh(canvas.build(), look.solid);
    this.roof.position.set(0, 1.885, 1.42);
    this.inside.add(this.glass, this.roof);
    this.inside.traverse((each) => each.layers.set(1));
    this.threads.layers.set(1);
    this.set(0);
  }

  /** How hard it rains, 0 to 1. */
  set(wet: number) {
    this.wet.value = wet;
    this.out.visible = this.glass.visible = wet > 0.01;
    this.roof.visible = wet > 0.01;
    this.roof.scale.z = Math.max(0.01, Math.min(1, wet * 2.2));
  }

  /** `swept`: seconds since the wipers last set off. */
  tick(dt: number, swept: number, eye: THREE.Vector3, car: THREE.Object3D, shine: THREE.Color) {
    this.clock.value = (this.clock.value + dt) % 600;
    this.swept.value = swept;
    this.eye.value.copy(eye);
    this.car.value.copy(car.matrixWorld).invert();
    this.shine.value.copy(shine);
    this.road.position.x = car.position.x;
    this.road.position.z = car.position.z;
  }

  dispose() {
    for (const mesh of [this.threads, this.glass, this.road]) mesh.material.dispose();
  }
}
