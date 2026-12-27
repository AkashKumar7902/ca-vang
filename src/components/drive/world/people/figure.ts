// The people of the ward, made the way a water puppet (rối nước) is made. One block of wood a body:
// clothes are not put on, they are painted on, so a shirt ends where its colour ends. Arms are
// straight and hang on gold pins, as a puppet's do. Heads are a quarter of the height; a face is a
// few dabs of paint. What tells one person from another is, in this order: the hat, the outline of
// the body, what is carried, and only then the colour.
//
// Everybody faces -z and stands on y = 0, in metres, like the rest of the world's bricks.
import * as THREE from "three";
import type { Kit } from "../kit";
import { ball, band, box, chiselled, dab, dome, inside, post, sized, stick, v, wood } from "./carve";
import { P } from "./paint";

const { PI, sin, cos, min, max } = Math;

export type Hat = "leaf" | "officer" | "cap" | "nurse" | "helmet";
/** How the hair is cut: a bowl, cropped short, a bun, a tail, two tufts, long down the back, or none. */
export type Locks = "bowl" | "crop" | "bun" | "tail" | "tufts" | "long" | "bald";
/** The face: two dots, eyes shut in a laugh, or level brows over a straight mouth. */
export type Mien = "dot" | "glad" | "stern";
/** The block: a post with shoulders (shirt and trousers), a bell (a tunic over trousers), a robe to the ankles. */
export type Cut = "post" | "bell" | "robe";

/** Who somebody is. Two colours are enough; the rest is optional. */
export interface Who {
  shirt: string;
  trousers: string;
  hat?: Hat;
  /** Hair colour. */
  hair?: string;
  /** A child: smaller, with a red scarf and a schoolbag. */
  pupil?: boolean;
  apron?: string;

  cut?: Cut;
  locks?: Locks;
  mien?: Mien;
  skin?: string;
  /** The colour of a cap or helmet. */
  cap?: string;
  /** A chequered scarf (khăn rằn) or the pupils' red one. */
  scarf?: "check" | "red";
  /** Short sleeves. */
  bare?: boolean;
  /** Short trousers. */
  shorts?: boolean;
  belly?: boolean;
  gloves?: string;
  belt?: string;
  /** A bag on the back. */
  bag?: string;
  /** Flowers on the cloth, in this colour. */
  dots?: string;
  /** How big a child is beside a grown-up; 0.74 unless said. */
  small?: number;
  /** Legs and both arms on pins of their own, for somebody who walks. */
  walks?: boolean;
  /** The shoulder pole with its two baskets, one hand on it. */
  carries?: boolean;
}

/** What traffic.ts knows about somebody. */
export interface Plain {
  shirt: string;
  trousers: string;
  helmet?: string;
}

/** Who sits on a motorbike. Without `ride`, their colours decide. */
export type Ride = "office" | "sunsuit" | "courier" | "uncle" | "student" | "elder";
export interface Seated extends Plain {
  ride?: Ride;
  skin?: string;
}

/* ------------------------------------------------------------------ measures of a grown-up */

export const NECK = 1.15;
export const SHOULDER = 1.07;
export const HIP = 0.6;
const HEAD = 0.2;
/** How far out the arms are pinned. */
export const PIN: Record<Cut, number> = { post: 0.272, bell: 0.2, robe: 0.2 };
/** Where the block ends and the legs show. */
const HEM: Record<Cut, number> = { post: 0.47, bell: 0.36, robe: 0.12 };
const SKIRT: Record<Cut, number> = { post: 0.2, bell: 0.29, robe: 0.265 };
/** Front to back, as a share of side to side. */
const DEEP: Record<Cut, number> = { post: 0.74, bell: 0.84, robe: 0.84 };

export const cutOf = (who: Who): Cut => who.cut ?? (who.hat === "leaf" || who.hat === "nurse" || who.apron ? "bell" : "post");
const locksOf = (who: Who): Locks => who.locks ?? (who.hat === "leaf" || who.hat === "nurse" ? "bun" : who.hat === "officer" || who.hat === "cap" || who.hat === "helmet" ? "crop" : "bowl");
const mienOf = (who: Who): Mien => who.mien ?? (who.hat === "officer" ? "stern" : who.hat === "leaf" ? "glad" : "dot");
/** The same person every time for the same words. */
export const hash = (text: string) => [...text].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7);

/* ------------------------------------------------------------------ the head */

export interface Crown {
  /** The head's radius; 0.2 for a grown-up on foot. */
  r?: number;
  /** A cloth over nose and mouth. */
  mask?: string | null;
  /** A hood round the whole head, dark glasses in its opening. */
  hood?: string | null;
  /** Two small ears on the helmet, as children's helmets have. */
  ears?: boolean;
  /** Mostly seen from a distance: rounder corners would be wasted. */
  far?: boolean;
}

/** A head on its neck at (0, 0, 0): the face, the hair, and whatever is worn on it. */
export function head(kit: Kit, who: Who, { r = HEAD, mask = null, hood = null, ears = false, far = false }: Crown = {}) {
  const [around, rings] = far ? [10, 3] : [12, 4];
  const k = r / HEAD;
  const c = v(0, 0.2 * k, -0.01 * k);
  const [skin, hair, locks, mien] = [who.skin ?? P.da, who.hair ?? P.then, locksOf(who), mienOf(who)];
  ball(kit, skin, r, c.x, c.y, c.z, {}, far ? 2 : 3);

  if (hood) {
    dome(kit, hood, r * 1.09, c.x, c.y, c.z + 0.008 * k, { reach: 0.86, open: 1.7, around: 12, rings: 5 });
    // dark glasses
    band(kit, P.then, r * 1.03, c.x, c.y, c.z, 0.62, 0.42, 0.53);
  } else if (locks !== "bald") {
    // a cap of hair: tipped back, so it is a fringe in front and reaches the nape behind
    const short = locks === "crop";
    dome(kit, hair, r * 1.06, c.x, c.y, c.z + 0.004 * k, { reach: short ? 0.45 : 0.5, tilt: short ? 0.56 : 0.4, around, rings });
    // under a wide hat a bun sits low on the nape, or it would be inside the hat
    const low = who.hat === "leaf" || who.hat === "helmet";
    if (locks === "bun") ball(kit, hair, (low ? 0.085 : 0.095) * k, c.x, c.y + (low ? -0.06 : 0.15) * k, c.z + (low ? 0.2 : 0.165) * k, {}, 1);
    if (locks === "tail") stick(kit, hair, v(c.x, c.y + 0.0 * k, c.z + 0.19 * k), v(c.x, c.y - 0.3 * k, c.z + 0.25 * k), 0.06 * k, 0.022 * k, 5);
    if (locks === "tufts") for (const side of [-1, 1]) ball(kit, hair, 0.068 * k, c.x + side * 0.185 * k, c.y + 0.13 * k, c.z + 0.07 * k, {}, 1);
    if (locks === "long") post(kit, hair, 0.19 * k, 0.17 * k, 0.5 * k, c.x, c.y - 0.2 * k, c.z + 0.07 * k, { sides: 8, flat: 0.62, open: true });
  }

  /* the face, painted: eyes, brows, cheeks, mouth */
  for (const side of [-1, 1]) {
    if (!hood) {
      if (mien === "glad") dab(kit, P.then, c, r, side * 0.4, -0.01, 0.04 * k, 0.038 * k, "arch");
      else dab(kit, P.then, c, r, side * 0.4, -0.05, 0.026 * k, (mien === "stern" ? 0.028 : 0.038) * k);
      // only who is on duty has brows
      if (mien === "stern") dab(kit, P.then, c, r, side * 0.41, 0.15, 0.05 * k, 0.013 * k, "stroke", side * 0.3);
    }
    if (!mask && !hood) dab(kit, P.hong, c, r, side * 0.82, -0.36, 0.044 * k);
  }
  if (mask || hood) band(kit, mask ?? P.diep, r * 1.04, c.x, c.y, c.z, hood ? 0.85 : 0.75, 0.56, 0.84);
  else if (mien === "stern") dab(kit, P.sonTham, c, r, 0, -0.56, 0.04 * k, 0.011 * k, "stroke");
  else dab(kit, P.son, c, r, 0, -0.5, 0.05 * k, 0.044 * k, "smile");

  /* what is worn on it */
  const cap = who.cap ?? P.son;
  if (who.hat === "leaf") {
    const brim = c.y + 0.075 * k;
    wood(kit, new THREE.ConeGeometry(0.45 * k, 0.27 * k, 14), P.la, c.x, brim + 0.135 * k, c.z);
    wood(kit, new THREE.CylinderGeometry(0.458 * k, 0.458 * k, 0.016 * k, 14, 1, true), P.laRim, c.x, brim + 0.004 * k, c.z);
    // the ribbon under the chin
    for (const side of [-1, 1]) stick(kit, P.hong, v(c.x + side * 0.2 * k, brim, c.z - 0.05 * k), v(c.x + side * 0.115 * k, c.y - 0.19 * k, c.z - 0.13 * k), 0.008 * k, 0.008 * k, 3);
  } else if (who.hat === "helmet") {
    dome(kit, cap, r * 1.16, c.x, c.y + 0.016 * k, c.z + 0.01 * k, { reach: 0.52, tilt: 0.17, around, rings });
    box(kit, 0.2 * k, 0.02 * k, 0.1 * k, cap, c.x, c.y + 0.042 * k, c.z - 0.262 * k, { rx: -0.2 });
    // a glint, painted on, as on anything lacquered
    dab(kit, P.diep, v(c.x, c.y + 0.016 * k, c.z + 0.01 * k), r * 1.16, 2.5, 0.72, 0.05 * k, 0.018 * k, "stroke", 0.5);
    if (ears) for (const side of [-1, 1]) ball(kit, cap, 0.055 * k, c.x + side * 0.13 * k, c.y + 0.21 * k, c.z, {}, 0);
  } else if (who.hat === "officer") {
    // a peaked cap: the red band, the wide crown tipped up in front, the black peak, the badge
    wood(kit, new THREE.CylinderGeometry(0.188 * k, 0.194 * k, 0.05 * k, 12, 1, true), P.son, c.x, c.y + 0.15 * k, c.z, { rx: -0.08 });
    wood(kit, new THREE.CylinderGeometry(0.235 * k, 0.188 * k, 0.09 * k, 12), who.cap ?? who.shirt, c.x, c.y + 0.218 * k, c.z + 0.006 * k, { rx: -0.1 });
    box(kit, 0.22 * k, 0.02 * k, 0.11 * k, P.then, c.x, c.y + 0.12 * k, c.z - 0.215 * k, { rx: -0.22 });
    box(kit, 0.05 * k, 0.055 * k, 0.02 * k, P.vang, c.x, c.y + 0.208 * k, c.z - 0.212 * k);
  } else if (who.hat === "cap") {
    dome(kit, cap, r * 1.09, c.x, c.y + 0.012 * k, c.z + 0.008 * k, { reach: 0.45, tilt: 0.22, around: 12, rings: 4 });
    box(kit, 0.2 * k, 0.02 * k, 0.13 * k, cap, c.x, c.y + 0.066 * k, c.z - 0.25 * k, { rx: -0.14 });
  } else if (who.hat === "nurse") {
    box(kit, 0.2 * k, 0.085 * k, 0.1 * k, P.diep, c.x, c.y + 0.2 * k, c.z - 0.06 * k, { rx: -0.25 });
    box(kit, 0.205 * k, 0.02 * k, 0.104 * k, P.lam, c.x, c.y + 0.172 * k, c.z - 0.07 * k, { rx: -0.25 });
  }
}

/* ------------------------------------------------------------------ the block */

const clamp01 = (u: number) => min(1, max(0, u));

/** How far the chest stands out at height y. */
function chest(who: Who, y: number) {
  const cut = cutOf(who);
  if (cut === "post") return (who.belly ? 0.92 : DEEP.post) * (0.235 + (0.2 * (who.belly ? 1.22 : 1) - 0.235) * clamp01((1.12 - y) / 0.5));
  return DEEP[cut] * (0.155 + (SKIRT[cut] - 0.155) * clamp01((1.12 - y) / (1.12 - HEM[cut])));
}

/** Neck, body and all that is painted or pinned on it; no arms, no legs. */
export function trunk(kit: Kit, who: Who) {
  const cut = cutOf(who);
  post(kit, who.skin ?? P.da, 0.07, 0.085, 0.1, 0, NECK - 0.03, 0, { sides: 8, open: true });
  if (cut === "post") {
    const [girth, flat] = who.belly ? [1.22, 0.92] : [1, DEEP.post];
    post(kit, who.shirt, 0.235, 0.2 * girth, 0.5, 0, HIP + 0.27, 0, { flat });
    post(kit, who.belt ?? P.then, 0.208 * girth, 0.208 * girth, 0.045, 0, HIP, 0, { flat, open: true });
    box(kit, 0.055, 0.04, 0.02, P.vang, 0, HIP, -chest(who, HIP + 0.02) - 0.006);
    post(kit, who.trousers, 0.2 * girth, 0.185, 0.13, 0, HIP - 0.085, 0, { flat: DEEP.post });
  } else {
    const [low, wide] = [HEM[cut], SKIRT[cut]];
    const tall = 1.12 - low;
    post(kit, who.shirt, 0.155, wide, tall, 0, low + tall / 2, 0, { sides: 12, flat: DEEP[cut] });
    // gold leaf along the hem and at the throat
    post(kit, P.vang, wide + 0.006, wide + 0.008, 0.028, 0, low + 0.014, 0, { sides: 12, flat: DEEP[cut], open: true });
    post(kit, P.vang, 0.1, 0.125, 0.028, 0, 1.122, 0, { sides: 8, open: true });
    if (!who.apron && !who.dots) for (const y of [0.98, 0.84, 0.7]) box(kit, 0.034, 0.034, 0.016, P.vang, 0, y, -chest(who, y) - 0.003);
  }
  if (who.apron) {
    const lean = cut === "post" ? 0 : Math.atan((chest(who, 0.5) - chest(who, 1)) / 0.5);
    box(kit, cut === "post" ? 0.3 : 0.3, 0.5, 0.02, who.apron, 0, 0.74, -chest(who, 0.74) - 0.014, { rx: lean });
    box(kit, cut === "post" ? 0.34 : 0.26, 0.035, 0.03, who.apron, 0, 1.0, -chest(who, 1.0) - 0.01);
  }
  if (who.dots) {
    // flowers, scattered the same way every time
    for (let i = 0; i < 10; i++) {
      const [y, a] = [HEM[cut] + 0.08 + ((i * 0.37) % 1) * (0.94 - HEM[cut]), i * 2.4];
      const out = chest(who, y) / DEEP[cut];
      box(kit, 0.036, 0.036, 0.036, who.dots, sin(a) * out, y, -cos(a) * out * DEEP[cut], { ry: -a, rz: 0.78 });
    }
  }
  if (who.scarf === "red" || who.pupil) {
    post(kit, P.son, 0.1, 0.15, 0.05, 0, 1.118, 0, { sides: 8, flat: 0.85, open: true });
    wood(kit, chiselled(new THREE.ConeGeometry(0.085, 0.15, 3)), P.son, 0, 1.02, -chest(who, 1.02) - 0.012, { rx: PI, sz: 0.25 });
    wood(kit, chiselled(new THREE.ConeGeometry(0.12, 0.13, 3)), P.son, 0, 1.05, chest(who, 1.05) + 0.012, { rx: PI, sz: 0.2 });
  }
  if (who.scarf === "check") {
    // khăn rằn: black and white squares round the neck, one end down the chest
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 2 * PI;
      box(kit, 0.1, 0.055, 0.05, i % 2 ? P.then : P.diep, sin(a) * 0.13, 1.122, cos(a) * 0.115, { ry: a });
    }
    for (let i = 0; i < 3; i++) box(kit, 0.07, 0.06, 0.02, i % 2 ? P.diep : P.then, 0.085, 1.06 - i * 0.06, -chest(who, 1.03 - i * 0.06) - 0.012);
  }
  if (who.bag ?? (who.pupil ? P.bags[0] : null)) {
    const bag = who.bag ?? P.bags[0];
    const back = chest(who, 0.9);
    box(kit, 0.31, 0.36, 0.15, bag, 0, 0.9, back + 0.075);
    box(kit, 0.2, 0.13, 0.04, P.vang, 0, 0.82, back + 0.165);
    for (const side of [-1, 1]) box(kit, 0.045, 0.3, 0.02, bag, side * 0.13, 0.96, -chest(who, 0.96) - 0.008);
  }
  if (who.hat === "officer") {
    for (const side of [-1, 1]) {
      box(kit, 0.1, 0.026, 0.13, P.son, side * 0.19, 1.13, 0);
      box(kit, 0.03, 0.03, 0.13, P.vang, side * 0.19, 1.132, 0);
    }
    // the strap from shoulder to belt
    stick(kit, who.belt ?? P.nau, v(0.17, 1.12, -chest(who, 1.1) - 0.012), v(-0.15, HIP + 0.03, -chest(who, HIP + 0.05) - 0.014), 0.02, 0.02, 4);
  }
}

/** One arm from its pin to its hand; `to` where the hand goes, hanging if not said. */
export function arm(kit: Kit, who: Who, side: number, to?: THREE.Vector3) {
  const pin = v(side * PIN[cutOf(who)], SHOULDER, 0);
  limb(kit, who, pin, to ?? v(pin.x + side * 0.085, SHOULDER - 0.49, -0.03), side);
}

/** A straight arm between two points, with the gold pin it turns on. `joint`: a round shoulder, where it shows. */
export function limb(kit: Kit, who: Who, from: THREE.Vector3, to: THREE.Vector3, side: number, joint = true) {
  const skin = who.skin ?? P.da;
  const elbow = from.clone().lerp(to, who.bare ? 0.4 : 0.9);
  if (joint) ball(kit, who.shirt, 0.07, from.x, from.y, from.z, {}, 0);
  stick(kit, who.shirt, from, elbow, 0.066, 0.056);
  stick(kit, who.bare ? skin : who.shirt, elbow, to, who.bare ? 0.05 : 0.056, who.bare ? 0.044 : 0.054);
  ball(kit, who.gloves ?? skin, 0.062, to.x, to.y, to.z, {}, 0);
  wood(kit, new THREE.CylinderGeometry(0.03, 0.03, 0.02, 6), P.vang, from.x + side * 0.068, from.y, from.z, { rz: PI / 2 });
}

/** One leg and its shoe. `lift`: where the ground is, for a leg that hangs on a pin at the hip. */
export function leg(kit: Kit, who: Who, x: number, lift = 0) {
  const cut = cutOf(who);
  const top = min(HIP - 0.08, HEM[cut] + 0.06);
  const bare = who.shorts ?? who.pupil;
  const knee = bare ? 0.3 : 0.05;
  if (cut !== "robe") stick(kit, who.trousers, v(x, top + lift, 0), v(x, knee + lift, 0), 0.09, cut === "post" ? 0.075 : 0.088, 7);
  if (bare) stick(kit, who.skin ?? P.da, v(x, 0.3 + lift, 0), v(x, 0.05 + lift, 0), 0.062, 0.052, 6);
  box(kit, 0.12, 0.06, 0.25, P.then, x, 0.03 + lift, -0.045);
}

/** The shoulder pole (đòn gánh) with its two baskets, fore and aft over the right shoulder. `ground`: where the feet are. */
export function yoke(kit: Kit, x = 0.16, y = SHOULDER + 0.085, ground = 0) {
  stick(kit, P.tre, v(x, y, -0.34), v(x, y, 0.34), 0.022, 0.022, 4);
  for (const z of [-0.88, 0.88]) {
    stick(kit, P.tre, v(x, y, Math.sign(z) * 0.34), v(x, y - 0.06, z), 0.022, 0.016, 4);
    for (const a of [0.5, 2.6, 4.7]) stick(kit, P.tre, v(x, y - 0.06, z), v(x + cos(a) * 0.25, ground + 0.52, z + sin(a) * 0.25), 0.007, 0.007, 3);
    wood(kit, new THREE.CylinderGeometry(0.285, 0.2, 0.16, 10), P.ro, x, ground + 0.44, z);
    wood(kit, new THREE.CylinderGeometry(0.292, 0.292, 0.026, 10, 1, true), P.tre, x, ground + 0.525, z);
    for (let i = 0; i < 5; i++) ball(kit, P.fruit[(i + (z > 0 ? 2 : 0)) % P.fruit.length], 0.09, x + cos(i * 1.26) * 0.14, ground + 0.56, z + sin(i * 1.26) * 0.14, {}, 0);
  }
}

/** The traffic policeman's baton, black and white, in a hand at `hand`, pointing at the road. */
export function baton(kit: Kit, hand: THREE.Vector3) {
  const way = v(0, -0.42, -0.9).normalize();
  for (let i = 0; i < 5; i++) stick(kit, i % 2 ? P.then : P.diep, hand.clone().addScaledVector(way, i * 0.1 - 0.04), hand.clone().addScaledVector(way, i * 0.1 + 0.06), 0.024, 0.024, 5);
}

/* ------------------------------------------------------------------ whole people who do not move */

/** How big somebody is beside a grown-up. */
export const sizeOf = (who: Who) => (who.pupil ? (who.small ?? 0.74) : 1);
/** A child's head is big for its body. */
export const crownOf = (who: Who): Crown => (who.pupil ? { r: 0.225 } : {});

/** Somebody complete, in one piece. `headless`: all but the head, for whoever turns theirs. */
export function figure(kit: Kit, who: Who, headless = false) {
  sized(sizeOf(who), () => {
    trunk(kit, who);
    for (const side of [-1, 1]) leg(kit, who, side * 0.1);
    arm(kit, who, -1);
    if (who.carries) {
      arm(kit, who, 1, v(0.2, SHOULDER + 0.05, -0.32));
      yoke(kit);
    } else {
      arm(kit, who, 1);
      if (who.hat === "officer") baton(kit, v(PIN[cutOf(who)] + 0.085, SHOULDER - 0.49, -0.03));
    }
    if (!headless) inside(kit, 0, NECK, 0, 0, () => head(kit, who, crownOf(who)));
  });
}

const isWho = (who: Who | Plain): who is Who => "cut" in who || "hat" in who || "locks" in who || "pupil" in who || "apron" in who;
/** Four plain people for whoever is given only two colours. */
const PLAIN: readonly Omit<Who, "shirt" | "trousers">[] = [{ cut: "post", locks: "bowl", bare: true }, { cut: "bell", locks: "bun" }, { cut: "post", locks: "crop" }, { cut: "bell", locks: "tail", mien: "glad" }];

/**
 * Somebody on the pavement, fused into the street. The same call traffic.ts and street.ts make today:
 * `hat` gives the palm-leaf hat and the shoulder pole with its baskets.
 */
export function standing(kit: Kit, who: Who | Plain, hat: boolean) {
  if (isWho(who)) return figure(kit, hat ? { ...who, carries: true } : who);
  if (hat) return figure(kit, { shirt: who.shirt, trousers: P.then, hat: "leaf", cut: "bell", locks: "bun", mien: "glad", carries: true });
  figure(kit, { ...PLAIN[hash(who.shirt + who.trousers) % PLAIN.length], shirt: who.shirt, trousers: who.trousers });
}

/* ------------------------------------------------------------------ on a motorbike */

const RIDES: readonly Ride[] = ["office", "sunsuit", "courier", "uncle", "student", "office", "sunsuit", "elder"];

/**
 * Somebody astride, hands out to the handlebars; hip at (0, y, z). The same call traffic.ts makes today.
 * From behind, which is how the goldfish mostly sees them, each kind differs: a hood and a skirt against
 * the sun, a striped jacket, bare arms and a chequered scarf, an áo dài's tail in the wind, grey hair.
 */
export function sitting(kit: Kit, who: Seated, y: number, z: number, reach: number, mask = false) {
  const ride = who.ride ?? RIDES[hash(who.shirt + (who.helmet ?? "")) % RIDES.length];
  const skin = who.skin ?? (ride === "uncle" || ride === "elder" ? P.daSam : P.da);
  const sun = ride === "sunsuit";
  const bare = ride === "uncle" || ride === "office";
  const as: Who = { shirt: who.shirt, trousers: who.trousers, skin, bare, gloves: sun ? who.shirt : undefined, hat: "helmet", cap: who.helmet || P.son, hair: ride === "elder" ? P.bac : undefined, locks: ride === "student" ? "long" : sun ? "bun" : "crop" };
  inside(kit, 0, y, z, 0, () => {
    // the body leans into the handlebars
    post(kit, who.shirt, 0.212, ride === "uncle" ? 0.225 : 0.185, 0.5, 0, 0.26, -0.045, { flat: 0.78, lean: -0.16 });
    // a courier's jacket has a pale band across the back
    if (ride === "courier") post(kit, P.diep, 0.218, 0.214, 0.07, 0, 0.4, -0.068, { flat: 0.78, lean: -0.16, open: true });
    if (ride === "uncle") for (let i = 0; i < 6; i++) box(kit, 0.1, 0.05, 0.05, i % 2 ? P.then : P.diep, sin(i * 1.05) * 0.13, 0.53, -0.095 + cos(i * 1.05) * 0.115, { ry: i * 1.05 });
    // an áo dài's back panel lifts in the wind
    if (ride === "student") box(kit, 0.3, 0.02, 0.52, who.shirt, 0, 0.03, 0.36, { rx: -0.32 });
    if (ride === "office") box(kit, 0.3, 0.34, 0.14, P.then, 0, 0.3, 0.17, { rx: -0.16 });
    for (const side of [-1, 1]) {
      const [hip, knee, foot] = [v(side * 0.1, 0.02, -0.02), v(side * 0.17, -0.03, -0.4), v(side * 0.15, -0.4, -0.34)];
      stick(kit, who.trousers, hip, knee, 0.09, 0.078);
      stick(kit, ride === "uncle" ? skin : who.trousers, knee, foot, 0.07, 0.06);
      ball(kit, who.trousers, 0.08, knee.x, knee.y, knee.z, {}, -1);
      box(kit, 0.1, 0.06, 0.21, P.then, side * 0.15, -0.44, -0.385);
      limb(kit, as, v(side * 0.25, 0.45, -0.075), v(side * 0.27, 0.24, -0.06 - reach), side, false);
    }
    // a skirt against the sun, over both knees
    if (sun) post(kit, who.trousers, 0.26, 0.2, 0.52, 0, -0.1, -0.22, { sides: 8, flat: 0.72, wide: 1.2, lean: -2.05 });
    inside(kit, 0, 0.525, -0.114, 0, () => head(kit, as, { r: 0.19, mask: mask && !sun ? P.mask : null, hood: sun ? who.shirt : null, far: true }));
  });
}

/** A child standing on the footboard in front of the rider, in the frame bike() gives it. */
export function child(kit: Kit, who: Seated) {
  post(kit, who.shirt, 0.11, 0.135, 0.3, 0, 0.31, 0.01, { sides: 8, flat: 0.82 });
  for (const side of [-1, 1]) {
    stick(kit, who.shirt, v(side * 0.12, 0.4, 0), v(side * 0.17, 0.43, -0.2), 0.045, 0.04, 5);
    ball(kit, P.da, 0.042, side * 0.17, 0.43, -0.2, {}, 0);
  }
  inside(kit, 0, 0.46, 0, 0, () => head(kit, { shirt: who.shirt, trousers: who.trousers, hat: "helmet", cap: who.helmet || P.vang, locks: "bowl" }, { r: 0.15, ears: true, far: true }));
}

/** Head and shoulders of whoever sits at a car's wheel; the neck is at (0, 0). */
export function bust(kit: Kit, who: Who) {
  post(kit, who.shirt, 0.2, 0.22, 0.26, 0, -0.17, 0.01, { sides: 8, flat: 0.72 });
  post(kit, who.skin ?? P.da, 0.06, 0.075, 0.08, 0, -0.03, 0, { sides: 8, open: true });
  head(kit, who, { r: 0.17, far: true });
}

/** For a hand: a bunch of balloons on their strings. Give it to person() as what they hold. */
export function bunch(kit: Kit, hand = v(0.02, -0.5, -0.03)) {
  const colours = [P.son, P.vang, "#3aa7ff", P.hong, "#5fd38a", P.diep, P.son];
  colours.forEach((colour, i) => {
    const a = i * 2.4;
    const r = 0.1 + 0.11 * Math.sqrt(i);
    const at = v(hand.x + cos(a) * r, hand.y + 1.75 + (i % 3) * 0.16 - r * 0.3, hand.z + sin(a) * r);
    stick(kit, P.diep, hand, at, 0.005, 0.005, 3);
    ball(kit, colour, 0.17, at.x, at.y, at.z, { sy: 1.16 }, 1);
  });
}

/** For a hand: the small red flag that stops a street for a school. */
export function flag(kit: Kit, hand = v(0.02, -0.5, -0.03)) {
  stick(kit, P.tre, v(hand.x, hand.y + 0.08, hand.z), v(hand.x, hand.y - 0.62, hand.z), 0.014, 0.014, 4);
  box(kit, 0.4, 0.3, 0.02, P.son, hand.x + 0.21, hand.y - 0.46, hand.z);
}

/** Somebody on a low plastic stool, knees high; the seat is 0.32 up at (0, 0). */
export function perched(kit: Kit, who: Who) {
  const cut = cutOf(who);
  const skin = who.skin ?? P.da;
  const wide = cut === "post" ? [0.215, 0.2] : [0.15, 0.25];
  post(kit, who.shirt, wide[0], wide[1] * (who.belly ? 1.15 : 1), 0.5, 0, 0.58, 0.02, { flat: who.belly ? 0.92 : 0.78, lean: -0.06 });
  post(kit, skin, 0.065, 0.08, 0.08, 0, 0.85, 0.0, { sides: 8, open: true });
  for (const side of [-1, 1]) {
    const [hip, knee] = [v(side * 0.1, 0.38, 0), v(side * 0.15, 0.45, -0.36)];
    stick(kit, who.trousers, hip, knee, 0.09, 0.076);
    stick(kit, who.shorts ? skin : who.trousers, knee, v(side * 0.15, 0.05, -0.4), 0.068, 0.058);
    ball(kit, who.trousers, 0.078, knee.x, knee.y, knee.z, {}, 0);
    box(kit, 0.11, 0.06, 0.23, P.then, side * 0.15, 0.03, -0.44);
    limb(kit, who, v(side * (wide[0] + 0.04), 0.78, 0), v(side * 0.17, 0.5, -0.3), side);
  }
  if (who.scarf === "check") for (let i = 0; i < 8; i++) box(kit, 0.1, 0.055, 0.05, i % 2 ? P.then : P.diep, sin((i / 8) * 2 * PI) * 0.125, 0.845, 0.0 + cos((i / 8) * 2 * PI) * 0.11, { ry: (i / 8) * 2 * PI });
  inside(kit, 0, 0.87, -0.01, 0, () => head(kit, who));
}
