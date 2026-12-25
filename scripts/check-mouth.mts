// Runs the goldfish's saved lines through the fence of src/lib/engine/mouth.ts. No model call.
//
//   npx tsx scripts/check-mouth.mts
//
// Reads evals/runs/*-listen-live*.json with the lesson and transcript of each case.
// Runs made after the fence existed hold lines it has already passed or replaced,
// so they are left out: they would show nothing refused.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { codeLine, refusals, unsaidWords } from "../src/lib/engine/mouth";
import type { FishReply, Lesson, LineRefusal, ListenCounts } from "../src/lib/types";

const evals = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "evals");
const json = async (...p: string[]) => JSON.parse(await readFile(path.join(evals, ...p), "utf8"));

interface Result {
  file: string;
  claims?: { pointId: string }[];
  reply?: FishReply | null;
  counts?: ListenCounts;
}

const reasons: Record<LineRefusal, number> = { unsaid_word: 0, many_questions: 0, too_long: 0, challenge: 0 };
const blamed = new Map<string, number>();
const refused: { file: string; line: string; why: string; instead: string }[] = [];
let lines = 0;
let fenced = 0;

for (const run of (await readdir(path.join(evals, "runs"))).filter((f) => f.includes("-listen-live")).sort()) {
  const folder = run.includes("heldout") ? "heldout" : "cases";
  const results = (await json("runs", run)).results as Result[];
  if (results.some((r) => r.counts || r.reply?.replaced)) {
    fenced += results.filter((r) => r.reply).length;
    continue;
  }
  for (const r of results) {
    if (!r.reply) continue;
    const c = await json(folder, r.file);
    // A case has no quiz questions, so only its title and key ideas count as lesson words here.
    const lesson: Lesson = { ...c.lesson, keyPoints: c.lesson.keyPoints.map((k: object) => ({ question: "", ...k })) };
    const said = (c.utterances as (string | { text: string })[]).map((u) => (typeof u === "string" ? { text: u } : u));
    lines++;
    const why = refusals(r.reply.text, lesson, said);
    if (why.length === 0) continue;
    for (const reason of why) reasons[reason]++;
    const unsaid = unsaidWords(r.reply.text, lesson, said);
    for (const w of unsaid) blamed.set(w, (blamed.get(w) ?? 0) + 1);
    const held = new Set(r.claims?.map((x) => x.pointId));
    refused.push({
      file: r.file,
      line: r.reply.text,
      why: why.map((x) => (x === "unsaid_word" ? `${x}: ${unsaid.join(", ")}` : x)).join("; "),
      instead: codeLine(lesson.lang, {
        sentences: said.length,
        newest: said[said.length - 1].text,
        allHeld: lesson.keyPoints.every((k) => held.has(k.id)),
      }),
    });
  }
}

console.log(`${refused.length} of ${lines} saved lines refused${fenced ? ` (${fenced} lines from later runs left out)` : ""}`);
console.log("By reason (a line can have several):", reasons);
console.log("Unsaid lesson words:", [...blamed].sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ${n}`).join(", "));
// Spread over the whole list, so the examples do not all come from one lesson.
const step = Math.max(1, Math.floor(refused.length / 15));
for (const r of refused.filter((_, i) => i % step === 0).slice(0, 15)) {
  console.log(`\n${r.file}\n  refused: ${r.line}\n  because: ${r.why}\n  instead: ${r.instead}`);
}
