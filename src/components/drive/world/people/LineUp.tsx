"use client";
// The line-up: everybody the puppet guild has carved, side by side, so they can be judged by eye.
// A development sheet, not part of the product. In the address:
//   ?view=cast     the people of the pavement, moving (default)
//   ?view=riders   the twelve riders of the swarm, coming and going
//   ?view=street   all of them where they will stand, from the taxi's seat (&place=amber and the rest)
//   ?view=close    faces, near
//   ?view=folk     the pavement's people: they start, they are glad, they stare, by the clock
//   &old=1         the same picture with the builders the world uses today, to compare
//   &black=1       outlines only: who is who without colour or face?
//   &lite=1        as on a machine without a graphics card: the light painted in
//   &t=2.4         holds the clock at that second, for a picture that can be taken twice
import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { SceneId } from "@/lib/drive/types";
import { Kit, M, bakeLight } from "../kit";
import { C, LIGHT, type Look, makeLook } from "../look";
import { raiseStreet } from "../street";
import { bike, makeActor, shadow, standing as oldStanding, type Load } from "../traffic";
import { CAST, Folk, HAWKER, PASSERS, bunch, bust, child, flag, float, heed, perched, person, reach, rider, sitting, stride, walker, watch, wave, type Person, type Who } from "./index";

const { PI, sin } = Math;
const KERB = 0.16;

interface Stage {
  scene: THREE.Scene;
  eye: THREE.PerspectiveCamera;
  labels: { text: string; at: THREE.Vector3 }[];
  act(life: number, dt: number): void;
}

function lights(scene: THREE.Scene) {
  const sun = new THREE.DirectionalLight(LIGHT.sun, LIGHT.sunPower);
  sun.position.set(...LIGHT.sunFrom);
  scene.add(new THREE.HemisphereLight(LIGHT.sky, LIGHT.ground, LIGHT.ambient), sun);
}

function floor(scene: THREE.Scene, look: Look, black: boolean) {
  scene.background = new THREE.Color(black ? "#ffffff" : C.haze);
  if (black) return;
  const kit = new Kit();
  kit.box(80, 0.2, 80, C.walk, 0, -0.1, 0);
  scene.add(new THREE.Mesh(kit.build(), look.solid));
}

/** How many triangles somebody is made of. */
function triangles(node: THREE.Object3D) {
  let count = 0;
  node.traverse((each) => {
    if (each instanceof THREE.Mesh && each.material !== undefined && each.geometry.attributes.position) count += each.geometry.attributes.position.count / 3;
  });
  return Math.round(count);
}

const NAMES = Object.keys(CAST) as (keyof typeof CAST)[];

/** As the pavement and the stalls draw people today. */
function oldOnes(look: Look, i: number): THREE.Object3D {
  if (i % 5 === 0) return makeActor(look, "hat").node;
  if (i % 5 === 3) return makeActor(look, "walker").node;
  const kit = new Kit();
  if (i % 5 === 4) {
    kit.rod(0.15, 0.19, 0.32, C.stool[i % 3], 0, 0.16, 0, {}, 8);
    kit.add(new THREE.CapsuleGeometry(0.17, 0.3, 3, 8), C.shirts[i % C.shirts.length], 0, 0.66, 0);
    kit.ball(0.125, C.skin, 0, 1.07, 0).add(new THREE.SphereGeometry(0.14, 9, 6, 0, 2 * PI, 0, 1.7), C.hair, 0, 1.09, 0);
    kit.box(0.3, 0.13, 0.4, C.trousers[i % 4], 0, 0.4, -0.2).box(0.26, 0.3, 0.12, C.trousers[i % 4], 0, 0.17, -0.38);
  } else oldStanding(kit, { shirt: C.shirts[i % C.shirts.length], trousers: C.trousers[i % C.trousers.length], helmet: "" }, i % 5 === 2);
  return new THREE.Mesh(kit.build(), look.solid);
}

/** Everybody on foot, in a row, each doing what they do. */
function cast(look: Look, old: boolean, black: boolean): Stage {
  const scene = new THREE.Scene();
  lights(scene);
  floor(scene, look, black);
  const labels: Stage["labels"] = [];
  const people: { name: string; made: Person }[] = [];
  const gap = 1.0;
  const slots = NAMES.length + 4;
  const first = (-(slots - 1) * gap) / 2 - 0.5;
  const shade = (x: number) => {
    if (black) return;
    const mesh = shadow(look, 0.62, 0.62);
    mesh.position.set(x + 0.1, 0.012, 0.08);
    scene.add(mesh);
  };
  const cost: Record<string, number> = {};
  NAMES.forEach((name, i) => {
    const x = first + i * gap;
    if (old) {
      const made = oldOnes(look, i);
      made.position.set(x, 0, 0);
      scene.add(made);
      return;
    }
    const made = person(look, CAST[name] as Who, name === "balloons" ? (kit) => bunch(kit) : name === "guard" ? (kit) => flag(kit) : undefined);
    made.node.position.set(x, 0, 0);
    scene.add(made.node);
    people.push({ name, made });
    cost[name] = triangles(made.node);
    shade(x);
    labels.push({ text: name, at: new THREE.Vector3(x, -0.1, 0) });
  });
  // the two who cross the road in the timelines, walking on the spot, and the man on the low stool
  const walkers = old
    ? []
    : (["hat", "walker"] as const).map((kind, i) => {
        const made = walker(look, kind);
        const x = first + (NAMES.length + i) * gap + (i ? 1.05 : 0.55);
        made.body.position.set(x, 0, 0);
        made.body.rotation.y = -0.95;
        scene.add(made.body);
        cost[kind === "hat" ? "walking vendor" : "walking pupil"] = triangles(made.body);
        shade(x);
        labels.push({ text: kind === "hat" ? "crosses: vendor" : "crosses: pupil", at: new THREE.Vector3(x, -0.1, 0) });
        return made;
      });
  if (!old) {
    const kit = new Kit();
    const x = first + (NAMES.length + 2) * gap + 1.35;
    kit.inside(x, 0, 0, 0.5, () => {
      kit.rod(0.15, 0.19, 0.32, C.stool[0], 0, 0.16, 0, {}, 8);
      perched(kit, CAST.uncle as Who);
    });
    kit.inside(x + 1.0, 1.06, 0, 0.3, () => bust(kit, { ...(CAST.clerk as Who), hat: "cap", cap: "#2f9e73" }));
    labels.push({ text: "at a wheel", at: new THREE.Vector3(x + 1.0, -0.1, 0) });
    const mesh = new THREE.Mesh(kit.build(), look.solid);
    scene.add(mesh);
    cost.perched = triangles(mesh);
    labels.push({ text: "on a stool", at: new THREE.Vector3(x, -0.1, 0) });
  }
  const eye = new THREE.PerspectiveCamera(17, 1, 0.1, 200);
  eye.position.set(0.55, 1.5, -30);
  eye.lookAt(0.55, 0.86, 0);
  eye.userData = { cost, wide: slots * gap + 2.4, far: 30 };
  return {
    scene,
    eye,
    labels,
    act(life, dt) {
      // something to look at, going to and fro in front of them
      const [tx, tz] = [9 * sin(life * 0.7), -7];
      for (const { name, made } of people) {
        float(made, life);
        watch(made, tx, tz, dt);
        if (name === "baker") wave(made, sin(life * 0.9) > -0.2 ? 1 : 0, life, dt);
        else if (name === "balloons") made.arm.rotation.z = 0.2 + 0.05 * sin(life * 1.3);
        else if (name === "officer") reach(made, sin(life * 0.6) > 0 ? 1.55 : 0.1, 0, 0, dt);
        else if (name === "guard") reach(made, 2.5, 0, 0.12 * sin(life * 3), dt);
        else if (name === "pupil" || name === "pupilGirl") reach(made, sin(life * 0.8 + (name === "pupil" ? 0 : 2)) > 0.3 ? 2.6 + 0.3 * sin(life * 10) : 0.1, 0, 0, dt);
      }
      walkers.forEach((made, i) => {
        // exactly what world.ts does to a walker
        const s = life * 30 + i * 14;
        const swing = 0.5 * sin(s * 0.16);
        made.legs.forEach((leg, k) => (leg.rotation.x = k ? swing : -swing));
        made.body.position.y = 0.02 * Math.abs(sin(s * 0.16));
      });
    },
  };
}

const LOADS: Load[] = ["none", "friend", "none", "box", "none", "child", "none", "friend", "sacks", "none", "none", "tree"];

/** One motorbike of the swarm with its people on it, the new way or the way the world does it today. */
function mount(look: Look, i: number, old: boolean): THREE.Mesh {
  const kit = new Kit();
  const who = rider(i);
  const paint = C.scooters[i % C.scooters.length];
  const load = LOADS[i % LOADS.length];
  if (old) bike(kit, paint, { shirt: C.shirts[(i * 3) % C.shirts.length], trousers: C.trousers[i % C.trousers.length], helmet: C.helmets[(i * 5) % C.helmets.length] }, load, i + 3);
  else {
    // boxes, sacks and trees are bike()'s own and come back once it calls these builders itself
    bike(kit, paint, null, "none", i + 3);
    sitting(kit, who, 0.86, 0.14, 0.48, (i + 3) % 3 === 0);
    if (load === "friend") sitting(kit, rider(i + 5), 0.9, 0.52, 0.28);
    if (load === "child") kit.inside(0, 0.36, -0.22, 0, () => child(kit, { shirt: "#ffd23f", trousers: who.trousers, helmet: "#ee6f9a" }));
  }
  return new THREE.Mesh(kit.build(), look.solid);
}

function riders(look: Look, old: boolean, black: boolean): Stage {
  const scene = new THREE.Scene();
  lights(scene);
  floor(scene, look, black);
  const labels: Stage["labels"] = [];
  const cost: Record<string, number> = {};
  for (let i = 0; i < 12; i++) {
    for (const row of [0, 1]) {
      const mesh = mount(look, i, old);
      const x = (i - 5.5) * 1.5;
      mesh.position.set(x, 0, row ? 3.6 : 0);
      // the near row comes towards us, a little turned; the far row rides away
      mesh.rotation.y = row ? PI - 0.4 : 0.5;
      scene.add(mesh);
      if (!black) {
        const shade = shadow(look, 0.8, 2.2);
        shade.position.set(x, 0.012, row ? 3.6 : 0);
        shade.rotation.z = mesh.rotation.y;
        scene.add(shade);
      }
      if (!row) cost[`${i} ${rider(i).ride}`] = triangles(mesh);
    }
    if (!old) labels.push({ text: `${rider(i).ride}${LOADS[i] === "friend" ? " + friend" : LOADS[i] === "child" ? " + child" : ""}`, at: new THREE.Vector3((i - 5.5) * 1.5, -0.1, -0.7) });
  }
  const eye = new THREE.PerspectiveCamera(19, 1, 0.1, 200);
  eye.position.set(0, 3.9, -31);
  eye.lookAt(0, 0.95, 1.5);
  eye.userData = { cost, wide: 19.5, far: 31 };
  return { scene, eye, labels, act() {} };
}

/** Faces, near: is the paint where it should be? */
function close(look: Look, black: boolean): Stage {
  const scene = new THREE.Scene();
  lights(scene);
  floor(scene, look, black);
  const made = (["vendor", "officer", "pupilGirl", "clerk", "uncle", "student", "auntie"] as const).map((name, i) => {
    const one = person(look, CAST[name] as Who);
    one.node.position.set((i - 3) * 0.86, 0, 0);
    one.node.rotation.y = (i - 3) * -0.2;
    scene.add(one.node);
    return one;
  });
  const eye = new THREE.PerspectiveCamera(20, 1, 0.1, 100);
  eye.position.set(0, 1.3, -9.4);
  eye.lookAt(0, 0.9, 0);
  eye.userData = { wide: 6.6, far: 9.4 };
  return { scene, eye, labels: [], act: (life) => made.forEach((one) => float(one, life)) };
}

/** The pavement's own people in a row: at second 2 of every 9 they start, at 5 they are glad, at 8 they stare. */
function passers(look: Look, black: boolean): Stage {
  const scene = new THREE.Scene();
  lights(scene);
  floor(scene, look, black);
  const folk = new Folk(look, 4, 0);
  for (let i = 0; i < PASSERS.length; i++) folk.add(i, (i - (PASSERS.length - 1) / 2) * 1.25, 0, 0, PI + (i % 3 ? 0.9 : -0.7));
  scene.add(folk.node);
  const eye = new THREE.PerspectiveCamera(20, 1, 0.1, 100);
  eye.position.set(0, 1.5, -14);
  eye.lookAt(0, 0.85, 0);
  eye.userData = { wide: 12.5, far: 14 };
  let last = -1;
  return {
    scene,
    eye,
    labels: [],
    act(life) {
      const second = Math.floor(life) % 9;
      if (second !== last) {
        if (second === 2) folk.startle(40);
        if (second === 5) folk.cheer(40);
        if (second === 8) folk.stare(1);
      }
      last = second;
      folk.tick(life, false, 0);
    },
  };
}

/** Everybody where they will stand, seen from the seat beside the goldfish, without the car round it. */
function street(look: Look, old: boolean, place: SceneId): Stage {
  const scene = new THREE.Scene();
  lights(scene);
  scene.background = new THREE.Color(C.skyLow);
  scene.fog = new THREE.Fog(C.haze, LIGHT.hazeFrom, LIGHT.hazeTo);
  const job = raiseStreet(look, place);
  let step = job.next();
  while (!step.done) step = job.next();
  const built = step.value;
  built.lights({ ns: "red", ew: "green", count: 12 } as never);
  scene.add(built.node);
  const car = { x: 35 * M, z: 250 * M };

  // those waiting beside and ahead of us, those crossing, those coming the other way
  const spots: [number, number, number][] = [
    [-22, 212, 0], [84, 222, 0], [-64, 236, 0], [8, 176, 0], [70, 170, 0], [-30, 168, 0],
    [-170, 34, -PI / 2], [-60, 52, -PI / 2], [120, -40, PI / 2], [-40, -230, PI], [-70, -300, PI], [-34, -380, PI],
  ];
  spots.forEach(([x, y, ry], i) => {
    const mesh = mount(look, i, old);
    mesh.position.set(x * M, 0, y * M);
    mesh.rotation.y = ry;
    scene.add(mesh);
    const shade = shadow(look, 0.8, 2.2);
    shade.position.set(x * M + 0.1, 0.03, y * M + 0.08);
    shade.rotation.z = ry;
    scene.add(shade);
  });

  const acts: ((life: number, dt: number) => void)[] = [];
  const folk = old ? null : new Folk(look, 12, 0.3);
  const roll = (i: number) => ((i * 9301 + 49297) % 233280) / 233280;
  let n = 0;
  for (const side of [-1, 1]) {
    for (let y = 236; y > -900; y -= 38 + 44 * roll(n)) {
      if (Math.abs(y) < 120) continue;
      const [x, z] = [side * (118 + 44 * roll(n + 7)) * M, y * M];
      const ry = roll(n + 3) * 6.28;
      if (folk) folk.add(n % 4 === 3 ? HAWKER : n, x, KERB, z, ry);
      else {
        const one = oldOnes(look, n % 5 === 0 || n % 5 === 3 ? n + 1 : n);
        one.position.set(x, KERB, z);
        one.rotation.y = ry;
        scene.add(one);
      }
      n++;
    }
  }
  if (folk) {
    scene.add(folk.node);
    acts.push((life) => {
      if (Math.floor(life) % 9 === 2 && life % 1 < 0.05) folk.startle();
      if (Math.floor(life) % 9 === 5 && life % 1 < 0.05) folk.cheer();
      if (Math.floor(life) % 9 === 8 && life % 1 < 0.05) folk.stare();
      folk.tick(life);
    });
  }

  if (!old) {
    const stand = (who: Who, x: number, y: number, to: readonly [number, number]) => {
      const made = person(look, who);
      made.node.position.set(x * M, KERB, y * M);
      made.node.rotation.y = Math.atan2(-(to[0] - x), -(to[1] - y));
      scene.add(made.node);
      acts.push((life, dt) => {
        float(made, life);
        heed(made, dt);
      });
      return made;
    };
    const officer = stand(CAST.officer as Who, -116, 150, [0, 0]);
    const baker = stand(CAST.baker as Who, 150, 168, [35, 250]);
    stand(CAST.pupil as Who, 122, 204, [35, 250]);
    stand(CAST.pupilGirl as Who, 138, 190, [122, 204]);
    stand(CAST.student as Who, -124, 196, [0, 196]);
    stand({ ...(CAST.vendor as Who), carries: true }, 120, 128, [0, 128]);
    acts.push((life, dt) => reach(officer, sin(life * 0.6) > 0 ? 1.55 : 0.1, 0, 0, dt));
    acts.push((life, dt) => wave(baker, 1, life, dt));
    // the vendor, crossing far up the street
    const crossing = walker(look, "hat");
    crossing.body.rotation.y = PI / 2;
    scene.add(crossing.body);
    acts.push((life) => {
      const s = life * 30;
      crossing.body.position.set((90 - ((s * 0.6) % 180)) * M, 0, -140 * M);
      stride(crossing.person, s, true);
    });
  }

  const eye = new THREE.PerspectiveCamera(56, 1, 0.06, 900);
  eye.rotation.order = "YXZ";
  eye.position.set(car.x + 0.3, 1.4, car.z + 0.9);
  eye.rotation.set(-0.075, 0.15, 0);
  return { scene, eye, labels: [], act: (life, dt) => acts.forEach((act) => act(life, dt)) };
}

export function LineUp() {
  const holder = useRef<HTMLDivElement>(null);
  const names = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!holder.current) return;
    // A canvas of its own every time: one whose picture was given up for good cannot be drawn on again.
    const node = document.createElement("canvas");
    node.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    holder.current.append(node);
    const stop = show(node, names.current);
    return () => {
      stop();
      node.remove();
    };
  }, []);

  return (
    <main style={{ position: "fixed", inset: 0, background: C.haze }}>
      <div ref={holder} style={{ position: "absolute", inset: 0 }} />
      <div ref={names} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />
    </main>
  );
}

/** Which card draws this: a line-up painted by the processor says nothing about the real thing. */
function gpuName(renderer: THREE.WebGLRenderer): string {
  const gl = renderer.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}

/** Puts the picture asked for on the canvas; what it returns takes it down again. */
function show(node: HTMLCanvasElement, names: HTMLDivElement | null): () => void {
  const asked = new URLSearchParams(window.location.search);
  const [view, old, black, held] = [asked.get("view") ?? "cast", asked.has("old"), asked.has("black"), asked.get("t")];
  const renderer = new THREE.WebGLRenderer({ canvas: node, antialias: true, alpha: false });
  renderer.toneMapping = THREE.NoToneMapping;
  const lite = asked.has("lite");
  bakeLight(lite);
  const look = makeLook(lite);
  const stage =
    view === "riders" ? riders(look, old, black) : view === "folk" ? passers(look, black) : view === "street" ? street(look, old, (asked.get("place") ?? "amber") as SceneId) : view === "close" ? close(look, black) : cast(look, old, black);
  const ink = new THREE.MeshBasicMaterial({ color: "#111111" });
  if (black) stage.scene.overrideMaterial = ink;

  const tags = (black ? [] : stage.labels).map(({ text }) => {
    const tag = document.createElement("span");
    tag.textContent = text;
    tag.style.cssText = "position:absolute;transform:translate(-50%,0);font:11px/1 ui-monospace,monospace;color:#3a2a2c;white-space:nowrap";
    names?.append(tag);
    return tag;
  });
  const fit = () => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(node.clientWidth, node.clientHeight, false);
    stage.eye.aspect = node.clientWidth / Math.max(1, node.clientHeight);
    // a row of people fills the picture from side to side, whatever its shape
    const { wide, far } = stage.eye.userData as { wide?: number; far?: number };
    if (wide && far) stage.eye.fov = (2 * Math.atan(wide / 2 / stage.eye.aspect / far) * 180) / PI;
    stage.eye.updateProjectionMatrix();
  };
  fit();
  window.addEventListener("resize", fit);

  const gpu = gpuName(renderer);
  let frame = 0;
  let before = 0;
  let drawn = 0;
  const p = new THREE.Vector3();
  const tick = (now: number) => {
    const dt = before ? Math.min(0.1, (now - before) / 1000) : 0.016;
    before = now;
    // held: the same second every frame, with time enough for everybody to have settled into it
    stage.act(held === null ? now / 1000 : Number(held) + drawn * 1e-6, held === null ? dt : 0.25);
    renderer.render(stage.scene, stage.eye);
    tags.forEach((tag, i) => {
      p.copy(stage.labels[i].at).project(stage.eye);
      tag.style.left = `${((p.x + 1) / 2) * node.clientWidth}px`;
      tag.style.top = `${((1 - p.y) / 2) * node.clientHeight}px`;
    });
    const { calls, triangles: drew } = renderer.info.render;
    node.dataset.cost = JSON.stringify({ calls, triangles: drew, each: stage.eye.userData.cost ?? null, gpu });
    if (++drawn > 3) node.dataset.ready = "";
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", fit);
    for (const tag of tags) tag.remove();
    stage.scene.traverse((child) => {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    });
    ink.dispose();
    bakeLight(false);
    look.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
