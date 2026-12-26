// How long does a child wait for the goldfish's answer, and what is on the screen meanwhile?
//   npx tsx scripts/wait.mts [evals/wait/sentences.json] [--base http://localhost:3457]
// Types each sentence into the running app in a headless Chrome, one after the answer to the last. Each list
// in the file is one session, taught from an empty notebook. One paid model call a sentence, two when it is read twice.
// The result is written to evals/wait/runs/.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { chromium } from "playwright-core";
import type { ListenResponse, RouteError } from "../src/lib/types";

const folder = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "evals", "wait");
const { values: args, positionals } = parseArgs({ allowPositionals: true, options: { base: { type: "string", default: "http://localhost:3457" } } });
const file = path.resolve(positionals[0] ?? path.join(folder, "sentences.json"));
const { sessions } = JSON.parse(await readFile(file, "utf8")) as { sessions: { lesson: string; say: { kind: string; text: string }[] }[] };

interface Seen {
  /** Milliseconds since the sentence was sent. */
  at: number;
  says: string;
  face: string;
}
const results: { lesson: string; kind: string; text: string; waitMs: number; readTwice: boolean; claims: string[]; seen: Seen[] }[] = [];

// Kept as text: tsx would add helpers that the page does not have.
const WATCH = `(() => {
  const from = performance.now(), seen = (window.__seen = []), run = (window.__run = {});
  const look = () => {
    if (window.__run !== run) return;
    const says = (document.querySelector(".cv-thought") ?? document.querySelector(".cv-bubble"))?.textContent ?? "";
    const face = /cv-fish--(\\w+)/.exec(document.querySelector(".cv-fish")?.getAttribute("class") ?? "")?.[1] ?? "";
    const last = seen.at(-1);
    if (last?.says !== says || last?.face !== face) seen.push({ at: Math.round(performance.now() - from), says, face });
    requestAnimationFrame(look);
  };
  look();
})()`;

const browser = await chromium.launch({ executablePath: "/opt/google/chrome/chrome", headless: true });
try {
  for (const { lesson, say } of sessions) {
    const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
    await page.goto(`${args.base}/teach/${lesson}?try=1`);
    await page.waitForSelector("#cv-typed");
    await page.waitForTimeout(1_500); // the page must be answering the keyboard
    for (const { kind, text } of say) {
      await page.fill("#cv-typed", text);
      const response = page.waitForResponse((r) => r.url().endsWith("/api/listen"), { timeout: 60_000 });
      await page.evaluate(WATCH);
      await page.press("#cv-typed", "Enter");
      const answer = (await (await response).json()) as ListenResponse | RouteError;
      if (!answer.ok) throw new Error(`"${text}": ${answer.code}: ${answer.message}`);
      const line = answer.reply?.text ?? "";
      await page.waitForFunction((l) => (globalThis as unknown as { __seen: Seen[] }).__seen.at(-1)?.says === l, line);
      const seen = (await page.evaluate("window.__seen")) as Seen[];
      const waitMs = seen.slice(1).find((s) => s.says === line)?.at ?? seen[seen.length - 1].at;
      const claims = answer.claims.map((c) => `${c.pointId} ${c.verdict}: ${c.fishBelieves}`);
      results.push({ lesson, kind, text, waitMs, readTwice: answer.counts?.again !== undefined, claims, seen });
      console.log(`${String(waitMs).padStart(6)} ms ${answer.counts?.again ? "twice" : "     "} ${text}\n          ${claims.join(" | ") || "nothing written down"}`);
      await page.waitForTimeout(1_500);
    }
    await page.context().close();
  }
} finally {
  await browser.close();
}

const waits = results.map((r) => r.waitMs).sort((a, b) => a - b);
const upTo = (share: number) => waits[Math.ceil(share * waits.length) - 1];
const summary = { sentences: waits.length, middle: upTo(0.5), nineInTen: upTo(0.9), slowest: upTo(1), readTwice: results.filter((r) => r.readTwice).length };
console.log(`\n${summary.sentences} sentences: ${summary.middle} ms in the middle, nine in ten within ${summary.nineInTen} ms, ${summary.slowest} ms at the slowest; read twice: ${summary.readTwice}`);
const at = new Date().toISOString();
const out = path.join(folder, "runs", `${at.slice(0, 19).replace(/:/g, "")}-${path.basename(file, ".json")}.json`);
await mkdir(path.dirname(out), { recursive: true });
await writeFile(out, `${JSON.stringify({ at, file: path.basename(file), summary, results }, null, 1)}\n`);
console.log(`Written: ${out}`);
