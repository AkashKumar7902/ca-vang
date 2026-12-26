// Assembles film/ca-vang-film.mp4 from the last good takes, and film/ca-vang-film-music.mp4: the same
// pictures with a quiet bed under the same sounds (sound.ts). Records nothing, sends nothing.
//   npx tsx scripts/film/build.mts [--address https://…] [--voice film/voice] [--out film/ca-vang-film.mp4]
//                                  [--plan: print the times and stop]
//
// Nothing is sped up, slowed down or enlarged: every picture of the film is a picture of the take,
// shown at the time it was taken. Captions, the word "Cut" and the sound hang on the take's own log.
// Optional, laid in when they exist: <voice>/narration.(m4a|wav|mp3) over the whole film, and
// <voice>/take.(mp4|webm|mov) before the class (docs/FILM.md, "If the builder sends a voice take").
import { chromium, type Page } from "playwright-core";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { bed, BED_MEAN_DB, productSound, RATE, TONES_PEAK_DB } from "./sound.ts";
import {
  CLASS,
  END_CARD,
  FPS,
  LIMIT,
  MAKE,
  NARRATION,
  OPENING,
  PICTURE,
  SENTENCES,
  SOLO,
  VOICE,
  type Marks,
  type SectionId,
  type Shot,
  type Standing,
  type Tag,
  type Tone,
  type Try,
  type When,
} from "./script.ts";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args.splice(i, 2)[1];
};
const planOnly = args.includes("--plan") && args.splice(args.indexOf("--plan"), 1).length > 0;
const film = fileURLToPath(new URL("../../film", import.meta.url));
const address = flag("--address")?.replace(/\/+$/, "");
const voiceDir = resolve(flag("--voice") ?? `${film}/voice`);
const out = resolve(flag("--out") ?? `${film}/ca-vang-film.mp4`);
const outMusic = out.replace(/\.mp4$/, "-music.mp4");
if (outMusic === out) throw new Error("--out must end in .mp4");
if (args.length) throw new Error(`what is ${args.join(" ")}?`);
if (address !== undefined) {
  const host = /^https:\/\/([^/:]+)/.exec(address)?.[1] ?? "";
  if (!host.includes(".") || /^[\d.]+$|TO-FILL/i.test(host)) throw new Error(`--address must be the public https address, not ${address}`);
}

const work = `${film}/build`;
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

const BAND = 1080 - PICTURE.h;
/** The product's sounds under a narration. */
const UNDER_VOICE = 0.35;
/** Reading speed the plan asks for. */
const WORDS_A_SECOND = 3.5;

const ffmpeg = (...a: (string | number)[]) =>
  execFileSync("nice", ["-n", "15", "ffmpeg", "-v", "error", "-y", ...a.map(String)], { stdio: ["ignore", "inherit", "inherit"] });
const probe = (file: string, entries: string) =>
  execFileSync("ffprobe", ["-v", "error", "-show_entries", entries, "-of", "json", file], { encoding: "utf8" });
const seconds = (file: string) => Number((JSON.parse(probe(file, "format=duration")) as { format: { duration: string } }).format.duration);

// ---------- what there is ----------

const takes = Object.fromEntries(
  (["solo", "class", "make"] as SectionId[]).map((s) => {
    const file = `${film}/takes/${s}/marks.json`;
    if (!existsSync(file)) throw new Error(`no good take of "${s}": record it first (scripts/film/record.mts ${s})`);
    return [s, JSON.parse(readFileSync(file, "utf8")) as Marks];
  }),
) as Record<SectionId, Marks>;

const optional = (name: string, kinds: string[]) => kinds.map((k) => `${voiceDir}/${name}.${k}`).find((f) => existsSync(f));
const narration = optional("narration", ["m4a", "wav", "mp3"]);
const voiceTake = optional("take", ["mp4", "webm", "mov"]);
console.log(`narration:  ${narration ?? "none found, the product's own sounds only"}`);
console.log(`voice take: ${voiceTake ?? "none found, the film goes out as planned without it"}`);
if (!address) console.warn("WARNING: no --address, so the end card leaves the address line out. Build again with --address https://… before publishing.");

// ---------- the timeline ----------

const frameOf = (t: number) => Math.round(t * FPS);
function at(marks: Marks, [event, plus = 0]: When): number {
  const t = marks.events[event];
  if (t === undefined) throw new Error(`the take of "${marks.section}" has no event "${event}": record it again`);
  return t + plus;
}

interface Part {
  id: string;
  /** Film frames. */
  from: number;
  count: number;
  standing?: Standing;
}
interface Caption {
  shot: string;
  text: string;
  from: number;
  to: number;
}
type Layer = { sentence: number } | "end" | { cut: true } | { corner: string };

const parts: Part[] = [];
const captions: Caption[] = [];
const layers: { what: Layer; from: number; count: number }[] = [];
const pictures: string[] = [];
const tones: Tone[] = [];
/** The goldfish's lines in English, beside its bubble. */
const tags: { tag: Tag; marks: Marks; from: number; to: number }[] = [];
/** The film frame at which each small line starts its seconds in full. */
const standingFrom = new Map<Standing, number>();

/** The newest picture the browser had sent by then. */
function pictureAt(marks: Marks, t: number): string {
  let i = marks.frames.findIndex((f) => f.t > t + 0.001);
  if (i < 0) i = marks.frames.length;
  return `${film}/takes/${marks.section}/${marks.frames[Math.max(0, i - 1)].file}`;
}

function addShot(shot: Shot) {
  const marks = takes[shot.section];
  const [start, end] = [at(marks, shot.from), at(marks, shot.to)];
  // Whole-take frame numbers, so that two shots that follow on share no picture and lose none.
  const [first, last] = [frameOf(start), frameOf(end)];
  if (last <= first) throw new Error(`shot ${shot.id} has no length`);
  const from = pictures.length;
  for (let i = first; i < last; i++) pictures.push(pictureAt(marks, i / FPS));
  const filmTime = (t: number) => from + (frameOf(t) - first);
  parts.push({ id: shot.id, from, count: last - first, standing: shot.standing });
  if (shot.standing && !standingFrom.has(shot.standing)) standingFrom.set(shot.standing, from);
  for (const cue of shot.captions ?? []) {
    const before = captions.at(-1);
    const wanted = Math.max(filmTime(at(marks, cue.at)), before && cue.after ? before.from + frameOf(cue.after) : 0);
    if (before) before.to = Math.min(before.to, wanted);
    if (!cue.text) continue;
    captions.push({ shot: shot.id, text: cue.text, from: wanted, to: Infinity });
  }
  if (shot.cut) layers.push({ what: { cut: true }, from, count: frameOf(shot.cut) });
  if (shot.corner) layers.push({ what: { corner: shot.corner.text }, from, count: frameOf(shot.corner.seconds) });
  for (const tone of marks.tones) {
    if (tone.t >= first / FPS && tone.t < last / FPS) tones.push({ ...tone, t: (from + tone.t * FPS - first) / FPS });
  }
  if (shot.heard) {
    const [begin, stop] = [at(marks, shot.heard.from), at(marks, shot.heard.to)];
    const line = marks.tones.filter((t) => t.t >= begin && t.t < stop);
    if (!line.length) throw new Error(`the product played nothing between ${shot.heard.from[0]} and ${shot.heard.to[0]}: record it again`);
    const later = (from + at(marks, shot.heard.at) * FPS - first) / FPS - line[0].t;
    tones.push(...line.map((t) => ({ ...t, t: t.t + later })));
  }
  for (const tag of shot.tags ?? []) {
    tags.push({ tag, marks, from: filmTime(at(marks, tag.from)), to: Math.min(from + last - first, filmTime(at(marks, tag.to))) });
  }
}

/** Ends the caption on screen here, or a few frames into what comes. */
const clearCaption = (linger = 0) => {
  const last = captions.at(-1);
  if (last && last.to === Infinity) last.to = pictures.length + linger;
};
function hold(id: string, picture: string, secs: number, what: Layer, linger = 0) {
  clearCaption(linger);
  const count = frameOf(secs);
  parts.push({ id, from: pictures.length, count });
  layers.push({ what, from: pictures.length, count });
  for (let i = 0; i < count; i++) pictures.push(picture);
}

addShot(OPENING);
SENTENCES.forEach((s, i) => hold(s.id, pictures.at(-1)!, s.seconds, { sentence: i }, i ? 0 : 5));
SOLO.forEach(addShot);

let voiceAt: number | undefined;
let voiceLasts = 0;
if (voiceTake) {
  voiceLasts = Math.min(VOICE.maxSeconds, seconds(voiceTake));
  mkdirSync(`${work}/voice`);
  ffmpeg(
    ...["-i", voiceTake, "-t", voiceLasts, "-threads", 4, "-q:v", 1, "-vf"],
    `fps=${FPS},scale=${PICTURE.w}:${PICTURE.h}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${PICTURE.w}:${PICTURE.h}:-1:-1:color=0x142a25,format=yuvj420p`,
    `${work}/voice/%06d.jpg`,
  );
  const files = readdirSync(`${work}/voice`).sort();
  if (!files.length) throw new Error(`no picture in ${voiceTake}`);
  voiceAt = pictures.length / FPS;
  clearCaption();
  parts.push({ id: VOICE.id, from: pictures.length, count: files.length });
  captions.push({ shot: VOICE.id, text: VOICE.caption, from: pictures.length, to: Infinity });
  pictures.push(...files.map((f) => `${work}/voice/${f}`));
}
CLASS.forEach(addShot);
MAKE.forEach(addShot);
hold(END_CARD.id, pictures.at(-1)!, END_CARD.seconds, "end");

const total = pictures.length / FPS;
const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
if (total > LIMIT) throw new Error(`the film would run ${clock(total)}, over ${clock(LIMIT)}`);
for (const c of captions) {
  const needs = c.text.split(/\s+/).length / WORDS_A_SECOND;
  const has = (c.to - c.from) / FPS;
  if (has < needs - 0.001) console.warn(`WARNING: caption in ${c.shot} has ${has.toFixed(1)} s and needs ${needs.toFixed(1)}: ${c.text}`);
}
// The goldfish has one voice: two of its tones at once would mean that a line is in the film twice.
tones.sort((a, b) => a.t - b.t);
tones.slice(1).forEach((tone, i) => {
  if (tone.t < tones[i].t + tones[i].length - 0.03) throw new Error(`two of the goldfish's tones sound at once, at ${clock(tone.t)}`);
});
if (planOnly) {
  for (const { tag, from, to } of tags) console.log(`${clock(from / FPS).padStart(7)}  ${((to - from) / FPS).toFixed(1).padStart(5)} s  [tag] ${tag.text}`);
  for (const p of parts) console.log(`${clock(p.from / FPS).padStart(7)}  ${(p.count / FPS).toFixed(1).padStart(5)} s  ${p.id}`);
  for (const c of captions) console.log(`${clock(c.from / FPS).padStart(7)}  ${((c.to - c.from) / FPS).toFixed(1).padStart(5)} s  ${c.text}`);
  console.log(clock(total));
  rmSync(work, { recursive: true, force: true });
  process.exit(0);
}

// ---------- drawing with Chrome: the real faces, the Vietnamese letters right ----------

const HEAD = `<!doctype html><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Patrick+Hand&display=block" rel="stylesheet">
<style>
  * { box-sizing: border-box; margin: 0; }
  :root { --board: #1d3b34; --deep: #11241f; --chalk: #f3f0e6; --dim: #b9cdc6; --gold: #ff8a1f; --hand: "Patrick Hand"; --ui: "Be Vietnam Pro"; }
  body { width: 1920px; font-family: var(--ui); color: var(--chalk); -webkit-font-smoothing: antialiased; }
  .band { height: ${BAND}px; padding: 0 50px; background: var(--deep); display: grid; align-content: center; justify-items: center; text-align: center; }
  .band p { max-width: 1820px; font-size: 48px; font-weight: 600; line-height: 56px; text-wrap: balance; }
  .band q { quotes: none; color: #ffb066; }
  .band small { margin-top: 4px; font-size: 31px; font-weight: 500; line-height: 40px; color: var(--dim); }
  .band small.once { margin-top: 2px; font-size: 36px; font-weight: 600; line-height: 44px; color: var(--chalk); }
  .over { position: relative; height: ${PICTURE.h}px; }
  .dim { position: absolute; inset: 0; background: rgba(13, 28, 24, .92); display: grid; place-items: center; text-align: center; }
  .dim h1 { max-width: 1700px; font: 400 168px/1.05 var(--hand); text-wrap: balance; }
  .dim h1.small { max-width: 1600px; font-size: 118px; line-height: 1.15; }
  .dim.cut { background: rgba(13, 28, 24, .72); }
  .dim.cut h1 { padding: 0 90px 14px; border-radius: 30px; background: var(--deep); box-shadow: 0 0 0 6px var(--gold); font-size: 210px; color: var(--gold); }
  .corner { position: absolute; right: 26px; top: 16px; padding: 8px 30px 14px; border-radius: 18px; background: var(--deep); box-shadow: 0 0 0 4px var(--gold); font: 400 58px/1.15 var(--hand); color: var(--gold); }
  /* A translation, in the film's own colours: nothing in the product looks like this. */
  .tag { position: absolute; padding: 26px 18px 12px; border-radius: 6px; background: var(--deep); box-shadow: 0 0 0 3px var(--gold); font-size: 31px; font-weight: 600; line-height: 38px; }
  .tag i { position: absolute; left: 14px; top: -16px; padding: 0 12px; border-radius: 4px; background: var(--gold); color: #11241f; font-size: 24px; font-style: normal; font-weight: 700; line-height: 34px; }
  .tag.above { padding: 24px 20px 14px; font-size: 40px; line-height: 48px; white-space: nowrap; }
  .end { height: 1080px; padding: 0 70px 0 100px; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 60px; align-items: center; background: radial-gradient(1800px 1050px at 30% 20%, #23463d, var(--board)); }
  .end img { display: block; max-width: 760px; max-height: 900px; border: 10px solid #fff; border-radius: 18px; box-shadow: 0 26px 60px rgba(0, 0, 0, .45); transform: rotate(1.6deg); }
  .end h1 { font: 400 190px/.95 var(--hand); }
  .end h2 { margin-top: 46px; font: 400 88px/1.08 var(--hand); color: var(--gold); text-wrap: balance; }
  .end h3 { margin-top: 12px; font: 400 54px/1.2 var(--hand); color: var(--dim); }
  .end p { margin-top: 40px; font-size: 40px; font-weight: 600; line-height: 1.3; text-wrap: balance; }
  .end p.address { margin-top: 38px; font-size: 76px; font-weight: 700; line-height: 1.1; white-space: nowrap; }
  .end p.price { margin-top: 26px; font-size: 29px; font-weight: 400; line-height: 1.4; }
  .end p.date { margin-top: 20px; font-size: 25px; font-weight: 400; color: var(--dim); }
</style>`;
const safe = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/opt/google/chrome/chrome", headless: true });
const pen: Page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
async function draw(html: string, height: number) {
  await pen.setViewportSize({ width: 1920, height });
  await pen.setContent(`${HEAD}${html}`, { waitUntil: "networkidle" });
  const missing = await pen.evaluate(async () => {
    await document.fonts.ready;
    const used = new Set([...document.querySelectorAll("p, h1, h2, h3, small, .corner")].map((e) => getComputedStyle(e).fontFamily.replace(/"/g, "")));
    return [...used].filter((family) => ![...document.fonts].some((f) => f.family.replace(/"/g, "") === family && f.status === "loaded"));
  });
  if (missing.length) throw new Error(`fonts did not load: ${missing.join(", ")}`);
}
const shoot = (file: string, clip?: { x: number; y: number; width: number; height: number }) => pen.screenshot({ path: file, omitBackground: true, clip });

let drawn = 0;
const bands = new Map<string, string>();
async function band(caption: string, standing = "", once = false): Promise<string> {
  const key = `${caption}|${standing}|${once}`;
  let file = bands.get(key);
  if (!file) {
    file = `${work}/band-${++drawn}.png`;
    const quoted = safe(caption).replace(/“[^”]*”/g, "<q>$&</q>");
    await draw(`<div class="band">${caption ? `<p>${quoted}</p>` : ""}${standing ? `<small${once ? ' class="once"' : ""}>${safe(standing)}</small>` : ""}</div>`, BAND);
    const fits = await pen.evaluate((h) => {
      const all = [...document.querySelectorAll(".band > *")].map((e) => e.getBoundingClientRect());
      return all.every((r) => r.top >= 4 && r.bottom <= h - 4);
    }, BAND);
    if (!fits) throw new Error(`the caption does not fit: ${caption}`);
    await shoot(file);
    bands.set(key, file);
  }
  return file;
}

/** Pictures laid over the product's, one for each frame; the last one stays. */
async function overlay(what: Layer): Promise<string[]> {
  const name = `${work}/over-${++drawn}`;
  if (what !== "end" && "sentence" in what) {
    const { text, small } = SENTENCES[what.sentence];
    await draw(`<div class="over"><div class="dim"><h1${small ? ' class="small"' : ""}>${safe(text)}</h1></div></div>`, PICTURE.h);
    const files = [];
    for (let i = 1; i <= 12; i++) {
      // The first one dims the picture; after it only the words change.
      await pen.evaluate((o) => (document.querySelector<HTMLElement>(o.of)!.style.opacity = String(o.to)), { of: what.sentence ? ".dim h1" : ".dim", to: i / 12 });
      files.push(`${name}-${i}.png`);
      await shoot(files.at(-1)!);
    }
    return files;
  }
  if (what === "end") return [endTop];
  if ("cut" in what) await draw(`<div class="over"><div class="dim cut"><h1>Cut</h1></div></div>`, PICTURE.h);
  else await draw(`<div class="over"><div class="corner">${safe(what.corner)}</div></div>`, PICTURE.h);
  await shoot(`${name}.png`);
  return [`${name}.png`];
}

/** The goldfish's line in English, over the picture, beside the bubble it translates. */
async function translation({ tag, marks }: (typeof tags)[number]): Promise<string> {
  const { bubble, bowl } = marks.boxes[tag.box];
  const beside = bowl.x + bowl.w + 8;
  // Under the bubble on the right of the bowl, over its upper part: the count under the bowl stays free.
  const place = tag.above ? `left:${bubble.x}px;bottom:${PICTURE.h - bubble.y + 14}px` : `left:${beside}px;width:${PICTURE.w - 16 - beside}px;top:${bubble.y + bubble.h + 30}px`;
  await draw(`<div class="over"><p class="tag${tag.above ? " above" : ""}" style="${place}"><i>English</i>${safe(tag.text)}</p></div>`, PICTURE.h);
  const fits = await pen.evaluate((w) => {
    const e = document.querySelector<HTMLElement>(".tag")!;
    const b = e.getBoundingClientRect();
    return e.scrollWidth <= e.clientWidth && b.top >= 16 && b.right <= w - 8;
  }, PICTURE.w);
  if (!fits) throw new Error(`the translation has no room beside the goldfish: ${tag.text}`);
  const file = `${work}/tag-${++drawn}.png`;
  await shoot(file);
  return file;
}

/** The part of the take's own picture that the end card shows. */
async function stillOf(marks: Marks): Promise<string> {
  const still = marks.still;
  if (!still) throw new Error(`the take of "${marks.section}" has no picture for the end card: record it again`);
  const file = `${work}/still.jpg`;
  const [x, y] = [Math.max(0, still.x - 26), Math.max(0, still.y - 10)];
  const [w, h] = [Math.min(still.w + 52, PICTURE.w - x), Math.min(still.h + 20, PICTURE.h - y)];
  ffmpeg("-i", pictureAt(marks, still.t + 0.1), "-vf", `crop=${w}:${h}:${x}:${y}`, "-q:v", 1, "-frames:v", 1, "-update", 1, file);
  return readFileSync(file).toString("base64");
}

// The end card is drawn whole, then cut where the picture and the caption band meet.
const day = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso));
const takenOn = day(takes.solo.recordedAt);
await draw(
  `<div class="end"><div><h1>${END_CARD.title}</h1><h2>${END_CARD.line}</h2><h3>${END_CARD.vi}</h3>${
    address ? `<p class="address">${safe(address.replace("https://", ""))}</p>` : ""
  }<p class="ask">${END_CARD.ask}</p><p class="price">${END_CARD.price}</p><p class="date">${END_CARD.recorded} ${takenOn}.</p></div><img src="data:image/jpeg;base64,${await stillOf(takes.solo)}"></div>`,
  1080,
);
await pen.evaluate(() => {
  const address = document.querySelector<HTMLElement>(".end p.address");
  for (let size = 76; address && address.scrollWidth > address.clientWidth && size > 40; size -= 2) address.style.fontSize = `${size}px`;
});
const whole = await pen.evaluate(() => [...document.querySelectorAll(".end p, .end h1, .end h2, .end h3, .end img")].every((e) => {
  const b = e.getBoundingClientRect();
  return e.scrollWidth <= e.clientWidth + 1 && b.top >= 20 && b.bottom <= innerHeight - 20 && b.right <= innerWidth - 10;
}));
if (!whole) throw new Error("the end card does not hold its words");
const [endTop, endBottom] = [`${work}/end-top.png`, `${work}/end-bottom.png`];
await shoot(endTop, { x: 0, y: 0, width: 1920, height: PICTURE.h });
await shoot(endBottom, { x: 0, y: PICTURE.h, width: 1920, height: BAND });

const standingAt = (line: Standing | undefined, i: number) =>
  typeof line === "object" ? { text: i - standingFrom.get(line)! < line.seconds * FPS ? line.full : "", once: true } : { text: line ?? "", once: false };

const bandOf: string[] = [];
for (const part of parts) {
  for (let i = part.from; i < part.from + part.count; i++) {
    const caption = captions.find((c) => i >= c.from && i < c.to)?.text ?? "";
    const small = standingAt(part.standing, i);
    bandOf.push(part.id === END_CARD.id ? endBottom : await band(caption, small.text, small.once));
  }
}
const nothing = `${work}/nothing.png`;
await pen.setViewportSize({ width: 1920, height: PICTURE.h });
await pen.setContent("");
await shoot(nothing);
const overOf: string[] = pictures.map(() => nothing);
for (const { what, from, count } of layers) {
  const files = await overlay(what);
  for (let i = 0; i < count; i++) overOf[from + i] = files[Math.min(i, files.length - 1)];
}
const tagOf: string[] = pictures.map(() => nothing);
for (const one of tags) tagOf.fill(await translation(one), one.from, one.to);
await browser.close();

function sequence(name: string, files: string[], kind: string): string {
  mkdirSync(`${work}/${name}`);
  files.forEach((file, i) => symlinkSync(file, `${work}/${name}/${String(i).padStart(6, "0")}.${kind}`));
  return `${work}/${name}/%06d.${kind}`;
}

// ---------- the sound: the tones at the moments they were played, and the bed for the second file ----------

const raw = (name: string, samples: Float32Array) => {
  writeFileSync(`${work}/${name}.f32`, Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength));
  return `${work}/${name}.f32`;
};
const product = productSound(tones, total);
if (narration) for (let i = 0; i < product.length; i++) product[i] *= UNDER_VOICE;

const sound: (string | number)[] = ["-f", "f32le", "-ar", RATE, "-ac", 1, "-i", raw("product", product)];
const mix = ["[0]pan=stereo|c0=c0|c1=c0[product]"]; // not aformat, which would take 3 dB off
const voices = ["[product]"];
if (narration) {
  const lasts = seconds(narration);
  if (lasts > total) console.warn(`WARNING: the narration runs ${clock(lasts)}, the film ${clock(total)}: its end is cut off`);
  sound.push("-i", narration);
  mix.push(`[${voices.length}]aresample=${RATE},loudnorm=I=-16:TP=-1.5,aresample=${RATE},aformat=channel_layouts=stereo[narration]`);
  voices.push("[narration]");
}
if (voiceTake) {
  const hasSound = (JSON.parse(probe(voiceTake, "stream=codec_type")) as { streams: { codec_type: string }[] }).streams.some((s) => s.codec_type === "audio");
  if (!hasSound) console.warn(`WARNING: ${voiceTake} has no sound; its caption says that somebody is speaking`);
  else {
    sound.push("-t", voiceLasts, "-i", voiceTake);
    const ms = Math.round(voiceAt! * 1000);
    mix.push(`[${voices.length}]aresample=${RATE},loudnorm=I=-16:TP=-1.5,aresample=${RATE},aformat=channel_layouts=stereo,adelay=${ms}:all=1[take]`);
    voices.push("[take]");
  }
}
mix.push(`${voices.join("")}amix=inputs=${voices.length}:normalize=0:duration=first[a]`);
ffmpeg(...sound, "-filter_complex", mix.join(";"), "-map", "[a]", "-t", total.toFixed(4), "-c:a", "pcm_f32le", `${work}/sound.wav`);

// The bed makes room for everything in that sound: the tones, the narration, the voice take.
ffmpeg("-i", `${work}/sound.wav`, "-af", "pan=mono|c0=0.5*c0+0.5*c1", "-ar", RATE, "-f", "f32le", `${work}/heard.f32`);
const bytes = readFileSync(`${work}/heard.f32`);
const heard = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
ffmpeg(
  ...["-i", `${work}/sound.wav`, "-f", "f32le", "-ar", RATE, "-ac", 2, "-i", raw("bed", bed(total, [heard]))],
  ...["-filter_complex", "[0][1]amix=inputs=2:normalize=0:duration=first[a]", "-map", "[a]", "-c:a", "pcm_f32le", `${work}/music.wav`],
);

// ---------- the film ----------

ffmpeg(
  ...["-framerate", FPS, "-i", sequence("picture", pictures, "jpg")],
  ...["-framerate", FPS, "-i", sequence("over", overOf, "png")],
  ...["-framerate", FPS, "-i", sequence("band", bandOf, "png")],
  ...["-framerate", FPS, "-i", sequence("tag", tagOf, "png")],
  ...["-i", `${work}/sound.wav`, "-filter_complex_threads", 4, "-filter_complex"],
  [
    `[0]crop=${PICTURE.w}:${PICTURE.h}:0:0,format=gbrp[p]`,
    "[p][1]overlay=0:0:format=gbrp[p]",
    "[p][3]overlay=0:0:format=gbrp[p]",
    "[2]format=gbrp[b]",
    "[p][b]vstack,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv[v]",
  ].join(";"),
  ...["-map", "[v]", "-map", "4:a", "-frames:v", pictures.length],
  ...["-c:v", "libx264", "-preset", "medium", "-crf", 17, "-threads", 4, "-r", FPS],
  ...["-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", `${work}/film.mp4`],
);
ffmpeg(
  ...["-i", `${work}/film.mp4`, "-i", `${work}/music.wav`, "-map", "0:v", "-map", "1:a", "-c:v", "copy"],
  ...["-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", `${work}/film-music.mp4`],
);
renameSync(`${work}/film.mp4`, out);
renameSync(`${work}/film-music.mp4`, outMusic);

const main = out === `${film}/ca-vang-film.mp4`;
if (main) {
  const every = 3;
  const columns = 6;
  ffmpeg(
    ...["-i", out, "-frames:v", 1, "-q:v", 4, "-update", 1, "-threads", 4, "-vf"],
    [
      `select='isnan(prev_selected_t)+gte(t-prev_selected_t,${every}-0.001)'`,
      "scale=640:-2",
      "drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf:text='%{pts\\:hms}':x=8:y=8:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=5",
      `tile=${columns}x${Math.ceil(Math.ceil(total / every) / columns)}:padding=6:color=0x888888`,
    ].join(","),
    `${film}/contact-sheet.jpg`,
  );
}

// ---------- the notes ----------

/** Nobody here can listen, so both files are measured as they were written. */
function measured(file: string): string {
  const heardBy = spawnSync("nice", ["-n", "15", "ffmpeg", "-hide_banner", "-nostats", "-i", file, "-vn", "-af", "volumedetect,silencedetect=n=-50dB:d=1.5", "-f", "null", "-"], { encoding: "utf8" }).stderr;
  const level = (name: string) => Number(new RegExp(`${name}_volume: (-?[\\d.]+)`).exec(heardBy)?.[1]);
  const quiet = [...heardBy.matchAll(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g)].map((m) => [Number(m[1]) - Number(m[2]), Number(m[2])]);
  const silences = quiet.length ? quiet.map(([at, lasts]) => `${clock(at)} for ${lasts.toFixed(1)} s`).join(", ") : "none";
  return `mean ${level("mean")} dB, loudest peak ${level("max")} dB; silences of 1.5 s or more under -50 dB: ${silences}`;
}

const captionRows = captions.map((c) => ({ shot: c.shot, from: c.from / FPS, seconds: (c.to - c.from) / FPS, text: c.text.replace(/\u00a0/g, " ") }));
const shotRows = parts.map((p) => ({ id: p.id, from: p.from / FPS, seconds: p.count / FPS }));
if (main) {
  writeFileSync(`${film}/timeline.json`, `${JSON.stringify({ total, shots: shotRows, captions: captionRows, tones: tones.length }, null, 1)}\n`);
  const tries = readFileSync(`${film}/takes/log.jsonl`, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as Try);
  const recut = tries.filter((t) => t.section.length > 1);
  const before = tries.filter((t) => t.section.length === 1);
  const count = (list: Try[]) => {
    const calls: Record<string, number> = {};
    for (const t of list) for (const [k, n] of Object.entries(t.modelCalls)) calls[k] = (calls[k] ?? 0) + n;
    return Object.entries(calls).map(([k, n]) => `${n} ${k}`).join(", ") || "none";
  };
  const thrown = (list: Try[]) => list.filter((t) => !t.ok).map((t) => `- Thrown away, ${t.at}, ${t.section}, after ${t.step}: ${t.why}`).join("\n") || "- None thrown away.";
  const attempts = ["solo", "class", "make", "board"].map((s) => {
    const of = recut.filter((t) => t.section === s);
    const used = takes[s as SectionId]?.recordedAt; // "board" was a section of its own until the class reached the board
    const good = of.filter((t) => t.ok).length;
    return `| ${s} | ${of.length} | ${of.length - good} | ${good - (used ? 1 : 0)} | ${used ?? "none: the board is now the end of the class take"} |`;
  });
  /** With the first caption of its shot; the two drawn cards have none. */
  const startOf = (id: string) => (captionRows.find((c) => c.shot === id) ?? shotRows.find((s) => s.id === id)!).from;
  writeFileSync(
    `${film}/README.md`,
    `# The demo film

Written by \`scripts/film/build.mts\`; do not edit by hand. The plan and the words are in \`docs/FILM.md\`.

## Adding the builder's voice

1. Watch the film with the sound off, and read each paragraph of the narration in \`docs/FILM.md\` aloud when its first caption appears. The true times are at the end of "Shots" below.
2. Record it as one audio file that starts when the film starts, and save it as \`film/voice/narration.m4a\` (or .wav or .mp3).
3. Run the rebuild command (it records nothing and calls no model):

\`\`\`
nice -n 15 npx tsx scripts/film/build.mts${address ? ` --address ${address}` : ""}
\`\`\`

The build lowers the goldfish's tones and the bed under the voice, in both files. Nothing else changes.${address ? "" : " When the public address is known, add `--address https://ADDRESS` to the command."}

## The film

- **Two files, the same pictures and the same tones.** Nobody on this machine can listen: the levels were measured, not heard. Listen to both, choose one, and upload that one.
  - \`film/ca-vang-film.mp4\`: the tones alone, silence between them. Measured: ${measured(out)}.
  - \`film/ca-vang-film-music.mp4\`: the same with a quiet bed under it. The bed is made by the build itself (\`scripts/film/sound.ts\`): slow soft notes of D major pentatonic, about ${BED_MEAN_DB} dB mean, lower under the tones and under a voice, faded in and out. No recording and no third-party audio is in it. Measured: ${measured(outMusic)}.
- ${clock(total)} (${total.toFixed(1)} s), 1920x1080, ${FPS} frames a second, H.264, one AAC stream
- Recorded on the running product on ${takenOn}; built on ${day(new Date().toISOString())}
- Address on the end card: ${address ?? "**none yet: build again with `--address https://…` before publishing**"}
- Narration: ${narration ? "laid in" : "none"}. Voice take: ${voiceTake ? "laid in" : "none"}.
- Sound: the goldfish's tones, one for each syllable, their loudest peaks near ${TONES_PEAK_DB} dB. They are the tones the product played in the take, while it was taught and beside the marked papers, made again from the pitch, start and length its own code asked for, at the moments it played them. One line is heard a second time: the opening shows the marked paper of shot 4a again, and the tones the product played there for the same line are heard with it (\`heard\` in \`scripts/film/script.ts\`; without it the opening is silent). The build stops if two tones ever sound at once.

## Commands

Everything again: records three sections (${["solo", "class", "make"].map((s) => `${s} ${Math.round(takes[s as SectionId].duration)} s`).join(", ")}), tries each up to three times, then builds. Five to eight minutes when every first try is good, and about ${count((["solo", "class", "make"] as SectionId[]).map((s) => ({ modelCalls: takes[s].modelCalls }) as unknown as Try))} calls to the model:

\`\`\`
nice -n 15 npx tsx scripts/film/record.mts --build --address https://ADDRESS
\`\`\`

Only a caption, the address or the voice has changed: builds from the last good takes, two to four minutes, no call to the model:

\`\`\`
nice -n 15 npx tsx scripts/film/build.mts --address https://ADDRESS
\`\`\`

Needs the product on http://localhost:3457 (or \`--base\`) for the first, Chrome and ffmpeg for both. \`record.mts solo\` (or \`class\`, or \`make\`) records one section. A new good take replaces the old one; a bad one is deleted, counted below, and the old one stays.

Optional, laid in when the file is there: \`film/voice/narration.m4a\` (or .wav, .mp3) from 0:00, with the tones and the bed lowered under it; \`film/voice/take.mp4\` (or .webm, .mov), up to ${VOICE.maxSeconds} seconds, before the class.

## Shots

| Shot | Starts at | Length |
|---|---|---|
${shotRows.map((s) => `| ${s.id} | ${clock(s.from)} | ${s.seconds.toFixed(1)} s |`).join("\n")}

| Caption starts | Stays | Words |
|---|---|---|
${captionRows.map((c) => `| ${clock(c.from)} | ${c.seconds.toFixed(1)} s | ${c.text} |`).join("\n")}

| English beside the goldfish's bubble | Stays | Words |
|---|---|---|
${tags.map(({ tag, from, to }) => `| ${clock(from / FPS)} | ${((to - from) / FPS).toFixed(1)} s | ${tag.text} |`).join("\n")}

For the narration, each paragraph starts with the first caption of its shot:

${NARRATION.map(([id, words]) => `- ${clock(startOf(id))} “${words}”`).join("\n")}

## Every attempt

A take is kept only if it is the one the captions describe; \`record.mts\` checks this itself.

| Section | Attempts | Thrown away | Good, replaced by a later one | The take in the film (UTC) |
|---|---|---|---|---|
${attempts.join("\n")}

Model calls in all of them: ${count(recut)}.

${thrown(recut)}

What the goldfish and the papers said in the takes that are in the film:

${Object.values(takes).flatMap((m) => Object.entries(m.seen).map(([k, v]) => `- ${m.section}, ${k}: ${v}`)).join("\n")}

## The earlier long cut

3:22, silent, replaced by this film. ${before.length} attempts, ${before.filter((t) => !t.ok).length} thrown away; model calls: ${count(before)}.

${thrown(before)}
`,
  );
}
rmSync(work, { recursive: true, force: true });
for (const s of shotRows) console.log(`${clock(s.from).padStart(7)}  ${s.seconds.toFixed(1).padStart(5)} s  ${s.id}`);
console.log(`film: ${out} (${clock(total)}), ${tones.length} tones`);
console.log(probe(out, "format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,channels"));
