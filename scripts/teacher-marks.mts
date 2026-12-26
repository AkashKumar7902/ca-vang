// The goldfish's marks on the twenty sentences a paid Vietnamese reader marks blind.
// Each sentence goes ALONE, in a fresh session, through the re-read the quiz uses (listen, mode "audit").
//
//   scripts/with-key.sh npx tsx scripts/teacher-marks.mts           21 paid calls, writes evals/teacher/goldfish-marks.json
//   npx tsx scripts/teacher-marks.mts --check                       no call: the sheet against evals/mistakes/heldout.json
//
// The sentences are read from the sheet she is sent, so both mark the same words. The marks are taken
// once and saved before anything is sent: the script refuses to write over them.
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hasKey } from "../src/lib/model/call";
import { MODEL_CONFIG } from "../src/lib/model/config";
import { listen } from "../src/lib/model/listen";
import { sampleLesson } from "../src/lib/samples/lessons";

const evals = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "evals");
const out = path.join(evals, "teacher", "goldfish-marks.json");
const lesson = sampleLesson("NUOC-1001")!;

/** Sentence lines of the sheet: `**7.** “…”`, and `**Câu thêm.** “…”` for the extra question. */
const sheet = await readFile(path.join(evals, "teacher", "sentences.md"), "utf8");
const found = [...sheet.matchAll(/^\*\*(\d+\.|Câu thêm\.)\*\* “(.+)”$/gmu)].map((m) => ({ n: m[1].endsWith("thêm.") ? "extra" : Number.parseInt(m[1], 10), text: m[2] }));
const twenty = found.filter((s) => s.n !== "extra");
const extra = found.filter((s) => s.n === "extra");

const heldout = JSON.parse(await readFile(path.join(evals, "mistakes", "heldout.json"), "utf8")) as { sentences: { lesson: string; text: string }[] };
const known = new Set(heldout.sentences.filter((s) => s.lesson === lesson.id).map((s) => s.text));
if (twenty.length !== 20 || twenty.some((s, i) => s.n !== i + 1) || extra.length !== 1) throw new Error("The sheet must hold sentences 1 to 20 and one extra.");
for (const s of twenty) if (!known.has(s.text)) throw new Error(`Sentence ${s.n} is not in heldout.json as written.`);
lesson.keyPoints.forEach((k, i) => {
  if (!sheet.includes(`${i + 1}. ${k.text}`)) throw new Error(`Idea ${i + 1} is not on the sheet as the lesson has it.`);
});
console.log("The sheet: 20 sentences and 6 ideas, word for word.");
if (process.argv.includes("--check")) process.exit(0);
if (existsSync(out)) throw new Error("The marks are already saved, and are taken only once.");
if (!hasKey()) throw new Error("No model key. Run this through scripts/with-key.sh.");

async function mark({ n, text }: (typeof found)[number]) {
  const answer = await listen(
    {
      lesson,
      utterances: [{ id: "u1", speakerId: "me", speakerName: "me", text, at: 0, via: "typed" }],
      newUtteranceIds: ["u1"],
      believed: [],
      mode: "audit",
      sentenceCount: 1,
    },
    Date.now(),
  );
  if (!answer.ok) throw new Error(`Sentence ${n}: ${answer.code}: ${answer.message}`);
  const ideas = answer.claims.map((c) => ({
    idea: lesson.keyPoints.findIndex((k) => k.id === c.pointId) + 1,
    mark: c.verdict === "right" ? "Đúng" : "Sai",
    quote: c.quote,
    notebook: c.fishBelieves,
  }));
  // The words on her sheet. Two ideas with two different marks give both words.
  const marks = [...new Set(ideas.map((i) => i.mark))].sort();
  return { n, text, mark: marks.join(" + ") || "Không dạy ý này", ideas, refusedByCode: answer.rejected.map((r) => `${r.claim.pointId} ${r.reason}`) };
}

console.info = () => {}; // one line per call from model/call.ts
const results = [];
for (const s of [...twenty, ...extra]) {
  const r = await mark(s);
  results.push(r);
  console.log(`${r.n}. ${r.mark} (${r.ideas.map((i) => i.idea).join(", ")}) ${r.text}`);
}
const about =
  "The goldfish's own marks, saved before the sheet was sent to anyone. Each sentence alone, once, through the re-read before the quiz. " +
  "How the twenty were chosen, by position in evals/mistakes/heldout.json and before these marks were taken: for each idea the first wrong and the first right sentence; the last wrong one for ideas 2, 3 and 6; the first five that teach nothing; then put in the order of the SHA-256 of their text. " +
  "The goldfish had been run on all of them before, in the measurements under evals/mistakes, so they are not new to the build.";
await writeFile(
  out,
  `${JSON.stringify({ at: new Date().toISOString(), lesson: lesson.id, model: MODEL_CONFIG["listen-audit"].model, about, sentences: results.filter((r) => r.n !== "extra"), extra: results.find((r) => r.n === "extra") }, null, 1)}\n`,
);
console.log(`Written: ${out}`);
