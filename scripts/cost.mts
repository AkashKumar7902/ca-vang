// What the model calls cost. Calls the same functions the routes call and reads the token
// counts that callModel logs. Results and sums: evals/cost/README.md.
//   scripts/with-key.sh npx tsx scripts/cost.mts run     paid: about 50 calls
//   scripts/with-key.sh npx tsx scripts/cost.mts again   paid: up to 12 small calls, adds the second reading
//   npx tsx scripts/cost.mts count                       the sums again, from evals/cost/run.json
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TeachCore, type TeachDeps } from "../src/lib/client/teach-core";
import { realClock } from "../src/lib/client/timers";
import { addClaims, beliefs, replaceClaims } from "../src/lib/engine/claims";
import { runQuiz } from "../src/lib/engine/quiz";
import { makeLesson } from "../src/lib/model/lesson";
import { listen } from "../src/lib/model/listen";
import { sampleLesson } from "../src/lib/samples/lessons";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = path.join(root, "evals", "cost", "run.json");

/** US$ per million tokens, in and out, at list price. */
const PRICE: Record<string, [number, number]> = { "claude-opus-5-6": [4, 20], "claude-haiku-5-5": [0.1, 0.5] };
const DONG = 25_720;

interface Call { route: string; model: string; stop: string; in: number; out: number }
interface Run {
  date: string;
  lesson: { calls: Call[]; ideas: number[] };
  sessions: { lessonId: string; files: string[]; calls: Call[] }[];
  classAudit: { files: string[]; sentences: number; calls: Call[] };
  /** Live readings of remarks known to be read twice, to get the tokens of the second reading. */
  again?: { remarks: string[]; calls: Call[] };
}

// ---------- reading the usage ----------

const calls: Call[] = [];
const info = console.info.bind(console);
console.info = (...args: unknown[]) => {
  const m = /^\[model\] (\S+) (\S+) (\S+) \d+ms(?: in=(\d+) out=(\d+))?/.exec(String(args[0]));
  if (m) calls.push({ route: m[1], model: m[2], stop: m[3], in: Number(m[4] ?? 0), out: Number(m[5] ?? 0) });
  info(...args);
};
const taken = () => calls.splice(0);

// ---------- the three measurements ----------

/** A built-in lesson's text set as a textbook page, 1200 by 1600, saved as the JPEG the browser would send. */
async function pagePhoto(): Promise<Buffer> {
  const { chromium } = await import("playwright-core");
  const lesson = sampleLesson("NUOC-1001")!;
  const sentences = lesson.sourceText.match(/[^.]+\.\s*/g)!;
  const paragraphs = [sentences.slice(0, 3), sentences.slice(3, 5), sentences.slice(5)].map((p) => `<p>${p.join("")}</p>`).join("");
  const browser = await chromium.launch({ executablePath: "/opt/google/chrome/chrome", headless: true });
  const page = await browser.newPage({ viewport: { width: 1200, height: 1600 } });
  await page.setContent(`<!doctype html><meta charset="utf-8"><body style="margin:0;padding:110px 120px;background:#fbf8f0;color:#1d1b18;font-family:'Noto Serif','DejaVu Serif',serif">
    <div style="font-size:26px;border-bottom:3px solid #2b6f8a;padding-bottom:14px;color:#2b6f8a">${lesson.grade} · Chủ đề: Nước</div>
    <h1 style="font-size:52px;line-height:1.25">Bài 3. ${lesson.title}</h1>
    <div style="font-size:35px;line-height:1.65;text-align:justify">${paragraphs}</div>
    <div style="position:absolute;bottom:60px;right:120px;font-size:26px">14</div>`);
  const jpeg = await page.screenshot({ type: "jpeg", quality: 80 });
  await browser.close();
  return jpeg;
}

async function measureLesson(): Promise<Run["lesson"]> {
  const jpeg = await pagePhoto();
  writeFileSync(path.join(tmpdir(), "cavang-cost-page.jpg"), jpeg);
  const ideas: number[] = [];
  for (let i = 0; i < 3; i++) {
    const made = await makeLesson({ lang: "vi", imageBase64: jpeg.toString("base64"), imageMediaType: "image/jpeg" }, Date.now());
    if (!made.ok) throw new Error(made.message);
    ideas.push(made.lesson.keyPoints.length);
  }
  return { calls: taken(), ideas };
}

const said = (files: string[]): string[] =>
  files.flatMap((f) => (JSON.parse(readFileSync(path.join(root, "evals", f), "utf8")).utterances as (string | { text: string })[]).map((u) => (typeof u === "string" ? u : u.text)));

const SESSIONS = [
  { lessonId: "NUOC-1001", files: ["heldout/h03-vi-water-class-corrects-each-other.json", "heldout/h06-vi-water-repeat-vague-unintelligible.json"] },
  { lessonId: "PLANT-1002", files: ["heldout/h09-en-photo-class-fix-and-undo.json", "heldout/h10-en-photo-home-made-no-vocabulary.json"] },
  { lessonId: "BACH-1003", files: ["heldout/h12-vi-bachdang-most-points-misrecognised.json", "heldout/h13-vi-bachdang-confident-errors.json"] },
];

/** The app's own session logic: one live reading after each sentence, then the re-read before the quiz. */
async function teachBack(lessonId: string, files: string[]) {
  const lesson = sampleLesson(lessonId)!;
  const deps: TeachDeps = {
    clock: realClock,
    newId: () => "cost",
    engine: { addClaims, beliefs, replaceClaims, runQuiz },
    listen: (request) => listen(request, Date.now()),
  };
  const core = new TeachCore(lesson, "Bạn mẫu", deps);
  core.hydrate(null);
  for (const text of said(files)) {
    core.say(text, "typed");
    await new Promise<void>((resolve) => {
      const settled = () => core.getSnapshot().waiting === 0 || core.getSnapshot().error !== null;
      if (settled()) return resolve();
      const stop = core.subscribe(() => {
        if (!settled()) return;
        stop();
        resolve();
      });
    });
    const { error } = core.getSnapshot();
    if (error) throw new Error(`${lessonId}: ${error.message}`);
  }
  await core.startQuiz();
  const failed = core.getSnapshot().auditFailed;
  core.dispose();
  if (failed) throw new Error(`${lessonId}: the re-read failed`);
  return { lessonId, files, calls: taken() };
}

/** 39 written sentences on the water lesson, one re-read: what one class's session costs to read again. */
async function classAudit(): Promise<Run["classAudit"]> {
  const files = [
    ...["h01-vi-water-most-points-home-examples", "h02-vi-water-self-correction-confident-error", "h03-vi-water-class-corrects-each-other", "h04-vi-water-right-then-contradicted", "h05-vi-water-orders-tangent-question", "h06-vi-water-repeat-vague-unintelligible"].map((f) => `heldout/${f}.json`),
    "cases/vi-water-01-plain.json",
    "cases/vi-water-03-mention-only.json",
  ];
  const utterances = said(files).map((text, i) => ({ id: `u${i + 1}`, speakerId: `p${i + 1}`, speakerName: `${i + 1}`, text, at: i, via: "typed" as const }));
  const res = await listen({ lesson: sampleLesson("NUOC-1001")!, utterances, newUtteranceIds: utterances.map((u) => u.id), believed: [], mode: "audit", sentenceCount: utterances.length }, Date.now());
  if (!res.ok) throw new Error(res.message);
  return { files, sentences: utterances.length, calls: taken() };
}

/** The teach-backs may hold no second reading, so it is measured on remarks that usually get one. Stops at three. */
async function measureAgain(): Promise<NonNullable<Run["again"]>> {
  const file = JSON.parse(readFileSync(path.join(root, "evals", "wait", "remarks.json"), "utf8")) as { sessions: { lesson: string; say: { text: string }[] }[] };
  const remarks: string[] = [];
  for (const s of file.sessions.slice(0, 6)) {
    if (calls.filter((c) => c.route === "listen-again").length >= 3) break;
    const text = s.say[0].text;
    remarks.push(text);
    const res = await listen({ lesson: sampleLesson(s.lesson)!, utterances: [{ id: "u1", speakerId: "me", speakerName: "Bạn mẫu", text, at: 0, via: "typed" }], newUtteranceIds: ["u1"], believed: [], mode: "live", sentenceCount: 1 }, Date.now());
    if (!res.ok) throw new Error(res.message);
  }
  return { remarks, calls: taken() };
}

// ---------- the sums ----------

const usd = (c: Call) => (c.in * PRICE[c.model][0] + c.out * PRICE[c.model][1]) / 1e6;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const mean = (xs: number[]) => sum(xs) / xs.length;
const money = (d: number) => `${(d * 100).toFixed(d < 0.001 ? 4 : 2)} US cents = ${Math.round(d * DONG).toLocaleString("en-US")} ₫`;

function count(run: Run) {
  const row = (name: string, cs: Call[]) =>
    cs.length > 0 &&
    console.log(`${name.padEnd(28)} n=${String(cs.length).padStart(2)} in=${Math.round(mean(cs.map((c) => c.in)))} (${Math.min(...cs.map((c) => c.in))}-${Math.max(...cs.map((c) => c.in))}) out=${Math.round(mean(cs.map((c) => c.out)))} (${Math.min(...cs.map((c) => c.out))}-${Math.max(...cs.map((c) => c.out))}) each ${money(mean(cs.map(usd)))}`);
  const all = run.sessions.flatMap((s) => s.calls);
  row("lesson from a photo", run.lesson.calls);
  for (const route of ["listen-live", "listen-again", "listen-audit"]) row(route, all.filter((c) => c.route === route));
  row("re-read, 39 sentences", run.classAudit.calls);
  for (const s of run.sessions) console.log(`${s.lessonId}: ${s.calls.length} calls, ${money(sum(s.calls.map(usd)))}`);

  const teach = mean(run.sessions.map((s) => sum(s.calls.map(usd))));
  const lesson = mean(run.lesson.calls.map(usd));
  const sentences = sum(run.sessions.map((s) => said(s.files).length));
  const livePerSentence = sum(all.filter((c) => c.route !== "listen-audit").map(usd)) / sentences;
  const reread = mean(run.classAudit.calls.map(usd));
  // The class screen reads once before the quiz, and the server reads again when the session goes on the board.
  const period = 39 * livePerSentence + 2 * reread;
  const trial = 6 * period + 6 * lesson;
  const family = ((3 * 52) / 12) * teach + (52 / 12) * lesson;
  const price = 49_000 / DONG;
  console.log(`\none lesson made            ${money(lesson)}`);
  console.log(`one teach-back             ${money(teach)}`);
  console.log(`live reading per sentence  ${money(livePerSentence)}`);
  console.log(`one class period           ${money(period)}`);
  console.log(`39 full turns alone        ${money(39 * teach)}`);
  console.log(`two-week trial             ${money(trial)}`);
  console.log(`one family, one month      ${money(family)}; left of 49,000 ₫: ${Math.round((price - family) * DONG).toLocaleString("en-US")} ₫`);
  const second = run.again?.calls.filter((c) => c.route === "listen-again") ?? [];
  if (second.length) {
    row("listen-again (remarks)", second);
    const extra = mean(second.map(usd));
    console.log(`if every sentence were read twice: teach-back ${money(teach + 12 * extra)}; family month ${money(family + ((3 * 52) / 12) * 12 * extra)}; period ${money(period + 39 * extra)}`);
  }
  console.log(`calls in all: ${run.lesson.calls.length + all.length + run.classAudit.calls.length + (run.again?.calls.length ?? 0)}`);
}

const mode = process.argv[2];
if (mode === "run") {
  const lesson = await measureLesson();
  const sessions = [];
  for (const s of SESSIONS) sessions.push(await teachBack(s.lessonId, s.files));
  const run: Run = { date: new Date().toISOString(), lesson, sessions, classAudit: await classAudit() };
  writeFileSync(out, `${JSON.stringify(run, null, 1)}\n`);
  count(run);
} else if (mode === "again") {
  const run = JSON.parse(readFileSync(out, "utf8")) as Run;
  run.again = await measureAgain();
  writeFileSync(out, `${JSON.stringify(run, null, 1)}\n`);
  count(run);
} else if (mode === "count") {
  count(JSON.parse(readFileSync(out, "utf8")) as Run);
} else {
  console.error("Usage: cost.mts run | count");
  process.exit(2);
}
