// The paint box of the puppet guild (phường rối). Everybody in the ward is carved the way a water
// puppet is: fig wood, chisel-cut, then lacquered in a handful of colours with a little gold.
// Every colour a person wears is named here and nowhere else in this folder.
import type { Seated, Who } from "./figure";

export const P = {
  /* lacquer, by its workshop names */
  son: "#c9321f", // vermilion
  sonTham: "#8f2c22", // old red
  then: "#231c24", // black lacquer: hair, shoes
  vang: "#e9b43a", // gold leaf: pins, hems, buttons
  luc: "#2f8f6a", // jade
  lam: "#2b5c9a", // indigo
  diep: "#f8f0dc", // shell white
  hong: "#ee8b88", // the pink of a painted cheek
  tim: "#7b4c9c", // plum, the colour of an áo bà ba
  nau: "#8a5a3c", // brown cloth
  /* wood painted as skin */
  da: "#f0c59b",
  daSam: "#dcab7c",
  bac: "#d6d0c4", // grey hair
  /* things */
  la: "#ecd9a0", // palm-leaf hat
  laRim: "#c7a961",
  tre: "#a87b45", // bamboo: the shoulder pole, basket rims
  ro: "#c99a5a", // basket weave
  khaki: "#d6ae4c", // "ripe-rice yellow", the traffic policeman's cloth
  khakiSam: "#a98339",
  mask: "#a9d6e6",
  denim: "#4b6a8f",
  fruit: ["#ff9d1c", "#7fbf3f", "#e4402e", "#ffd23f"],
  bags: ["#2f73d8", "#ee6f9a", "#2f9e73", "#f2a52a"],
} as const;

/** The people of the pavement. Each differs from the others in outline first, in colour second. */
export const CAST = {
  /** Shoulder pole, two baskets, palm-leaf hat, plum áo bà ba. */
  vendor: { shirt: P.tim, trousers: P.then, hat: "leaf", cut: "bell", locks: "bun", mien: "glad" },
  /** The bánh mì seller: leaf hat and a cream apron. */
  baker: { shirt: "#8fd1b5", trousers: P.then, hat: "leaf", cut: "bell", apron: P.diep, mien: "glad" },
  /** Traffic police: khaki, a peaked cap with a red band, white gloves, a striped baton. */
  officer: { shirt: P.khaki, trousers: P.khakiSam, hat: "officer", cut: "post", locks: "crop", mien: "stern", gloves: P.diep, belt: P.nau },
  pupil: { shirt: P.diep, trousers: "#24335e", pupil: true, locks: "bowl", bag: P.bags[0] },
  pupilGirl: { shirt: P.diep, trousers: "#24335e", pupil: true, locks: "tufts", bag: P.bags[1] },
  /** Who stops the street for the school: a green shirt, a cap, a red flag. */
  guard: { shirt: "#2f7d6b", trousers: P.then, hat: "cap", cap: P.lam, cut: "post", locks: "crop" },
  nurse: { shirt: P.diep, trousers: "#dfe8ea", hat: "nurse", cut: "bell", locks: "bun" },
  /** Office hours: white shirt, dark trousers. */
  clerk: { shirt: P.diep, trousers: "#2f3a56", cut: "post", locks: "bowl", bare: true },
  /** Matching flowered top and trousers, hair in a bun. */
  auntie: { shirt: "#f2a7b4", trousers: "#f2a7b4", cut: "bell", locks: "bun", mien: "glad", dots: P.diep },
  /** Undershirt, shorts and a chequered scarf: the man on the low stool. */
  uncle: { shirt: P.diep, trousers: P.nau, cut: "post", locks: "crop", bare: true, belly: true, scarf: "check", skin: P.daSam },
  elder: { shirt: P.nau, trousers: P.then, cut: "bell", locks: "bun", hair: P.bac, skin: P.daSam },
  /** White áo dài and long hair: a student on her way home. */
  student: { shirt: P.diep, trousers: P.diep, cut: "robe", locks: "long" },
  /** Who takes the exam: a pressed blue shirt and grey hair. The tie and the board come with them (halt.ts). */
  teacher: { shirt: "#a9cbe2", trousers: "#2f3a56", cut: "post", locks: "crop", hair: P.bac, mien: "stern" },
  /** Late for school, and in a hurry. */
  late: { shirt: P.diep, trousers: "#24335e", locks: "bowl", bag: P.bags[3] },
  balloons: { shirt: P.vang, trousers: "#5a6b7a", hat: "cap", cap: P.son, cut: "post", locks: "crop", mien: "glad" },
} as const satisfies Record<string, Who>;

/**
 * Who fills a pavement, in the order they are dealt. The last is the vendor under her shoulder pole;
 * the pupils and the policeman are placed by hand.
 */
export const PASSERS: readonly Who[] = [
  CAST.clerk,
  CAST.auntie,
  CAST.uncle,
  CAST.student,
  CAST.elder,
  CAST.baker,
  { ...CAST.clerk, shirt: "#8fb7d6", locks: "crop" },
  { ...CAST.auntie, shirt: "#a9d8a0", trousers: "#a9d8a0" },
  { ...CAST.vendor, carries: true },
];
/** Which of the passers is the vendor with the pole: `folk.add(HAWKER, ...)`. Those before her carry nothing. */
export const HAWKER = PASSERS.length - 1;

/**
 * Who rides the twelve motorbikes of the swarm, one for each of its loads. From behind, which is how
 * the goldfish mostly sees them, they differ by helmet, by back and by what they carry.
 */
export const RIDERS: readonly Seated[] = [
  { ride: "office", shirt: P.diep, trousers: "#2f3a56", helmet: P.lam },
  { ride: "sunsuit", shirt: "#f4b6c2", trousers: P.denim, helmet: P.diep },
  { ride: "courier", shirt: P.luc, trousers: P.then, helmet: P.luc },
  { ride: "courier", shirt: "#f07b1d", trousers: P.then, helmet: "#f07b1d" },
  { ride: "uncle", shirt: P.diep, trousers: P.nau, helmet: P.son },
  { ride: "sunsuit", shirt: "#b9a6e0", trousers: "#5a6b7a", helmet: P.vang },
  { ride: "student", shirt: P.diep, trousers: P.diep, helmet: "#ee6f9a" },
  { ride: "office", shirt: "#8fb7d6", trousers: P.then, helmet: P.then },
  { ride: "elder", shirt: P.nau, trousers: P.then, helmet: "#2f9e73" },
  { ride: "sunsuit", shirt: "#a9dcc6", trousers: P.denim, helmet: P.son },
  { ride: "office", shirt: P.vang, trousers: "#2f3a56", helmet: P.diep },
  { ride: "uncle", shirt: "#e4572e", trousers: "#4b4038", helmet: P.lam },
];

/** The rider of the swarm's `i`th kind. */
export const rider = (i: number): Seated => RIDERS[((i % RIDERS.length) + RIDERS.length) % RIDERS.length];
/** The `i`th passer-by. */
export const passer = (i: number): Who => PASSERS[((i % PASSERS.length) + PASSERS.length) % PASSERS.length];
