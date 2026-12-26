// Does the goldfish write down any wrong idea about the lesson, and nothing that is not one?
// Each sentence of a file goes ALONE, in a fresh session, through the function the app's route calls.
//
//   scripts/with-key.sh npm run eval:mistakes                        the tuning set, live listening
//   scripts/with-key.sh npm run eval:mistakes -- path/to/file.json   another file of the same shape
//   ... --audit      through the reading before the quiz instead (a dearer model)
//   ... --runs 3     every sentence three times
//
// The file: { "sentences": [ { "lesson": "NUOC-1001", "expect": "wrong", "ideas": ["k2"], "text": "..." } ] },
// or just that list. expect: "wrong", "right" or "nothing"; ideas may be left out.
// One paid model call for each sentence and run, a second one when the first left a statement unwritten. The result is written to evals/mistakes/runs/.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { z } from "zod";
import { hasKey } from "../src/lib/model/call";
import { MODEL_CONFIG } from "../src/lib/model/config";
import { listen } from "../src/lib/model/listen";
import { sampleLesson } from "../src/lib/samples/lessons";
import type { Claim, ListenCounts } from "../src/lib/types";

const folder = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "evals", "mistakes");
const AT_ONCE = 4;

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: { audit: { type: "boolean", default: false }, runs: { type: "string", default: "1" } },
});
const file = path.resolve(positionals[0] ?? path.join(folder, "tuning.json"));
const runs = Number(args.runs);
if (!Number.isInteger(runs) || runs < 1) throw new Error("--runs takes a whole number from 1.");

const Sentence = z.object({
  lesson: z.string().refine((id) => sampleLesson(id), "not a built-in lesson"),
  expect: z.enum(["wrong", "right", "nothing"]),
  ideas: z.array(z.string()).optional(),
  text: z.string().trim().min(1),
});
type Sentence = z.infer<typeof Sentence>;
const read = JSON.parse(await readFile(file, "utf8"));
const sentences = z.array(Sentence).min(1).parse(Array.isArray(read) ? read : read.sentences);
if (!hasKey()) throw new Error("No model key. Run this through scripts/with-key.sh.");

const mode = args.audit ? "audit" : "live";
const config = MODEL_CONFIG[args.audit ? "listen-audit" : "listen-live"];

interface Result extends Sentence {
  run: number;
  written: boolean;
  /** As expected: nothing at all, or a line on one of the ideas with this mark and none with the other. */
  passed: boolean;
  claims: Pick<Claim, "pointId" | "verdict" | "quote" | "fishBelieves">[];
  refusedByCode: string[];
  /** All the calls for this sentence together. */
  ms?: number;
  /** Only when it was read a second time. */
  again?: ListenCounts["again"];
  error?: string;
}

async function hear(s: Sentence, run: number): Promise<Result> {
  // The request the browser sends for the first sentence of a session (client/teach-core.ts).
  const answer = await listen(
    {
      lesson: sampleLesson(s.lesson)!,
      utterances: [{ id: "u1", speakerId: "me", speakerName: "me", text: s.text, at: 0, via: "typed" }],
      newUtteranceIds: ["u1"],
      believed: [],
      mode,
      sentenceCount: 1,
    },
    Date.now(),
  );
  if (!answer.ok) return { ...s, run, written: false, passed: false, claims: [], refusedByCode: [], error: `${answer.code}: ${answer.message}` };
  const claims = answer.claims.map(({ pointId, verdict, quote, fishBelieves }) => ({ pointId, verdict, quote, fishBelieves }));
  const about = claims.filter((c) => !s.ideas || s.ideas.includes(c.pointId));
  const passed = s.expect === "nothing" ? claims.length === 0 : about.length > 0 && about.every((c) => c.verdict === s.expect);
  return { ...s, run, written: claims.length > 0, passed, claims, refusedByCode: answer.rejected.map((r) => `${r.claim.pointId} ${r.reason}`), ms: answer.ms, again: answer.counts?.again };
}

console.log(`${path.basename(file)}: ${sentences.length} sentences, ${runs} run(s), ${mode === "live" ? "live listening" : "the reading before the quiz"} on ${config.model}\n`);
const info = console.info;
console.info = () => {}; // one line per call from model/call.ts
const queue = Array.from({ length: runs }, (_, run) => sentences.map((s) => ({ s, run: run + 1 }))).flat();
const results: Result[] = new Array(queue.length);
let next = 0;
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    while (next < queue.length) {
      const i = next++;
      results[i] = await hear(queue[i].s, queue[i].run);
    }
  }),
);
console.info = info;

for (const r of results) {
  const got = r.error ?? (r.written ? r.claims.map((c) => `${c.pointId} ${c.verdict}: ${c.fishBelieves}`).join(" | ") : "not written down");
  const refused = r.refusedByCode.length ? `  (refused by code: ${r.refusedByCode.join(", ")})` : "";
  console.log(`${r.passed ? "ok  " : "MISS"} ${r.lesson} ${r.expect.padEnd(7)} ${r.text}\n       ${got}${refused}`);
}

const measured = results.filter((r) => !r.error);
const totals: Record<string, { sentences: number; written: number; passed: number }> = {};
for (const r of measured) {
  const t = (totals[`${r.lesson} ${r.expect}`] ??= { sentences: 0, written: 0, passed: 0 });
  t.sentences++;
  if (r.written) t.written++;
  if (r.passed) t.passed++;
}
console.log("");
for (const [name, t] of Object.entries(totals)) console.log(`${name}: written down ${t.written} of ${t.sentences}, as expected ${t.passed} of ${t.sentences}`);
const passed = measured.filter((r) => r.passed).length;
console.log(`Total: as expected ${passed} of ${measured.length}${measured.length < results.length ? `, ${results.length - measured.length} not measured` : ""}`);

const waits = measured.map((r) => r.ms ?? 0).sort((a, b) => a - b);
const twice = measured.filter((r) => r.again).length;
console.log(`Answered in ${waits[Math.floor(waits.length / 2)]} ms in the middle, ${waits.at(-1)} ms at the slowest; read a second time: ${twice}`);

const at = new Date().toISOString();
const out = path.join(folder, "runs", `${at.slice(0, 19).replace(/:/g, "")}-${path.basename(file, ".json")}-${mode}.json`);
await mkdir(path.dirname(out), { recursive: true });
await writeFile(out, `${JSON.stringify({ at, file: path.basename(file), mode, model: config.model, runs, passed, measured: measured.length, readTwice: twice, totals, results }, null, 1)}\n`);
console.log(`Written: ${out}`);
if (measured.length < results.length) process.exitCode = 1;
