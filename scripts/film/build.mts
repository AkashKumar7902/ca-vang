// Assembles film/ca-vang-film.mp4 from the takes in film/takes.
//   npx tsx scripts/film/build.mts [--base http://localhost:3457] [--without E]
// --base is the address printed on the end card, and must be the one the takes were recorded on.
// Every section is required; --without leaves one out on purpose, and film/README.md says so.
import { chromium, type Page } from "playwright-core";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { AGORA_CAPTION, END_CARD, SECTIONS, type Marks } from "./script.ts";

const args = process.argv.slice(2);
const command = `nice -n 15 npx tsx scripts/film/build.mts ${args.join(" ")}`.trim();
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args.splice(i, 2)[1];
};
const base = (flag("--base") ?? "http://localhost:3457").replace(/\/$/, "");
const without = (flag("--without") ?? "").split(",").filter(Boolean);
if (args.length) throw new Error(`what is ${args.join(" ")}?`);

const film = fileURLToPath(new URL("../../film", import.meta.url));
const work = `${film}/build`;
const out = `${film}/ca-vang-film.mp4`;
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

const FPS = 30;
const PICTURE = { x: 160, y: 14, w: 1600, h: 900 };
const BAND = { y: 924, h: 156 };
/** Section C: three pages side by side, as wide as the frame allows. Labels sit above. */
const TRIO: Record<string, { x: number; y: number; w: number; h: number; label: string }> = {
  teacher: { x: 24, y: 144, w: 1216, h: 684, label: "Teacher" },
  minh: { x: 1264, y: 144, w: 304, h: 658, label: "Minh" },
  lan: { x: 1592, y: 144, w: 304, h: 658, label: "Lan" },
};

const ffmpeg = (...a: (string | number)[]) =>
  execFileSync("nice", ["-n", "15", "ffmpeg", "-v", "error", "-y", ...a.map(String)], { stdio: ["ignore", "inherit", "inherit"] });
const probe = (file: string, entries: string) =>
  execFileSync("ffprobe", ["-v", "error", "-show_entries", entries, "-of", "json", file], { encoding: "utf8" });

const X264 = ["-c:v", "libx264", "-preset", "medium", "-crf", 18, "-threads", 4, "-r", FPS, "-video_track_timescale", 15360];
const TO_YUV = "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv";

// ---------- the takes ----------

const names = (Object.keys(SECTIONS) as Marks["section"][]).filter((s) => !without.includes(s));
const takes = names.map((s): Marks => {
  const file = `${film}/takes/${s}/marks.json`;
  if (!existsSync(file)) throw new Error(`no good take of section ${s}: record it, or leave it out with --without ${s}`);
  const marks = JSON.parse(readFileSync(file, "utf8")) as Marks;
  if (marks.base !== base) throw new Error(`section ${s} was recorded on ${marks.base}, not ${base}: the end card would be untrue`);
  if (marks.steps.map((x) => x.id).join() !== SECTIONS[s].map((x) => x.id).join()) throw new Error(`section ${s}: steps differ from script.ts`);
  return marks;
});

// ---------- drawing with Chrome: the real fonts, the Vietnamese letters right ----------

const HEAD = `<!doctype html><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Patrick+Hand&display=block" rel="stylesheet">
<style>
  * { box-sizing: border-box; margin: 0; }
  :root { --board: #1d3b34; --board-line: #2c5249; --chalk: #f3f0e6; --chalk-dim: #a9c0b8; --gold: #ff8a1f;
          --hand: "Patrick Hand"; --ui: "Be Vietnam Pro"; }
  body { width: 1920px; font-family: var(--ui); color: var(--chalk); -webkit-font-smoothing: antialiased; }
  .band { height: ${BAND.h}px; padding: 0 60px; display: grid; align-content: center; justify-items: center; text-align: center; }
  .band p { max-width: 1760px; font-size: 36px; font-weight: 500; line-height: 46px; text-wrap: balance; }
  .band q { quotes: none; color: var(--gold); }
  .band small { margin-top: 2px; font-size: 22px; line-height: 28px; color: var(--chalk-dim); }
  .stage { position: relative; height: 1080px; background: var(--board); }
  .frame { position: absolute; outline: 2px solid #3a6257; box-shadow: 0 10px 34px rgba(0,0,0,.45); background: #142a25; }
  .label { position: absolute; font-size: 22px; font-weight: 600; line-height: 30px; color: var(--chalk-dim); }
  .end { height: 1080px; padding: 0 180px; display: grid; align-content: center; background: radial-gradient(1800px 1050px at 30% 20%, #23463d, var(--board)); }
  .end h1 { font: 400 210px/0.95 var(--hand); text-shadow: 0 0 1px rgba(243,240,230,.6); }
  .end h2 { margin-top: 64px; font: 400 74px/1.1 var(--hand); color: var(--gold); }
  .end p { margin-top: 30px; max-width: 1560px; font-size: 38px; font-weight: 500; line-height: 1.4; text-wrap: balance; color: var(--chalk); }
  .end h2 + p { margin-top: 60px; }
  .end p.credit { margin-top: 56px; font-size: 28px; font-weight: 400; color: var(--chalk-dim); }
</style>`;
const safe = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/opt/google/chrome/chrome", headless: true });
const pen: Page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
async function draw(html: string, file: string, height: number) {
  await pen.setViewportSize({ width: 1920, height });
  await pen.setContent(`${HEAD}${html}`, { waitUntil: "networkidle" });
  const missing = await pen.evaluate(async () => {
    await document.fonts.ready;
    const used = new Set([...document.querySelectorAll("p, h1, h2, small, .label")].map((e) => getComputedStyle(e).fontFamily.replace(/"/g, "")));
    return [...used].filter((family) => ![...document.fonts].some((f) => f.family.replace(/"/g, "") === family && f.status === "loaded"));
  });
  if (missing.length) throw new Error(`fonts did not load: ${missing.join(", ")}`);
  await pen.screenshot({ path: file, omitBackground: true });
}

function captionOf(text: string, small: string | undefined, marks: Marks): string {
  const words = text.replace("AGORA-CAPTION", AGORA_CAPTION[marks.agoraCaption]);
  return `<div class="band"><p>${safe(words).replace(/“[^”]*”/g, "<q>$&</q>")}</p>${small ? `<small>${safe(small)}</small>` : ""}</div>`;
}

async function drawCaption(shown: Shown, marks: Marks, file: string) {
  await draw(captionOf(shown.text, shown.small, marks), file, BAND.h);
  const size = await pen.evaluate(() => {
    const p = document.querySelector(".band p")!.getBoundingClientRect();
    const all = [...document.querySelectorAll(".band > *")].map((e) => e.getBoundingClientRect());
    return { lines: Math.round(p.height / 46), top: Math.min(...all.map((r) => r.top)), bottom: Math.max(...all.map((r) => r.bottom)) };
  });
  if (size.lines > 2 || size.top < 0 || size.bottom > BAND.h) throw new Error(`caption ${shown.name} does not fit: ${JSON.stringify(size)}`);
}

/** One caption and the time it is on screen, in seconds from the section's start. */
interface Shown {
  name: string;
  text: string;
  small?: string;
  from: number;
  to: number;
  stays?: boolean;
}

function captionsOf(marks: Marks): Shown[] {
  const all: Shown[] = [];
  for (const [i, step] of SECTIONS[marks.section].entries()) {
    const { start, end, moment } = marks.steps[i];
    if ((step.fromMoment || step.atMoment) && moment === undefined) {
      throw new Error(`step ${step.id}: the take does not say when its result appeared; record it again`);
    }
    const from = step.fromMoment ? moment! : start;
    const before = all.at(-1);
    if (before?.stays) before.to = from;
    all.push({ name: step.id, text: step.caption, small: step.small, from, to: step.atMoment ? moment! : end, stays: step.stays });
    if (step.atMoment) all.push({ name: `${step.id}-then`, text: step.atMoment, from: moment!, to: end });
  }
  return all;
}

const box = (r: { x: number; y: number; w: number; h: number }) => `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;
await draw(`<div class="stage"><div class="frame" style="${box(PICTURE)}"></div></div>`, `${work}/one.png`, 1080);
await draw(
  `<div class="stage">${Object.values(TRIO)
    .map((r) => `<div class="frame" style="${box(r)}"></div><p class="label" style="left:${r.x + 2}px;top:${r.y - 40}px">${r.label}</p>`)
    .join("")}</div>`,
  `${work}/trio.png`,
  1080,
);
const today = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date());
const overAgora = takes.find((m) => m.section === "C")?.agoraCaption === "agora";
const credit = (overAgora ? END_CARD.agoraCredit : "") + END_CARD.credit.replace("BUILD-TO-FILL", `${new URL(base).host}, ${today}`);
await draw(
  `<div class="end"><h1>${END_CARD.title}</h1><h2>${END_CARD.line}</h2>${END_CARD.small
    .map((s) => `<p>${safe(s)}</p>`)
    .join("")}<p class="credit">${safe(credit)}</p></div>`,
  `${work}/end.png`,
  1080,
);

// ---------- one section ----------

/** One picture for each frame of the film: the newest the browser had sent by then. */
function lineUp(marks: Marks, track: Marks["tracks"][number], count: number): string {
  const dir = `${work}/${marks.section}-${track.name}`;
  mkdirSync(dir);
  let at = 0;
  for (let i = 0; i < count; i++) {
    while (at + 1 < track.frames.length && track.frames[at + 1].t <= i / FPS) at++;
    symlinkSync(`../../takes/${marks.section}/${track.frames[at].file}`, `${dir}/${String(i).padStart(6, "0")}.jpg`);
  }
  return `${dir}/%06d.jpg`;
}

const parts: { name: string; file: string; seconds: number }[] = [];
for (const marks of takes) {
  const count = Math.round(marks.duration * FPS);
  const trio = marks.tracks.length > 1;
  const inputs: (string | number)[] = ["-loop", 1, "-framerate", FPS, "-i", `${work}/${trio ? "trio" : "one"}.png`];
  const filters = ["[0]format=gbrp[v]"];
  let input = 1;
  for (const track of marks.tracks) {
    const at = trio ? TRIO[track.name] : PICTURE;
    inputs.push("-framerate", FPS, "-i", lineUp(marks, track, count));
    filters.push(`[${input}]scale=${at.w}:${at.h}:flags=lanczos,format=gbrp[p${input}]`, `[v][p${input}]overlay=${at.x}:${at.y}:format=gbrp[v]`);
    input++;
  }
  for (const shown of captionsOf(marks)) {
    const png = `${work}/${shown.name}.png`;
    await drawCaption(shown, marks, png);
    inputs.push("-i", png);
    // Half a frame early, so that rounding never moves a caption to the next frame.
    const [a, b] = [shown.from, shown.to].map((t) => (t - 0.5 / FPS).toFixed(4));
    filters.push(`[v][${input}]overlay=0:${BAND.y}:format=gbrp:enable='gte(t,${a})*lt(t,${b})'[v]`);
    input++;
  }
  filters.push(`[v]${TO_YUV}[out]`);
  const file = `${work}/${marks.section}.mp4`;
  ffmpeg(...inputs, "-filter_complex_threads", 4, "-filter_complex", filters.join(";"), "-map", "[out]", "-frames:v", count, ...X264, file);
  parts.push({ name: marks.section, file, seconds: count / FPS });
  console.log(`${marks.section}: ${(count / FPS).toFixed(1)} s`);
}
ffmpeg("-loop", 1, "-framerate", FPS, "-i", `${work}/end.png`, "-vf", TO_YUV, "-frames:v", END_CARD.seconds * FPS, ...X264, `${work}/F.mp4`);
parts.push({ name: "F", file: `${work}/F.mp4`, seconds: END_CARD.seconds });
await browser.close();

// ---------- the film ----------

const total = parts.reduce((sum, p) => sum + p.seconds, 0);
writeFileSync(`${work}/parts.txt`, parts.map((p) => `file '${p.file}'\n`).join(""));
ffmpeg(
  ...["-f", "concat", "-safe", 0, "-i", `${work}/parts.txt`],
  ...["-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"],
  ...["-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "128k", "-t", total.toFixed(4), "-movflags", "+faststart", out],
);

const every = 5;
const tiles = Math.ceil(total / every);
const columns = 5;
ffmpeg(
  ...["-i", out, "-frames:v", 1, "-q:v", 3, "-update", 1, "-vf"],
  [
    `select='isnan(prev_selected_t)+gte(t-prev_selected_t,${every}-0.001)'`,
    "scale=640:-2",
    "drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf:text='%{pts\\:hms}':x=8:y=8:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=5",
    `tile=${columns}x${Math.ceil(tiles / columns)}:padding=6:color=0x888888`,
  ].join(","),
  `${film}/contact-sheet.jpg`,
);

// ---------- the notes ----------

interface Try { at: string; section: string; ok: boolean; step?: string; why?: string; modelCalls: Record<string, number> }
const logFile = `${film}/takes/log.jsonl`;
const tries = existsSync(logFile)
  ? readFileSync(logFile, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as Try)
  : [];
const calls: Record<string, number> = {};
for (const t of tries) for (const [k, n] of Object.entries(t.modelCalls)) calls[k] = (calls[k] ?? 0) + n;
const failed = tries.filter((t) => !t.ok);
const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
let begins = 0;
const rows = parts.map((p) => {
  const row = `| ${p.name} | ${clock(begins)} | ${p.seconds.toFixed(1)} s | ${takes.find((m) => m.section === p.name)?.recordedAt ?? "drawn"} |`;
  begins += p.seconds;
  return row;
});
const c = takes.find((m) => m.section === "C");
const changed = takes.flatMap((m) => (m.changed ? [`- ${m.changed}`] : []));
writeFileSync(
  `${film}/README.md`,
  `# The demo film

Written by \`scripts/film/build.mts\`; do not edit by hand. The plan and the words are in \`docs/FILM.md\`.

- Built: ${today}
- Recorded on: ${base}
- Duration: ${clock(total)} (${total.toFixed(1)} s), 1920x1080, ${FPS} frames a second, one silent audio track
${without.length ? `- **Not finished: section ${without.join(", ")} is left out** (no good take when this was built)\n` : ""}- Agora caption: ${c ? `“${AGORA_CAPTION[c.agoraCaption]}”` : "none, section C is left out"}

| Section | Starts at | Length | Recorded (UTC) |
|---|---|---|---|
${rows.join("\n")}
${changed.length ? `\nChanged for the recording\n\n${changed.join("\n")}\n` : ""}
## Every attempt

${tries.length} attempts, ${failed.length} failed. Model calls in all of them: ${Object.entries(calls).map(([k, n]) => `${n} ${k}`).join(", ") || "none"}.

${failed.map((t) => `- Failed, ${t.at}, section ${t.section}, step ${t.step}: ${t.why}`).join("\n") || "- None failed."}

## Commands

\`\`\`
nice -n 15 npx tsx scripts/film/record.mts --base ${base}      # everything
nice -n 15 npx tsx scripts/film/record.mts C --base ${base}    # one section (A and E always go together)
${command}
\`\`\`

Add \`--agora\` when recording over Agora. A new good take replaces the old one; a failed one is deleted and the old one stays.
`,
);
rmSync(work, { recursive: true, force: true });
console.log(`film: ${out} (${clock(total)})`);
console.log(probe(out, "format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,channels"));
