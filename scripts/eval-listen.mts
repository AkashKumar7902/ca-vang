// Runs the listening prompts over hand-written cases. Usage and case shape: evals/README.md.
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { z } from "zod";
import { hasKey } from "../src/lib/model/call";
import { MODEL_CONFIG, withModel } from "../src/lib/model/config";
import { listen } from "../src/lib/model/listen";
import { SAMPLE_LESSONS } from "../src/lib/samples/lessons";
import type { ListenRequest } from "../src/lib/types";

const evals = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "evals");

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}

const { values: args } = parseArgs({
  options: { route: { type: "string", default: "listen-live" }, model: { type: "string" }, set: { type: "string", default: "cases" } },
});
const route = args.route;
// "cases" is the working set; "heldout" was written later by someone who saw neither the prompt nor the first set.
const caseSet = args.set === "heldout" ? "heldout" : "cases";
if (route !== "listen-live" && route !== "listen-audit") stop("--route must be listen-live or listen-audit.");

const Case = z
  .object({
    note: z.string().optional(),
    lesson: z.object({
      title: z.string(),
      lang: z.enum(["vi", "en"]),
      keyPoints: z.array(z.object({ id: z.string(), text: z.string().min(1) })).min(1),
    }),
    utterances: z.array(z.union([z.string().min(1), z.object({ speaker: z.string().optional(), text: z.string().min(1) })])).min(1),
    expected: z.record(z.string(), z.enum(["right", "wrong", "none"])),
  })
  .refine(
    (c) => c.lesson.keyPoints.map((k) => k.id).sort().join() === Object.keys(c.expected).sort().join(),
    "expected must have exactly one entry per key point",
  );

const files = (await readdir(path.join(evals, caseSet)).catch(() => [] as string[])).filter((f) => f.endsWith(".json")).sort();
if (files.length === 0) stop("No cases in evals/cases/, so there is nothing to measure. See evals/README.md for the shape of a case.");

// All cases are read before the first paid call.
const cases = await Promise.all(
  files.map(async (file) => {
    try {
      return { file, ...Case.parse(JSON.parse(await readFile(path.join(evals, caseSet, file), "utf8"))) };
    } catch (e) {
      return stop(`${file} is not a valid case: ${(e as Error).message}`);
    }
  }),
);
if (!hasKey()) stop("No model key. Put the line ANTHROPIC_API_KEY=... in .env.local at the top of the repository, then run this through scripts/with-key.sh (or set CAVANG_KEYFILE to a file that holds that line).");

const config = args.model ? withModel(MODEL_CONFIG[route], args.model) : MODEL_CONFIG[route];
console.log(`${route} on ${config.model}: ${cases.length} case(s), one model call each`);

const results = [];
const misses: string[] = [];
let points = 0;
let hits = 0;
let failed = 0;
for (const c of cases) {
  // The quiz question goes to the live model with each key idea, as in the app. The cases do not hold it.
  const asked = SAMPLE_LESSONS.find((l) => l.title === c.lesson.title)?.keyPoints;
  const request: ListenRequest = {
    lesson: {
      id: "EVAL-0000", title: c.lesson.title, lang: c.lesson.lang, grade: "", sourceText: "", createdAt: 0, sample: false,
      keyPoints: c.lesson.keyPoints.map((k) => ({ ...k, question: asked?.find((a) => a.id === k.id)?.question ?? "", askTonight: "", sourceQuote: "", label: "" })),
    },
    utterances: c.utterances.map((u, i) => {
      const said = typeof u === "string" ? { text: u } : u;
      const speaker = ("speaker" in said && said.speaker) || "me";
      return { id: `u${i + 1}`, speakerId: speaker, speakerName: speaker, text: said.text, at: i, via: "voice" };
    }),
    newUtteranceIds: c.utterances.map((_, i) => `u${i + 1}`),
    believed: [],
    mode: route === "listen-live" ? "live" : "audit",
  };
  const res = await listen(request, Date.now(), config);
  if (!res.ok) {
    failed++;
    console.log(`  ${c.file}: NOT MEASURED (${res.code}: ${res.message})`);
    results.push({ file: c.file, error: res });
    continue;
  }
  const got = new Map(res.claims.map((x) => [x.pointId, x.verdict]));
  const wrongOnes = Object.entries(c.expected)
    .map(([id, expected]) => ({ id, expected, got: got.get(id) ?? "none" }))
    .filter((p) => p.got !== p.expected);
  const total = Object.keys(c.expected).length;
  points += total;
  hits += total - wrongOnes.length;
  for (const m of wrongOnes) misses.push(`${c.file} ${m.id}: expected ${m.expected}, got ${m.got}`);
  console.log(`  ${c.file}: ${total - wrongOnes.length} of ${total}, ${res.ms} ms${res.rejected.length ? `, ${res.rejected.length} claim(s) rejected by code` : ""}`);
  results.push({ file: c.file, hits: total - wrongOnes.length, total, ms: res.ms, misses: wrongOnes, claims: res.claims, rejected: res.rejected, reply: res.reply, counts: res.counts });
}

console.log(`Total: ${hits} of ${points} points${failed ? ` (${failed} case(s) not measured)` : ""}`);
for (const m of misses) console.log(`  miss: ${m}`);

// The time is in the name too, so a second run on the same day does not erase the first.
const at = new Date().toISOString();
const out = path.join(evals, "runs", `${at.slice(0, 19).replace(/:/g, "")}-${route}${caseSet === "heldout" ? "-heldout" : ""}.json`);
await mkdir(path.dirname(out), { recursive: true });
await writeFile(out, JSON.stringify({ at, route, config, hits, points, notMeasured: failed, misses, results }, null, 2));
console.log(`Written: ${out}`);
if (failed) process.exitCode = 1;
