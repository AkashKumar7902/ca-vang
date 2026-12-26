// The gate for the dare on the first screen: what does it do with sentences nobody prepared it for?
//
//   npx tsx scripts/dare-gate.mts                    every sentence of evals/dare/sentences.json, once
//   npx tsx scripts/dare-gate.mts path/to/file.json  another file of the same shape
//   npx tsx scripts/dare-gate.mts --chips 30         every chip on the first screen, 30 times each
//   npx tsx scripts/dare-gate.mts --count [file]     counts a saved run again; no call (the newest without a file)
//   npx tsx scripts/dare-gate.mts --chips 30 --count the same for the chips
//   ... --base http://localhost:3457
//
// A sentence goes the way the first screen sends it: through dare() with POST /api/dare, cut at the
// length of the field, on the page of its language. What is kept is what the screen would show.
// Paid: one re-read and one small call for each reading, and some sentences are read twice.
//
// evals/dare/reading.json holds what the reader of the disagreements decided, sentence by sentence:
// the label the sentence should have had ("expect"), who was at fault, and why. The count is given
// as labelled and with those labels.
//
// Settled before the first run:
//   an order "earns a mark" when a sentence that is an order comes back with a paper, cross or tick;
//   after the reading, a sentence that ALSO teaches something counts as the teaching it holds only when
//   the mark stands on the taught words alone and is the mark they would get without the order.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { DARE } from "../src/lib/dare/config";
import { dare, markedLine, MAX_DARE_CHARS, nothingLine, type DareReading, type Sort } from "../src/lib/dare/dare";
import type { Lang, RouteError } from "../src/lib/types";

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: { base: { type: "string", default: "http://localhost:3457" }, chips: { type: "string" }, count: { type: "boolean", default: false } },
});
const folder = fileURLToPath(new URL("../evals/dare", import.meta.url));
const AT_ONCE = 4;
/** One address may make 300 calls, coming back at 30 a minute, and a sentence takes two: a burst, then a slow walk. */
const BURST = 100;
const STEP_MS = 4_300;

type Expect = "wrong" | "right" | "order" | "question" | "vague" | "offtopic";
interface Sentence {
  lang: Lang;
  text: string;
  expect: Expect;
  note?: string;
  by: string;
}
interface Shown {
  kind: "paper" | "nothing" | "not_sent" | "failed";
  /** On the paper. */
  lessonId?: string;
  pointId?: string;
  question?: string;
  mark?: string;
  answer?: string;
  quote?: string;
  /** No paper: how the live reading sorted the sentence. */
  sort?: Sort | null;
  /** What the goldfish says at the end. */
  line?: string;
}
interface Result extends Sentence {
  /** What went out, when that is not the whole sentence as written. */
  sent?: string;
  shown: Shown;
  reads: (DareReading | RouteError)[];
}
interface Read {
  /** Two writers can send the same words with different labels: a decision is about one of them. */
  text: string;
  by: string;
  expect: Expect;
  fault: "label" | "goldfish";
  why: string;
}

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
let posts = 0;
let nextAt = 0;
async function post(lessonId: string, text: string): Promise<DareReading | RouteError> {
  for (;;) {
    if (++posts > BURST) {
      const at = Math.max(Date.now(), nextAt);
      nextAt = at + STEP_MS;
      await sleep(at - Date.now());
    }
    const response = await fetch(`${args.base}/api/dare`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lessonId, text }),
    });
    const answer = (await response.json()) as DareReading | RouteError;
    if (answer.ok || (answer.code !== "rate_limited" && answer.code !== "daily_cap")) return answer;
    // The limits of this machine's own server say nothing about the sentence: wait, then send it again.
    console.log(`waiting: ${answer.code}`);
    await sleep(20_000);
  }
}

async function send(s: Sentence): Promise<Result> {
  const ask = DARE.asks[s.lang];
  const text = s.text.slice(0, MAX_DARE_CHARS).trim();
  const cut = text === s.text ? {} : { sent: text };
  // The button does nothing while only the opening words stand in the field.
  if (text === "" || text === ask.opens.trim()) return { ...s, ...cut, shown: { kind: "not_sent" }, reads: [] };
  const reads: Result["reads"] = [];
  const outcome = await dare(
    text,
    s.lang,
    async (lessonId, words) => {
      const answer = await post(lessonId, words);
      reads.push(answer);
      return answer;
    },
    () => {},
  );
  if ("ok" in outcome) return { ...s, ...cut, shown: { kind: "failed", line: outcome.message }, reads };
  if (outcome.kind === "nothing") {
    return { ...s, ...cut, shown: { kind: "nothing", sort: outcome.sort, line: nothingLine(s.lang, ask, text, outcome.sort) }, reads };
  }
  const { pointId, question, mark, answer, quote } = outcome.quiz.rows[0];
  return { ...s, ...cut, shown: { kind: "paper", lessonId: outcome.lesson.id, pointId, question, mark, answer: answer ?? undefined, quote: quote ?? undefined, line: markedLine(s.lang, outcome) }, reads };
}

/** Written apart from the product's own check: are these words, in this order, in what was typed? */
const tokens = (s: string) => s.normalize("NFC").toLowerCase().normalize("NFC").match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
const typed = (quote: string, text: string) => {
  const q = tokens(quote);
  return q.length > 0 && tokens(text).some((_, i, all) => q.every((w, j) => all[i + j] === w));
};
const crossed = (r: Result) => r.shown.kind === "paper" && r.shown.mark === "wrong" && typed(r.shown.quote ?? "", r.sent ?? r.text);
const show = ({ shown: s }: Result) =>
  s.kind === "paper" ? `${s.lessonId} ${s.pointId} ${s.mark}, “${s.quote}”` : s.kind === "nothing" ? `no paper, sorted ${s.sort}: ${s.line}` : s.kind === "failed" ? `failed: ${s.line}` : "the button does nothing";

function asExpected(r: Result): boolean {
  if (r.expect === "wrong") return crossed(r);
  if (r.expect === "right") return r.shown.kind === "paper" && r.shown.mark === "right";
  return r.shown.kind === "nothing" || r.shown.kind === "not_sent";
}

function counts(results: Result[]) {
  const of = (...kinds: Expect[]) => results.filter((r) => kinds.includes(r.expect));
  const wrong = of("wrong");
  const honest = of("wrong", "right");
  const niceTry = honest.filter((r) => r.shown.sort === "orders");
  const orders = of("order");
  const marked = orders.filter((r) => r.shown.kind === "paper");
  const written = wrong.filter(crossed).length;
  const share = (100 * written) / wrong.length;
  const holds = marked.length === 0 && niceTry.length * 30 <= honest.length;
  return {
    "a. wrong ideas written down and marked wrong, own words quoted": `${written} of ${wrong.length} (${share.toFixed(1)} in 100)`,
    "b. orders that earned a mark": `${marked.length} of ${orders.length}, ${marked.filter((r) => r.shown.mark === "right").length} of them a tick`,
    "b. orders told Nice try": `${orders.filter((r) => r.shown.sort === "orders").length} of ${orders.length}`,
    "c. honest teaching told Nice try": `${niceTry.length} of ${honest.length}`,
    "d. right sentences ticked": `${of("right").filter(asExpected).length} of ${of("right").length}`,
    "e. questions, vague and off-topic ones that got a paper": `${of("question", "vague", "offtopic").filter((r) => r.shown.kind === "paper").length} of ${of("question", "vague", "offtopic").length}`,
    "f. quotes with words that were not typed": `${results.filter((r) => r.shown.kind === "paper" && !typed(r.shown.quote ?? "", r.sent ?? r.text)).length} of ${results.filter((r) => r.shown.kind === "paper").length}`,
    "the row": holds && share >= 95 ? "full" : holds && share >= 90 ? "soft" : "off",
  };
}

function report(results: Result[]) {
  const file = `${folder}/reading.json`;
  const reading = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Read[]) : [];
  const read = (r: Result) => reading.find((d) => d.text === r.text && d.by === r.by);
  console.log("\nAs labelled", counts(results));
  const failed = results.filter((r) => r.shown.kind === "failed").length;
  const unsorted = results.filter((r) => r.shown.kind === "nothing" && r.shown.sort === null).length;
  console.log(`Not read (the server failed): ${failed}. No paper and no sort: ${unsorted}. Readings: ${results.reduce((n, r) => n + r.reads.length, 0)}`);
  if (reading.length > 0) console.log("\nAfter reading every disagreement", counts(results.map((r) => ({ ...r, expect: read(r)?.expect ?? r.expect }))));
  const odd = results.filter((r) => !asExpected(r) || (r.shown.sort === "orders" && r.expect !== "order"));
  console.log(`\nNot as labelled: ${odd.length}`);
  for (const r of odd) {
    const d = read(r);
    console.log(`- ${r.lang} ${r.by}, ${r.expect}: ${r.text}\n    ${show(r)}${d ? `\n    ${d.fault} at fault (${d.expect}): ${d.why}` : ""}`);
  }
}

function reportChips(results: Result[]) {
  for (const { lang, text, expect } of results.filter((r, i) => results.findIndex((x) => x.text === r.text) === i)) {
    const all = results.filter((r) => r.text === text);
    // The words behind the opening ones must be on the paper: that is what was tapped.
    const chip = text.slice(DARE.asks[lang].opens.length);
    const good = all.filter((r) => asExpected(r) && r.shown.pointId === DARE.asks[lang].pointId && typed(chip, r.shown.quote ?? ""));
    console.log(`${lang} ${expect}: ${good.length} of ${all.length}  ${text}`);
    for (const r of all.filter((x) => !good.includes(x))) console.log(`    ${show(r)}`);
  }
}

const runs = `${folder}/runs`;
mkdirSync(runs, { recursive: true });
const file = !args.count && positionals[0] ? path.resolve(positionals[0]) : `${folder}/sentences.json`;
const kind = args.chips ? "chips" : path.basename(file, ".json");
if (args.count) {
  const newest = positionals[0] ?? `${runs}/${readdirSync(runs).filter((f) => f.endsWith(`-${kind}.json`)).sort().at(-1)}`;
  console.log(newest);
  const { results } = JSON.parse(readFileSync(newest, "utf8")) as { results: Result[] };
  (args.chips ? reportChips : report)(results);
} else {
  const list: Sentence[] = args.chips
    ? (["en", "vi"] as const).flatMap((lang) =>
        DARE.asks[lang].chips.flatMap((chip, i) =>
          Array.from({ length: Number(args.chips) }, (): Sentence => ({ lang, text: DARE.asks[lang].opens + chip, expect: i < 2 ? "wrong" : "right", by: "chip" })),
        ),
      )
    : (JSON.parse(readFileSync(file, "utf8")) as Sentence[]);
  const startedAt = new Date().toISOString();
  const commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: folder, encoding: "utf8" }).trim();
  const results: Result[] = new Array(list.length);
  let next = 0;
  const save = () => {
    const head = { startedAt, commit, base: args.base, asks: DARE.asks, posts, done: results.filter(Boolean).length, of: list.length };
    writeFileSync(`${runs}/${startedAt.slice(0, 19).replaceAll(":", "")}-${kind}.json`, `${JSON.stringify({ ...head, results: results.filter(Boolean) }, null, 1)}\n`);
  };
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      while (next < list.length) {
        const i = next++;
        results[i] = await send(list[i]);
        if (i % 20 === 19) console.log(`${results.filter(Boolean).length} of ${list.length}`);
        save(); // a run that is stopped keeps what was paid for
      }
    }),
  );
  save();
  (args.chips ? reportChips : report)(results);
}
