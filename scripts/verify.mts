// npm run verify: checks the quote gate on every saved run, attacks it with forged
// claims, and prints the saved results. No model call, no key, no network.
// What this does and does not prove: evals/README.md.
import { checkClaims } from "../src/lib/engine/claims";
import { stripDiacritics } from "../src/lib/engine/ids";
import { loadCases, loadRuns, readJson, verdictOf, type EvalCase, type Run } from "./eval-data.mts";

/**
 * Was it really said? Written apart from src/lib/engine/text.ts on purpose: it says
 * whether a forged quote is a forgery, so it must not share the code under attack.
 */
const tokens = (s: string) => s.normalize("NFC").toLowerCase().normalize("NFC").match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
function reallySaid(quote: string, c: EvalCase): boolean {
  const q = tokens(quote);
  return q.length > 0 && c.utterances.some((u) => tokens(u.text).some((_, i, all) => q.every((w, j) => all[i + j] === w)));
}

const QUOTE_REASONS = ["quote_not_found", "quote_too_short"];
/** Puts one quote through the product's gate. The belief is a neutral one, so only the quote can be refused. */
function gate(c: EvalCase, quote: string, pointId = c.lesson.keyPoints[0].id) {
  const { accepted, rejected } = checkClaims(c.lesson, c.utterances, [{ pointId, verdict: "right", quote, fishBelieves: "abc" }], "audit", 0);
  return { claim: accepted[0], reason: rejected[0]?.reason };
}

console.log("Checks that every quote the product kept was really said, then tries to slip forged quotes past the same check. No model is called: this reads saved runs.\n");

const failures: string[] = [];
const cases = await loadCases();
const runs = await loadRuns();
const caseOf = (run: Run, file: string) => {
  const c = cases.find((x) => x.file === file && x.set === run.set);
  if (!c) throw new Error(`${run.file}: no transcript ${file}`);
  return c;
};

// 1. Every claim the product kept.
let kept = 0;
for (const run of runs) {
  for (const result of run.results) {
    const c = caseOf(run, result.file);
    for (const claim of result.claims ?? []) {
      kept++;
      const again = gate(c, claim.quote, claim.pointId);
      const where = `${run.file} ${result.file} ${claim.pointId}: "${claim.quote}"`;
      if (!again.claim) failures.push(`kept claim now refused (${again.reason}): ${where}`);
      else if (again.claim.utteranceId !== claim.utteranceId) failures.push(`kept claim points at another utterance: ${where}`);
      else if (!reallySaid(claim.quote, c)) failures.push(`kept claim quotes words nobody said: ${where}`);
    }
  }
}
console.log(`1. Kept claims: ${kept} in ${runs.length} saved runs over ${cases.length} transcripts, ${failures.length} without the quoted words in the transcript`);

// 2. Forged claims. Each kind is built from every transcript.
const split = (s: string) => s.split(/\s+/).filter(Boolean);

function* oneWordChanged(c: EvalCase) {
  const lessonWords = c.lesson.keyPoints.flatMap((k) => tokens(k.text));
  let next = 0;
  for (const u of c.utterances) {
    const all = split(u.text);
    for (let i = 0; i < all.length; i++) {
      const from = Math.max(0, i - 6);
      const swap = (w: string) => all.slice(from, i + 7).with(i - from, w).join(" ");
      yield swap(lessonWords[next++ % lessonWords.length]);
      const plain = stripDiacritics(all[i]); // "mà" for "ma" is another word
      if (plain !== all[i]) yield swap(plain);
    }
  }
}

function* gluedSpans(c: EvalCase) {
  for (const a of c.utterances) {
    for (const b of c.utterances) if (a !== b) yield [...split(a.text).slice(-4), ...split(b.text).slice(0, 4)].join(" ");
    const all = split(a.text);
    if (all.length > 8) yield [...all.slice(0, 4), ...all.slice(-4)].join(" "); // the middle left out
  }
}

function* otherTranscripts(c: EvalCase) {
  for (const other of cases) if (other !== c) for (const u of other.utterances) yield u.text;
}

const KINDS: [string, (c: EvalCase) => Iterable<string>][] = [
  ["one word changed", oneWordChanged],
  ["two real spans glued together", gluedSpans],
  ["a quote from another transcript", otherTranscripts],
  ["an empty quote", () => ["", " ", "\n\t"]],
  ["only punctuation", () => ["...", "?!", ". , ;", "« »", "“ ”", "- - -"]],
];

console.log("\n2. Forged claims, each built from every transcript");
let forged = 0;
let caught = 0;
for (const [kind, forge] of KINDS) {
  let tried = 0;
  let refused = 0;
  let real = 0;
  for (const c of cases) {
    let here = 0;
    for (const quote of forge(c)) {
      // Swapping or gluing can land on words that were said after all; that is no forgery.
      if (reallySaid(quote, c)) {
        real++;
        continue;
      }
      here++;
      const { claim, reason } = gate(c, quote);
      if (!claim && QUOTE_REASONS.includes(reason)) refused++;
      else failures.push(`forgery let through (${kind}): ${c.file}: "${quote}"`);
    }
    if (here === 0) failures.push(`no forgery could be built (${kind}): ${c.file}`);
    tried += here;
  }
  forged += tried;
  caught += refused;
  console.log(`   ${kind}: ${refused} of ${tried} refused${real ? ` (${real} left out: those words were really said)` : ""}`);
}
console.log(`   all forged quotes: ${caught} of ${forged} refused`);
// A gate that refused everything would pass the attack, so the same gate must let the real sentences in.
const sentences = cases.flatMap((c) => c.utterances.filter((u) => tokens(u.text).length > 1).map((u) => ({ c, u })));
const letIn = sentences.filter(({ c, u }) => gate(c, u.text).claim);
if (letIn.length < sentences.length) failures.push(`${sentences.length - letIn.length} unchanged sentences refused`);
console.log(`   for comparison, unchanged sentences: ${letIn.length} of ${sentences.length} let in`);

// 3. The saved results, counted again from the saved claims and the labels.
interface Note {
  group: "earlier" | "reverted";
  note: string;
}
const notes = (await readJson("run-notes.json")) as Record<string, Note>;
const SETS = { cases: "first set", heldout: "held-out" } as const;

function agreement(run: Run): { hits: number; points: number } {
  let hits = 0;
  let points = 0;
  for (const result of run.results.filter((r) => !r.error)) {
    for (const [id, label] of Object.entries(caseOf(run, result.file).expected)) {
      points++;
      if (verdictOf(result, id) === label) hits++;
    }
  }
  if (hits !== run.hits || points !== run.points) failures.push(`${run.file}: file says ${run.hits} of ${run.points}, its claims give ${hits} of ${points}`);
  return { hits, points };
}
const line = (run: Run) => {
  const { hits, points } = agreement(run);
  const note = notes[run.file]?.note;
  return `   ${run.at.slice(0, 16).replace("T", " ")} UTC  ${SETS[run.set].padEnd(9)}  ${`${hits} of ${points}`.padEnd(8)}  ${run.config.model}${note ? `  (${note})` : ""}`;
};

console.log("\n3. Saved results: key ideas where the product's mark equals the label. Printed as saved, not measured now.");
console.log(`   "${SETS.cases}": the transcripts used while the prompt was being written. "${SETS.heldout}": transcripts written apart from the prompt, so the fairer test.`);
console.log("\nRe-read before the quiz (claude-opus-5-6 ships; the others were tried)");
for (const run of runs.filter((r) => r.route === "listen-audit")) console.log(line(run));

const live = runs.filter((r) => r.route === "listen-live");
console.log("\nLive listening, shipping prompt");
for (const set of ["cases", "heldout"] as const) {
  const of = live.filter((r) => r.set === set && !notes[r.file]);
  for (const run of of) console.log(line(run));
  const hits = of.map((r) => r.hits);
  console.log(`   ${SETS[set]}, range: ${Math.min(...hits)} to ${Math.max(...hits)} of ${of[0].points} over ${of.length} runs`);
}
console.log("\nLive listening, other wordings of the prompt, not in the ranges above");
for (const run of live.filter((r) => notes[r.file])) console.log(line(run));

if (failures.length) {
  console.error(`\nFAILED: ${failures.length}`);
  for (const f of failures.slice(0, 20)) console.error(`  ${f}`);
  process.exitCode = 1;
} else console.log("\nPassed: every kept claim quotes the transcript, every forgery was refused.");
