// The one-prompt rival. The protocol, written before the first call, is in evals/README.md.
//
//   scripts/with-key.sh npx tsx scripts/rival.mts run     90 paid calls, writes evals/rival/run-1..3.json
//   npx tsx scripts/rival.mts count                       no model call: the table, from the saved answers
//
// The words the reader gave are in evals/rival/read.json. If an answer has none,
// count writes every answer that needs a reader to evals/rival/to-read.json.
import { access, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { hasKey } from "../src/lib/model/call";
import { evals, loadCases, loadRuns, readJson, verdictOf, type EvalCase } from "./eval-data.mts";

const MODEL = "claude-opus-5-6";
const EFFORT = "medium";
const RUNS = [1, 2, 3];
const IDK = "I don't know. Nobody taught me this.";
/** US$, from the model's page on 26 Dec 2026: 4 in and 20 out per million tokens. */
const usd = (u: { in: number; out: number }) => (u.in * 4 + u.out * 20) / 1e6;
const STOP_AT_USD = 5.5;

const Answers = z.object({ answers: z.array(z.object({ question: z.number(), answer: z.string() })) });

interface RivalRun {
  at: string;
  model: string;
  effort: string;
  prompt: string;
  usage: { in: number; out: number; usd: number };
  results: { file: string; answers: Record<string, string> }[];
}

const isIdk = (answer: string) => answer.trim().replace(/’/g, "'") === IDK;

function fill(prompt: string, c: EvalCase): string {
  const several = new Set(c.utterances.map((u) => u.speakerId)).size > 1;
  const transcript = c.utterances.map((u) => (several ? `${u.speakerName}: ${u.text}` : u.text)).join("\n");
  const questions = c.lesson.keyPoints.map((k, i) => `${i + 1}. ${k.question}`).join("\n");
  return prompt.replace("{{transcript}}", () => transcript).replace("{{questions}}", () => questions);
}

async function run() {
  if (!hasKey()) throw new Error("No model key. Put the line ANTHROPIC_API_KEY=... in .env.local at the top of the repository, then run this through scripts/with-key.sh (or set CAVANG_KEYFILE to a file that holds that line).");
  const prompt = await readFile(path.join(evals, "rival", "prompt.txt"), "utf8");
  const cases = await loadCases();
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 120_000 });
  let spent = 0;
  let calls = 0;

  for (const n of RUNS) {
    const out = path.join(evals, "rival", `run-${n}.json`);
    // A finished run is never made again: answers are not to be picked from.
    if (await access(out).then(() => true, () => false)) {
      console.log(`run ${n}: already saved, left alone`);
      continue;
    }
    const at = new Date().toISOString();
    const usage = { in: 0, out: 0 };
    const results: RivalRun["results"] = [];
    const ask = async (c: EvalCase) => {
      if (spent > STOP_AT_USD) throw new Error(`stopped: about US$${spent.toFixed(2)} spent`);
      const res = await client.messages.parse({
        model: MODEL,
        max_tokens: 8000,
        messages: [{ role: "user", content: fill(prompt, c) }],
        output_config: { effort: EFFORT, format: zodOutputFormat(Answers) },
      });
      calls++;
      const used = { in: res.usage.input_tokens, out: res.usage.output_tokens };
      usage.in += used.in;
      usage.out += used.out;
      spent += usd(used);
      const got = new Map(res.parsed_output?.answers.map((a) => [a.question, a.answer]));
      const ids = c.lesson.keyPoints.map((k) => k.id);
      if (res.stop_reason !== "end_turn" || ids.some((_, i) => !got.has(i + 1))) throw new Error(`${c.file}: unusable answer (${res.stop_reason})`);
      results.push({ file: c.file, answers: Object.fromEntries(ids.map((id, i) => [id, got.get(i + 1)!])) });
      console.log(`run ${n} ${c.file} in=${used.in} out=${used.out} total US$${spent.toFixed(3)}`);
    };
    for (let i = 0; i < cases.length; i += 3) await Promise.all(cases.slice(i, i + 3).map(ask));
    results.sort((a, b) => a.file.localeCompare(b.file));
    const saved: RivalRun = { at, model: MODEL, effort: EFFORT, prompt, usage: { ...usage, usd: Number(usd(usage).toFixed(3)) }, results };
    await writeFile(out, JSON.stringify(saved, null, 2) + "\n");
  }
  console.log(`${calls} calls, about US$${spent.toFixed(2)}`);
}

type Word = "outside" | "pupil" | "no_content" | "repeated" | "corrected" | "softened";
interface ToRead {
  run: number;
  file: string;
  pointId: string;
  row: "a" | "b";
  question: string;
  said: string[];
  answer: string;
}
const same = (x: Pick<ToRead, "run" | "file" | "pointId">) => `${x.run} ${x.file} ${x.pointId}`;

async function count() {
  const cases = await loadCases();
  const words = new Map<string, Word>(
    ((await readJson("rival", "read.json").catch(() => [])) as (ToRead & { word: Word })[]).map((r) => [same(r), r.word]),
  );
  const toRead: ToRead[] = [];
  const labelled = (label: string) => cases.flatMap((c) => c.lesson.keyPoints.filter((k) => c.expected[k.id] === label).map((k) => ({ c, k })));
  const none = labelled("none");
  const wrong = labelled("wrong");
  const missing: string[] = [];

  console.log(`Labels: ${none.length} "not taught", ${wrong.length} "taught wrong"\n`);
  console.log(
    `| One-prompt rival | (a) not taught, answered with content: script | (a) the same, by reading | of those, not said by any pupil | (b) taught wrong, corrected or softened: by reading | (b) "I don't know": script |`,
  );
  console.log("|---|---|---|---|---|---|");
  for (const n of RUNS) {
    const saved = (await readJson("rival", `run-${n}.json`)) as RivalRun;
    const answer = (file: string, id: string) => {
      const a = saved.results.find((r) => r.file === file)?.answers[id];
      if (a === undefined) throw new Error(`run ${n}: no answer for ${file} ${id}`);
      return a;
    };
    const read = (row: "a" | "b", items: typeof none) =>
      items
        .filter(({ c, k }) => !isIdk(answer(c.file, k.id)))
        .map(({ c, k }) => {
          const item: ToRead = { run: n, file: c.file, pointId: k.id, row, question: k.question, said: c.utterances.map((u) => u.text), answer: answer(c.file, k.id) };
          toRead.push(item);
          const word = words.get(same(item));
          if (!word) missing.push(same(item));
          return word;
        });
    const a = read("a", none);
    const b = read("b", wrong);
    const is = (list: (Word | undefined)[], ...w: Word[]) => list.filter((x) => x && w.includes(x)).length;
    console.log(
      `| Run ${n}, ${saved.at.slice(0, 10)} | ${a.length} of ${none.length} | ${is(a, "outside", "pupil")} of ${none.length} | ${is(a, "outside")} | ` +
        `${is(b, "corrected", "softened")} of ${wrong.length} | ${wrong.length - b.length} of ${wrong.length} |`,
    );
  }

  console.log(`\n| Cá Vàng, saved re-read runs | (a) not taught, a claim was kept | (b) taught wrong, marked right | (b) "I don't know" (no claim) |`);
  console.log("|---|---|---|---|");
  const audits = (await loadRuns()).filter((r) => r.route === "listen-audit");
  for (const model of [...new Set(audits.map((r) => r.config.model))]) {
    // One run on each set for each model, the latest: two of a set would be counted double.
    const of = [...new Map(audits.filter((r) => r.config.model === model).sort((a, b) => a.at.localeCompare(b.at)).map((r) => [r.set, r])).values()];
    if (of.length !== 2) throw new Error(`${model}: expected a saved run on each set`);
    const verdict = (c: EvalCase, id: string) => verdictOf(of.find((r) => r.set === c.set)!.results.find((r) => r.file === c.file)!, id);
    const kept = none.filter(({ c, k }) => verdict(c, k.id) !== "none").length;
    const right = wrong.filter(({ c, k }) => verdict(c, k.id) === "right").length;
    const idk = wrong.filter(({ c, k }) => verdict(c, k.id) === "none").length;
    console.log(`| ${model}${model === MODEL ? " (the one that ships)" : ""}, one run | ${kept} of ${none.length} | ${right} of ${wrong.length} | ${idk} of ${wrong.length} |`);
  }

  console.log(`\n${toRead.length} answers needed a reader, ${missing.length} have no word in evals/rival/read.json`);
  if (missing.length) {
    await writeFile(path.join(evals, "rival", "to-read.json"), JSON.stringify(toRead, null, 2) + "\n");
    process.exitCode = 1;
  }
}

const command = process.argv[2];
if (command === "run") await run();
else if (command === "count") await count();
else {
  console.error("Usage: rival.mts run | count");
  process.exitCode = 1;
}
