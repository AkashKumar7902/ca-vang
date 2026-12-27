// Counts every word a visitor can read, in every state of the driving screen, at 390 x 844 in both
// languages, against the budgets of the design (world-design.md 1.2). Exits with 1 when one is over.
//   npx tsx scripts/words.mts [--base http://localhost:3460] [--lang vi] [--out dir]
// Costs nothing: only ready answers, never a reading. --out keeps a picture of each state.
//
// A word is a run of letters or digits between spaces. What the page shows and what the picture says
// it shows (data-words) both count. The learner's own note does not, except on the first screen,
// where every word is one the visitor has not seen. Shop signs do not (decision 6 there).
import { chromium, type Page } from "playwright-core";
import { mkdirSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (name: string, fallback: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const base = flag("--base", "http://localhost:3457");
const out = flag("--out", "");
const langs = flag("--lang", "vi,en").split(",") as ("vi" | "en")[];
if (out) mkdirSync(out, { recursive: true });

const BUDGET: Record<string, { words: number; why: string }> = {
  first: { words: 25, why: "the headline stays up beside the note or its ticket (28 December): 8 + 15, and a noise word" },
  waiting: { words: 27, why: "the question and three ready answers, which come together" },
  "waiting, later rungs": { words: 31, why: "and at most 4 more: where it is, the exam" },
  speaking: { words: 3, why: "nothing but the note; 'one moment' after six seconds" },
  ride: { words: 2, why: "nothing but the note; one noise word" },
  // The design's own count is 10 to 14: the quote, the stamp, the amount, the button. The viewers of
  // 27 December could not say what had happened, whose words these were or that there was a reason:
  // + 4 + 2 + 2. And for its first second the street's last noise word, 2, may still hang in the air.
  ticket: { words: 24, why: "14, and what happened, 'You said', 'Why?', a last noise word" },
  pass: { words: 3, why: "the stamp; before the exam, its button" },
  onward: { words: 5, why: "the name of the next place" },
  boarding: { words: 6, why: "the tape over the microphone and the way out" },
  exam: { words: 6, why: "the note, the tape and the way out" },
};

interface Seen { words: number; text: string }

/** Runs in the page: ten times a second, the most words each state has shown for half a second. */
function watch() {
  const most: Record<string, Seen> = {};
  Object.assign(window, { __words: most });
  let was = "";
  let since = 0;
  setInterval(() => {
    const root = document.querySelector<HTMLElement>(".dr");
    if (!root?.dataset.state) return;
    let state = root.dataset.state;
    const first = state === "first";
    const parts: string[] = [];
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const at = walk.currentNode.parentElement!;
      const text = walk.currentNode.nodeValue!.trim();
      if (!text || at.closest("script, style, .cv-sr, [data-leaving]") || !at.checkVisibility({ visibilityProperty: true })) continue;
      if (!first && at.closest("[data-note], .dr-top")) continue;
      parts.push(text);
    }
    for (const field of document.querySelectorAll<HTMLInputElement>(".dr input")) if (field.placeholder && !field.value) parts.push(field.placeholder);
    for (const node of document.querySelectorAll<HTMLElement>("[data-words]")) {
      // Outside the first screen the note on the clip is the learner's own; a noise word or a stamp is not.
      const words = node.dataset.words ?? "";
      if (first) parts.push(words);
      else parts.push(...(words.match(state === "pass" ? /(ĐẠT|PASS)$/gu : /\p{Lu}[\p{Lu}\s]*!/gu) ?? []));
    }
    // One paper leaves while the next comes: what counts is what stands long enough to be read.
    const all = `${state} ${parts.join(" | ")}`;
    if (all !== was) [was, since] = [all, performance.now()];
    if (performance.now() - since < 500) return;
    const count = parts.join(" ").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    if (state === "waiting" && document.querySelector(".dr-route")) state = "waiting, later rungs";
    if (!most[state] || count > most[state].words) most[state] = { words: count, text: parts.join(" | ") };
  }, 100);
}

/** Runs in the page: a microphone that hears half a rule and never the end of it. */
function fakeEar() {
  class Ear {
    onresult: ((e: unknown) => void) | null = null;
    onend: (() => void) | null = null;
    start() {
      setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: "đèn vàng thì dừng trước" }], { isFinal: false })] }), 200);
    }
    stop() {
      setTimeout(() => this.onend?.(), 30);
    }
    abort() {}
  }
  Object.assign(window, { SpeechRecognition: Ear, webkitSpeechRecognition: Ear });
}

const SCENES = 6;
async function visit(page: Page, shot: (name: string) => Promise<unknown>) {
  const chip = (n: number) => page.click(`.dr-chip >> nth=${n}`, { timeout: 30_000 });
  const state = (name: string) => page.waitForSelector(`.dr[data-state="${name}"]`, { timeout: 60_000 });

  // The first visit, as a stranger who only taps.
  await page.goto(`${base}/?fresh=1`);
  await page.waitForTimeout(1200);
  await shot("1-headline");
  await page.waitForFunction(() => document.querySelector(".jn[data-words]:not([data-words=''])"), undefined, { timeout: 30_000 }); // the note is on its clip
  await page.waitForTimeout(1800);
  await shot("2-example-ride");
  await page.waitForSelector(".dr-slip", { timeout: 60_000 });
  await page.waitForTimeout(800);
  await shot("3-example-ticket");
  await page.click(".dr-slip .cv-btn--go");
  await page.waitForSelector(".dr-bubble");
  await page.waitForTimeout(900);
  await shot("4-question");
  await page.waitForSelector(".dr-chip");
  await page.waitForTimeout(700);
  await shot("5-answers");
  await page.click(".dr-mic");
  await page.waitForTimeout(1500);
  await shot("5-speaking");
  await page.click(".dr-mic"); // off: nothing was finished, so it asks again
  await page.waitForSelector('.dr[data-state="waiting"]');
  await chip(0);
  await page.waitForTimeout(2300);
  await shot("6-ride");
  await state("ticket");
  await page.waitForTimeout(800);
  await shot("7-ticket");
  await page.click(".dr-slip .cv-btn--go");
  await page.waitForTimeout(450);
  await shot("8-running-back");
  await chip(2);
  await state("pass");
  await page.waitForTimeout(600);
  await shot("9-pass");
  await page.waitForSelector(".dr-route", { timeout: 20_000 });
  await page.waitForTimeout(1200);
  await shot("10-onward");
  await page.waitForSelector(".dr-chip");
  await page.waitForTimeout(1800);
  await shot("11-next-answers");

  // Every junction: its wrong answer's ticket, then the right answer, up to the exam.
  await page.goto(`${base}/?rung=3`);
  for (let i = 0; i < SCENES; i += 1) {
    await page.waitForSelector(".dr-chip", { timeout: 60_000 });
    await page.waitForTimeout(900);
    await shot(`junction-${i + 1}`);
    await chip(0);
    await state("ticket");
    await page.waitForTimeout(500);
    await page.click(".dr-slip .cv-btn--go");
    await chip(2);
    await state("pass");
    if (i < SCENES - 1) await page.waitForFunction(() => document.querySelector<HTMLElement>(".dr")?.dataset.state === "waiting", undefined, { timeout: 30_000 });
  }
  await page.waitForTimeout(700);
  await shot("exam-offered");
  await page.click(".dr-takeover");
  await state("exam");
  await page.waitForTimeout(2500);
  await shot("exam");
  await page.waitForTimeout(6000);
  await page.click(".dr-skip");
  await state("sheet");
  await page.waitForTimeout(900);
  await shot("sheet");
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? "/opt/google/chrome/chrome",
  headless: true,
  args: ["--ignore-gpu-blocklist", "--enable-gpu", "--use-angle=gl-egl"],
});
let over = 0;
for (const lang of langs) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: lang === "vi" ? "vi-VN" : "en-US" });
  await context.addInitScript({ content: "globalThis.__name = (f) => f" }); // tsx names functions through this
  await context.addInitScript(watch);
  await context.addInitScript(fakeEar);
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`${e.message} ${(e.stack ?? "").split("\n").slice(1, 4).join(" ").replace(/\(?http\S*\/(\S+?)\)?(?= |$)/g, "$1")}`));
  await page.route("**/api/drive", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await page.addInitScript(() => addEventListener("DOMContentLoaded", () => document.head.append(Object.assign(document.createElement("style"), { textContent: "nextjs-portal{display:none!important}" }))));
  const all: Record<string, Seen> = {};
  const keep = async () => {
    const seen = await page.evaluate(() => (window as unknown as { __words: Record<string, Seen> }).__words);
    for (const [state, one] of Object.entries(seen)) if (!all[state] || one.words > all[state].words) all[state] = one;
  };
  let stopped = "";
  try {
    await visit(page, async (name) => {
      await keep();
      if (out) await page.screenshot({ path: path.join(out, `${lang}-${name}.png`) });
    });
  } catch (error) {
    stopped = String(error).split("\n")[0];
    if (out) await page.screenshot({ path: path.join(out, `${lang}-stopped.png`) });
  }
  await keep();
  const lines = Object.entries(BUDGET).map(([state, { words, why }]) => {
    const one = all[state];
    const bad = !one || one.words > words;
    if (bad) over += 1;
    return `${bad ? (one ? "OVER" : "NOT SEEN") : "ok"}\t${lang}\t${state}\t${one?.words ?? "-"} of ${words}\t${bad && one ? one.text : why}`;
  });
  if (all.sheet) lines.push(`--\t${lang}\tsheet\t${all.sheet.words}\tno number in the design`);
  if (stopped) lines.push(`STOPPED\t${lang}\t${stopped}`);
  for (const error of errors) lines.push(`PAGE ERROR\t${lang}\t${error}`);
  if (stopped || errors.length > 0) over += 1;
  console.log(lines.join("\n"));
  await context.close();
}
await browser.close();
process.exit(over > 0 ? 1 : 0);
