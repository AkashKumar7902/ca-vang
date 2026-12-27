// The many on the pavements: two draws for each kind of person, however many stand there. They are
// not fused into the street, so they can live a little: each rocks to their own time as if afloat,
// turns their head after the taxi as it goes by, and gives a start when a horn sounds.
import * as THREE from "three";
import { Kit } from "../kit";
import { C, type Look } from "../look";
import { NECK, crownOf, figure, head, sizeOf, type Who } from "./figure";
import { PASSERS } from "./paint";

const { PI, sin, cos, min, max, exp } = Math;
const wrap = (a: number) => Math.atan2(sin(a), cos(a));
/** Seconds a start lasts, and seconds of being glad. */
const START = 0.42;
const GLAD = 1.1;

interface One {
  kind: number;
  x: number;
  y: number;
  z: number;
  ry: number;
  beat: number;
  turn: number;
  /** Seconds until their start begins (they do not all jump at once); below 0, none is due. */
  wait: number;
  /** Seconds of a start still to go. */
  jump: number;
  /** Seconds of gladness still to go. */
  glad: number;
}

export class Folk {
  readonly node = new THREE.Group();
  private readonly bodies: THREE.InstancedMesh[];
  private readonly heads: THREE.InstancedMesh[];
  private readonly sizes: number[];
  private readonly all: One[] = [];
  /** Where the eye was when it last drew us: the taxi. */
  private readonly taxi = new THREE.Vector3(0, 0, 1e6);
  private last: number | null = null;
  /** Seconds for which everybody looks at the taxi, however far it is. */
  private staring = 0;
  private readonly m = new THREE.Matrix4();
  private readonly n = new THREE.Matrix4();
  private readonly place = new THREE.Vector3();
  private readonly spin = new THREE.Quaternion();
  private readonly euler = new THREE.Euler(0, 0, 0, "YXZ");
  private readonly scale = new THREE.Vector3(1, 1, 1);

  /**
   * `most`: how many of one kind at the most. `quiet` 0 to 1: how far their colours step back towards
   * the street's stone, as street.ts does with all that stands along the road (its QUIET), so that the
   * lights and the traffic stay in front. `cast`: who they are; `add` deals them out by number.
   */
  constructor(
    look: Look,
    private readonly most = 24,
    quiet = 0,
    private readonly cast: readonly Who[] = PASSERS,
  ) {
    const mesh = (kit: Kit) => {
      const made = new THREE.InstancedMesh(hushed(kit.build(), quiet), look.solid, most);
      made.count = 0;
      made.frustumCulled = false;
      this.node.add(made);
      return made;
    };
    this.sizes = cast.map(sizeOf);
    this.bodies = cast.map((who) => {
      const kit = new Kit();
      figure(kit, who, true);
      return mesh(kit);
    });
    this.heads = cast.map((who) => {
      const kit = new Kit();
      head(kit, who, crownOf(who));
      return mesh(kit);
    });
    // whoever draws us is looking from the taxi
    this.bodies[0].onBeforeRender = (_renderer, _scene, camera) => this.taxi.setFromMatrixPosition(camera.matrixWorld);
  }

  /** Stands somebody at a spot, in metres; `ry` as a node's rotation.y, 0 looking along -z. */
  add(kind: number, x: number, y: number, z: number, ry: number) {
    const k = ((kind % this.cast.length) + this.cast.length) % this.cast.length;
    if (this.all.filter((each) => each.kind === k).length >= this.most) return;
    this.all.push({ kind: k, x, y, z, ry, beat: (this.all.length * 2.399) % (2 * PI), turn: 0, wait: -1, jump: 0, glad: 0 });
    this.set(0, 0, true);
  }

  /** A horn, a squeal of brakes: everybody within `reach` metres of the taxi gives a start. */
  startle(reach = 20) {
    for (const each of this.all) {
      if ((each.x - this.taxi.x) ** 2 + (each.z - this.taxi.z) ** 2 > reach * reach || each.jump > 0) continue;
      each.wait = 0.04 + 0.2 * ((each.beat * 7.3) % 1);
    }
  }

  /** That was well driven: whoever is within `reach` metres bobs twice and rocks, each in their own time. */
  cheer(reach = 20) {
    for (const each of this.all) {
      if ((each.x - this.taxi.x) ** 2 + (each.z - this.taxi.z) ** 2 < reach * reach) each.glad = GLAD + 0.3 * ((each.beat * 5.1) % 1);
    }
  }

  /** That was not: every head in the street turns to the taxi and stays on it for `seconds`. */
  stare(seconds = 1.6) {
    this.staring = seconds;
  }

  /**
   * Every frame. `life`: a clock that never stops, in seconds; `still`: no motion of any kind.
   * `sight`: how near the taxi must be, in metres, for somebody to look at it.
   */
  tick(life: number, still = false, sight = 17) {
    const dt = this.last === null ? 0 : min(0.1, max(0, life - this.last));
    this.last = life;
    this.staring = max(0, this.staring - dt);
    this.set(life, dt, still, sight);
  }

  private set(life: number, dt: number, still: boolean, sight = 17) {
    const used = this.cast.map(() => 0);
    for (const each of this.all) {
      const [dx, dz] = [this.taxi.x - each.x, this.taxi.z - each.z];
      const sees = !still && (this.staring > 0 || dx * dx + dz * dz < sight * sight);
      const turn = sees ? min(1.35, max(-1.35, wrap(Math.atan2(-dx, -dz) - each.ry))) : 0;
      each.turn = still ? 0 : each.turn + (turn - each.turn) * (1 - exp(-(this.staring > 0 ? 9 : 3.4) * dt));
      each.glad = max(0, each.glad - dt);
      // above GLAD they have not begun yet: nobody is glad at the same moment as their neighbour
      const joy = each.glad <= GLAD ? each.glad / GLAD : 0;
      if (each.wait >= 0 && (each.wait -= dt) < 0) each.jump = START;
      each.jump = max(0, each.jump - dt);
      const up = still ? 0 : (each.jump > 0 ? 0.1 * sin((1 - each.jump / START) * PI) : 0) + 0.08 * joy * Math.abs(sin((1 - joy) * 2 * PI)) + 0.012 * sin(life * 1.7 + each.beat);
      const size = this.sizes[each.kind];
      // the body turns a third of the way, the head the rest
      this.euler.set(0, each.ry + each.turn * 0.3, still ? 0 : 0.024 * sin(life * 1.13 + each.beat * 1.7) + 0.09 * joy * sin((1 - joy) * 4 * PI));
      this.m.compose(this.place.set(each.x, each.y + up, each.z), this.spin.setFromEuler(this.euler), this.scale.setScalar(1));
      this.bodies[each.kind].setMatrixAt(used[each.kind], this.m);
      this.euler.set(0, each.turn * 0.7, still ? 0 : 0.04 * sin(life * 0.83 + each.beat * 1.3));
      this.n.compose(this.place.set(0, NECK * size, 0), this.spin.setFromEuler(this.euler), this.scale.setScalar(size));
      this.heads[each.kind].setMatrixAt(used[each.kind]++, this.m.multiply(this.n));
    }
    for (const [i, count] of used.entries()) {
      for (const mesh of [this.bodies[i], this.heads[i]]) {
        mesh.count = count;
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  dispose() {
    for (const mesh of [...this.bodies, ...this.heads]) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
  }
}

/** Towards one warm stone colour, keeping what is light light and what is dark dark: street.ts's own rule. */
function hushed(geometry: THREE.BufferGeometry, quiet: number) {
  if (quiet <= 0 || !geometry.attributes.color) return geometry;
  const { color } = geometry.attributes;
  const [c, calm] = [new THREE.Color(), new THREE.Color(C.calm)];
  for (let i = 0; i < color.count; i++) {
    c.fromBufferAttribute(color, i);
    const light = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;
    c.lerp(calm.clone().multiplyScalar(0.25 + light * 1.15), quiet);
    color.setXYZ(i, c.r, c.g, c.b);
  }
  return geometry;
}
