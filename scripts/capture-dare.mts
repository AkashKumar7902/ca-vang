// Records what the real system makes of each chip on the first screen, for visitors who arrive
// when the goldfish cannot hear.
//   npx tsx scripts/capture-dare.mts [--base http://localhost:3457]
// Sends every chip in src/lib/dare/config.ts, in use or not, through the running server's /api/dare.
// Paid: one re-read and one small call for each chip. Writes src/lib/dare/recorded/results.json,
// and only when every call succeeded and every chip came back with a mark.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ALL_ASKS } from "../src/lib/dare/config";
import { outcomeOf, type DareReading } from "../src/lib/dare/dare";
import type { RecordedDare } from "../src/lib/dare/recorded";
import { sampleLesson } from "../src/lib/samples/lessons";
import type { RouteError } from "../src/lib/types";

const at = process.argv.indexOf("--base");
const base = at >= 0 ? process.argv[at + 1] : "http://localhost:3457";
const file = fileURLToPath(new URL("../src/lib/dare/recorded/results.json", import.meta.url));

const results: RecordedDare[] = [];
for (const ask of ALL_ASKS) {
  const lesson = sampleLesson(ask.lessonId);
  if (!lesson) {
    console.log(`${ask.lessonId}: no such lesson, left out`);
    continue;
  }
  for (const chip of ask.chips) {
    const text = ask.opens + chip;
    const response = await fetch(`${base}/api/dare`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lessonId: ask.lessonId, text }),
    });
    const reading = (await response.json()) as DareReading | RouteError;
    if (!reading.ok) throw new Error(`${text}: ${reading.code}: ${reading.message}`);
    const outcome = outcomeOf(lesson.lang, ask, text, reading);
    if (outcome.kind !== "paper") throw new Error(`${text}: no mark; nothing written. ${outcome.line}`);
    const [row] = outcome.quiz.rows;
    console.log(`${ask.lessonId} ${row.pointId} ${row.mark}: “${text}” ${reading.ms} ms; the goldfish: ${row.answer}`);
    results.push({ text, recordedAt: new Date().toISOString(), reading });
  }
}
writeFileSync(file, `${JSON.stringify(results, null, 2)}\n`);
console.log(`saved ${results.length} results`);
