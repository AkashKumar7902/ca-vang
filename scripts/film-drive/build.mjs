// Assembles film/ca-vang-drive-film.mp4 from the take that record.mjs left in film/drive-takes/drive.
//   nice -n 10 node scripts/film-drive/build.mjs [--plan] [--take drive]
//
// Nothing is sped up or slowed down: every picture of the film is a picture of the take, shown for the thirtieth
// of a second in which it was taken. The take's pictures are 1440 by 810 (script.mjs says why) and the film
// enlarges them to 1920 by 1080. Where the take is left and entered again, the film says "Cut".
// Captions are drawn by Chrome with the product's own typefaces and laid over the picture by ffmpeg.
// Sound: the product's own, as its code made it in the take, cut with the pictures; and from the result sheet on
// (the sheet, the board, the end card), where the product is silent, a quiet bed made by scripts/film/sound.ts.
// No other audio.
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { bed, RATE } from "../film/sound.ts";
import { BASE, END, FPS } from "./script.mjs";
import { shots } from "./shots.mjs";

const args = process.argv.slice(2);
const planOnly = args.includes("--plan");
const film = fileURLToPath(new URL("../../film", import.meta.url));
const work = `${film}/drive-build`;
const out = `${film}/ca-vang-drive-film.mp4`;
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

const ffmpeg = (...a) => execFileSync("nice", ["-n", "10", "ffmpeg", "-v", "error", "-y", ...a.map(String)], { stdio: ["ignore", "inherit", "inherit"], maxBuffer: 1 << 30 });

// ---------- the takes ----------

const takes = {};
function takeOf(name = "drive") {
  if (!takes[name]) {
    const dir = `${film}/drive-takes/${name}`;
    if (!existsSync(`${dir}/marks.json`)) throw new Error(`no take "${name}": record it first`);
    const marks = JSON.parse(readFileSync(`${dir}/marks.json`, "utf8"));
    takes[name] = { name, dir, marks, times: marks.frames.map((f) => f.t) };
  }
  return takes[name];
}
/** The time of the first event of that name (the n-th with `name#n`), plus some seconds. */
function when([name, plus = 0], take = "drive") {
  const [what, nth = "1"] = name.split("#");
  const event = takeOf(take).marks.events.filter((e) => e.what === what || e.what.startsWith(`${what}:`) || e.what.startsWith(`${what} `))[Number(nth) - 1];
  if (!event) throw new Error(`the take "${take}" has no event "${name}"`);
  return event.t + plus;
}
/** The picture taken nearest to that moment: its place in the take. */
function pictureAt(take, t) {
  const { times } = takeOf(take);
  let low = 0;
  let high = times.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (times[mid] <= t) low = mid;
    else high = mid;
  }
  return Math.abs(times[high] - t) < Math.abs(times[low] - t) ? high : low;
}
const fileOf = ({ take, index }) => `${takeOf(take).dir}/${takeOf(take).marks.frames[index].file}`;
const marks = takeOf("drive").marks;
/**
 * The take notes when its sound recorder said it had started; the recorder had in fact been running for a moment
 * by then (the page was busy loading), so every sound lies that much late against the pictures. Measured on the
 * five tickets of the take: the stamp's thud began 0.19 to 0.23 s after the stamp's first picture, each time, and
 * the product starts the two together. The sound is moved earlier by this much, and by no more than was measured.
 */
const SOUND_LATE = 0.18;

const SHOTS = shots((name) => when([name]), (name) => existsSync(`${film}/drive-takes/${name}/marks.json`));

// ---------- the timeline ----------

const pictures = []; // { take, index } for each frame of the film
const pieces = []; // { id, from (film frame), count, take, start (take seconds), cut, quiet }
const captions = []; // { from, to (film frames), text, small, pos }
const cuts = []; // { from, to }
let endAt = null;
let bedAt = null; // the film frame from which the bed plays

for (const shot of SHOTS) {
  if (shot.end) {
    const last = captions.at(-1);
    if (last && last.to === Infinity) last.to = pictures.length;
    endAt = pictures.length;
    const still = pictures.at(-1);
    for (let i = 0; i < Math.round(shot.end * FPS); i++) pictures.push(still);
    pieces.push({ id: shot.id, from: endAt, count: pictures.length - endAt, take: null, start: null, cut: false, quiet: true });
    continue;
  }
  const takeName = shot.take ?? "drive";
  const [start, end] = [when(shot.from, takeName), when(shot.to, takeName)];
  const count = Math.round((end - start) * FPS);
  if (count <= 0) throw new Error(`shot ${shot.id} has no length (${start.toFixed(2)} to ${end.toFixed(2)})`);
  const from = pictures.length;
  for (let i = 0; i < count; i++) pictures.push({ take: takeName, index: pictureAt(takeName, start + i / FPS) });
  pieces.push({ id: shot.id, from, count, take: takeName, start, cut: !!shot.cut, quiet: !!shot.quiet });
  if (shot.cut) cuts.push({ from, to: from + Math.round(0.9 * FPS) });
  if (shot.bed && bedAt === null) bedAt = from + Math.round((when(shot.bed, takeName) - start) * FPS);
  for (const cue of shot.captions ?? []) {
    const at = from + Math.max(0, Math.round((typeof cue.at === "number" ? cue.at : when(cue.at, takeName) - start) * FPS));
    const last = captions.at(-1);
    if (last && last.to > at) last.to = at;
    if (cue.text) captions.push({ from: at, to: Infinity, text: cue.text, small: cue.small, pos: cue.pos ?? "top", width: cue.width, shot: shot.id });
  }
}
const total = pictures.length;
for (const c of captions) c.to = Math.min(c.to, endAt ?? total);
const clock = (frame) => `${Math.floor(frame / FPS / 60)}:${(frame / FPS % 60).toFixed(1).padStart(4, "0")}`;

console.log(`film: ${clock(total)} (${(total / FPS).toFixed(1)} s), ${pieces.length} pieces`);
for (const p of pieces) console.log(`  ${clock(p.from).padStart(7)}  ${(p.count / FPS).toFixed(1).padStart(5)} s  ${p.cut ? "Cut  " : "     "}${p.id}`);
for (const c of captions) {
  const words = `${c.text} ${c.small ?? ""}`.split(/\s+/).filter(Boolean).length;
  const secs = (c.to - c.from) / FPS;
  console.log(`  ${clock(c.from).padStart(7)}  ${secs.toFixed(1).padStart(5)} s  ${(words / secs).toFixed(1)} w/s${words / secs > 3.4 ? " FAST" : ""}  ${c.text}${c.small ? `  [${c.small}]` : ""}`);
}
// How even the takes are where the film uses them: a picture shown twice in a row while the street moves is a stutter.
{
  let [twice, moving] = [0, 0];
  for (const p of pieces) {
    if (p.start === null) continue;
    const { times } = takeOf(p.take);
    for (let i = p.from + 1; i < p.from + p.count; i++) {
      const { index } = pictures[i];
      if (index + 1 >= times.length || times[index + 1] - times[index] >= 0.05) continue; // the picture stood still
      moving++;
      if (index === pictures[i - 1].index) twice++;
    }
  }
  console.log(`smoothness: of ${moving} film frames taken while the picture was changing, ${twice} repeat the frame before (${((100 * twice) / Math.max(1, moving)).toFixed(1)} %)`);
}
if (planOnly) process.exit(0);

// ---------- the words over the picture ----------

const home = await (await fetch(BASE)).text();
const sheets = [...home.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)].map((m) => /href="([^"]+)"/.exec(m[0])?.[1]).filter(Boolean);
const htmlClass = /<html[^>]*class="([^"]*)"/.exec(home)?.[1] ?? "";
const safe = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>");
// Behind the end card, out of focus: the street where the taught sentence was driven right.
const still = endAt === null ? "" : readFileSync(fileOf({ take: "drive", index: pictureAt("drive", when(["amber.right pass", 1.0])) })).toString("base64");

const browser = await chromium.launch({ executablePath: "/opt/google/chrome/chrome" });
const pen = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await pen.route(`${BASE}/__film`, (route) =>
  route.fulfill({
    contentType: "text/html; charset=utf-8",
    body: `<!doctype html><html class="${htmlClass}"><head>${sheets.map((href) => `<link rel="stylesheet" href="${href}">`).join("")}<style>
      html, body { margin: 0; width: 1920px; height: 1080px; background: transparent !important; overflow: hidden; }
      body { font-family: var(--ui); color: #fdfcf7; }
      .cap { position: absolute; left: 88px; max-width: 1400px; box-sizing: border-box; padding: 16px 30px 20px; border-radius: 18px;
             background: rgba(15, 33, 29, 0.93); font: 600 43px/1.28 var(--ui); letter-spacing: -0.005em; text-wrap: balance; }
      .cap.top { top: 34px; } .cap.bottom { bottom: 30px; }
      .cap small { display: block; margin-top: 6px; font: 500 29px/1.3 var(--ui); color: #c9dbd4; }
      .cut { position: absolute; left: 40px; bottom: 36px; padding: 6px 22px 8px; border-radius: 999px; background: rgba(15, 33, 29, 0.93);
             font: 600 30px/1.3 var(--ui); color: #ffd9a8; }
      .cut.right { left: auto; right: 40px; } /* where the words are at the bottom, beside them and not on them */
      .end { position: absolute; inset: 0; background: #142a25; overflow: hidden; }
      .end img { position: absolute; inset: -40px; width: 2000px; height: 1160px; object-fit: cover; filter: blur(18px) brightness(0.32) saturate(0.9); }
      .end .in { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: center; padding: 0 150px; }
      .end .name { margin: 0 0 26px; font: 600 38px/1.2 var(--ui); color: #ffd9a8; }
      .end h1 { margin: 0; font: 400 104px/1.08 var(--hand); color: #fdfcf7; }
      .end .address { margin: 54px 0 0; font: 700 76px/1.1 var(--ui); color: #ff9d3d; letter-spacing: -0.01em; }
      .end .pays { margin: 50px 0 0; font: 600 44px/1.3 var(--ui); max-width: 1500px; }
      .end .small { margin: 16px 0 0; font: 500 31px/1.35 var(--ui); color: #c9dbd4; }
    </style></head><body></body></html>`,
  }),
);
await pen.goto(`${BASE}/__film`);
await pen.evaluate(() => document.fonts.ready);

const drawn = new Map();
async function draw(key, html) {
  if (drawn.has(key)) return drawn.get(key);
  const file = `${work}/over-${String(drawn.size).padStart(3, "0")}.png`;
  await pen.evaluate((inner) => (document.body.innerHTML = inner), html);
  await pen.evaluate(() => document.fonts.ready);
  const spill = await pen.evaluate(() => [...document.querySelectorAll(".cap")].some((e) => e.getBoundingClientRect().height > (e.style.maxWidth ? 270 : 210) || e.scrollWidth > e.clientWidth));
  if (spill) throw new Error(`a caption takes more than two lines: ${key}`);
  await pen.screenshot({ path: file, omitBackground: true });
  drawn.set(key, file);
  return file;
}
const blank = await draw("blank", "");

const edges = [...new Set([0, total, ...(endAt === null ? [] : [endAt]), ...captions.flatMap((c) => [c.from, c.to]), ...cuts.flatMap((c) => [c.from, c.to])])].filter((f) => f >= 0 && f <= total).sort((a, b) => a - b);
const overlay = [];
const endCard = (opacity) =>
  `<div class="end" style="opacity:${opacity}"><img src="data:image/jpeg;base64,${still}"><div class="in"><p class="name">${safe(END.name)}</p><h1>${safe(END.line)}</h1><p class="address">${safe(END.address)}</p><p class="pays">${safe(END.pays)}</p><p class="small">${safe(END.small)}</p></div></div>`;
for (let i = 0; i + 1 < edges.length; i++) {
  const [from, to] = [edges[i], edges[i + 1]];
  if (endAt !== null && from >= endAt) {
    // The card comes up over the last picture in a third of a second.
    const steps = Math.min(10, to - from - 1);
    for (let k = 1; k <= steps; k++) overlay.push({ file: await draw(`end ${k}`, endCard((k / (steps + 1)).toFixed(3))), frames: 1 });
    overlay.push({ file: await draw("end", endCard(1)), frames: to - from - steps });
    continue;
  }
  const cap = captions.find((c) => c.from <= from && c.to >= to);
  const cut = cuts.some((c) => c.from <= from && c.to >= to);
  const html = (opacity) =>
    `${cap ? `<div class="cap ${cap.pos}" style="opacity:${opacity}${cap.width ? `;max-width:${cap.width}px` : ""}">${safe(cap.text)}${cap.small ? `<small>${safe(cap.small)}</small>` : ""}</div>` : ""}${cut ? `<div class="cut${cap?.pos === "bottom" ? " right" : ""}">Cut</div>` : ""}`;
  if (!html(1)) {
    overlay.push({ file: blank, frames: to - from });
    continue;
  }
  // New words come up over three frames; at a cut they are there with the picture.
  const steps = cap && cap.from === from && !cut && to - from > 4 ? [0.3, 0.6, 0.85] : [];
  for (const opacity of steps) overlay.push({ file: await draw(html(opacity), html(opacity)), frames: 1 });
  overlay.push({ file: await draw(html(1), html(1)), frames: to - from - steps.length });
}
await browser.close();

// ---------- the sound ----------

const samples = Math.ceil((total / FPS) * RATE);
const track = new Float32Array(samples * 2);
const take = takeOf("drive").dir;
if (existsSync(`${take}/sound.webm`)) {
  ffmpeg("-i", `${take}/sound.webm`, "-ac", 2, "-ar", RATE, "-f", "f32le", `${work}/product.f32`);
  const raw = readFileSync(`${work}/product.f32`);
  const product = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength >> 2);
  const edge = Math.round(0.04 * RATE);
  for (const p of pieces) {
    if (p.take !== "drive" || p.quiet) continue;
    const src = Math.round((p.start - marks.soundAt + SOUND_LATE) * RATE);
    const dst = Math.round((p.from / FPS) * RATE);
    const n = Math.round((p.count / FPS) * RATE);
    for (let i = 0; i < n; i++) {
      const s = src + i;
      if (s < 0 || 2 * s + 1 >= product.length || dst + i >= samples) continue;
      const fade = Math.min(1, i / edge, (n - 1 - i) / edge); // no click where the take is left or entered
      track[2 * (dst + i)] = product[2 * s] * fade;
      track[2 * (dst + i) + 1] = product[2 * s + 1] * fade;
    }
  }
}
// The product's level is set for a laptop in a room; the film raises all of it by one amount.
let [sum, heard, peak] = [0, 0, 0];
for (const v of track) {
  if (v !== 0) (sum += v * v), heard++;
  peak = Math.max(peak, Math.abs(v));
}
const mean = heard ? Math.sqrt(sum / heard) : 0;
const gain = mean ? Math.min(10 ** (-21 / 20) / mean, 10 ** (-2 / 20) / peak) : 1;
for (let i = 0; i < track.length; i++) track[i] *= gain;
const soundNote = { productMeanDb: mean ? +(20 * Math.log10(mean)).toFixed(1) : null, productPeakDb: peak ? +(20 * Math.log10(peak)).toFixed(1) : null, gainDb: +(20 * Math.log10(gain)).toFixed(1) };

// Where the product is silent (its result sheet, the board, the end card): the bed, made from numbers.
const quiet = bedAt ?? pieces.find((p) => p.quiet)?.from;
if (quiet !== undefined) {
  const at = Math.round((quiet / FPS) * RATE);
  const music = bed(total / FPS - quiet / FPS, []);
  const lift = 10 ** (4 / 20);
  for (let i = 0; i < music.length / 2 && at + i < samples; i++) {
    track[2 * (at + i)] += music[2 * i] * lift;
    track[2 * (at + i) + 1] += music[2 * i + 1] * lift;
  }
  soundNote.bedFrom = +(quiet / FPS).toFixed(1);
}
writeFileSync(`${work}/sound.f32`, Buffer.from(track.buffer));

// ---------- the film ----------

const list = (rows) => `ffconcat version 1.0\n${rows.map((r) => `file '${r.file}'\nduration ${(r.frames / FPS).toFixed(6)}`).join("\n")}\nfile '${rows.at(-1).file}'\n`;
// One line for every frame of the film, also where a picture stands: a long hold at the end of such a list is lost.
const runs = pictures.map((picture) => ({ file: fileOf(picture), frames: 1 }));
writeFileSync(`${work}/pictures.txt`, list(runs));
writeFileSync(`${work}/overlay.txt`, list(overlay));
ffmpeg(
  ...["-f", "concat", "-safe", 0, "-i", `${work}/pictures.txt`],
  ...["-f", "concat", "-safe", 0, "-i", `${work}/overlay.txt`],
  ...["-f", "f32le", "-ar", RATE, "-ac", 2, "-i", `${work}/sound.f32`],
  "-filter_complex",
  [
    `[0:v]fps=${FPS},scale=1920:1080:flags=lanczos:in_color_matrix=bt601:in_range=pc,format=gbrp[p]`,
    `[1:v]fps=${FPS},format=gbrap[o]`,
    `[p][o]overlay=0:0:format=gbrp:eof_action=repeat,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]`,
  ].join(";"),
  ...["-map", "[v]", "-map", "2:a", "-t", (total / FPS).toFixed(4), "-r", FPS],
  ...["-c:v", "libx264", "-preset", "medium", "-crf", 19, "-threads", 4, "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"],
  ...["-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out],
);

writeFileSync(
  `${film}/ca-vang-drive-film.json`,
  JSON.stringify(
    {
      built: new Date().toISOString(),
      recorded: marks.recorded,
      from: marks.base,
      seconds: +(total / FPS).toFixed(2),
      pieces: pieces.map((p) => ({ id: p.id, at: clock(p.from), seconds: +(p.count / FPS).toFixed(2), cut: p.cut })),
      captions: captions.map((c) => ({ at: clock(c.from), seconds: +((c.to - c.from) / FPS).toFixed(2), text: c.text, small: c.small })),
      end: END,
      sound: soundNote,
      results: marks.results,
    },
    null,
    1,
  ),
);
console.log(`wrote ${out}`, JSON.stringify(soundNote));
