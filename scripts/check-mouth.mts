// Plays the saved transcripts through the goldfish's line builder (src/lib/engine/reply.ts). No model call.
//
//   npx tsx scripts/check-mouth.mts [--all]
//
// Reads evals/runs/*-listen-live*.json with the transcript of each case. A saved run read a
// whole transcript at once, so its claims are handed out here sentence by sentence, each with
// the words it quotes, as the app would have heard them. An idea a child taught twice was saved
// only once, so a correction shows here as the moment it was made.
// Prints two whole sessions, one per language (--all prints every one), and a count over all.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { beliefs } from "../src/lib/engine/claims";
import { fishReply, teachEvent } from "../src/lib/engine/reply";
import type { Claim, Lesson, ListenRequest, Session, Utterance } from "../src/lib/types";

const evals = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "evals");
const json = async (...p: string[]) => JSON.parse(await readFile(path.join(evals, ...p), "utf8"));

const events: Record<string, number> = {};
const longest = { vi: "", en: "" };
const printed = new Set<string>();
let sessions = 0;
let lines = 0;

for (const run of (await readdir(path.join(evals, "runs"))).filter((f) => f.includes("-listen-live")).sort()) {
  const folder = run.includes("heldout") ? "heldout" : "cases";
  for (const { file, claims } of (await json("runs", run)).results as { file: string; claims?: Claim[] }[]) {
    if (!claims) continue; // the call failed
    const c = await json(folder, file);
    const lesson: Lesson = c.lesson;
    const said = (c.utterances as (string | { text: string })[]).map((u) => (typeof u === "string" ? u : u.text));
    const utterances = said.map((text, i): Utterance => ({ id: `u${i + 1}`, speakerId: "me", speakerName: "me", text, at: i, via: "voice" }));
    const { lang } = lesson;
    // The first session of each language with at least four ideas kept from six sentences.
    const show = process.argv.includes("--all") || (!printed.has(lang) && claims.length >= 4 && utterances.length >= 6);
    if (show) {
      printed.add(lang);
      console.log(`\n${file} (${run})`);
    }
    sessions++;
    let held: Claim[] = [];
    for (const [i, u] of utterances.entries()) {
      const believed = [...beliefs({ claims: held } as Session).values()].map(({ pointId, verdict, utteranceId }) => ({
        pointId,
        verdict,
        said: utterances.find((x) => x.id === utteranceId)?.text,
      }));
      const asked: ListenRequest = { lesson, utterances: utterances.slice(0, i + 1), newUtteranceIds: [u.id], believed, mode: "live" };
      const kept = claims.filter((x) => x.utteranceId === u.id);
      const { text, mood } = fishReply(asked, kept);
      const { kind } = teachEvent(asked, kept);
      held = [...held, ...kept];
      events[kind] = (events[kind] ?? 0) + 1;
      lines++;
      if (text.length > longest[lang].length) longest[lang] = text;
      if (show) console.log(`  child:    ${u.text}\n  goldfish: ${text}  [${kind}, ${mood}]`);
    }
  }
}

console.log(`\n${lines} lines in ${sessions} saved sessions, by what had just happened:`, events);
console.log(`Longest, ${longest.vi.length} letters: ${longest.vi}\nLongest, ${longest.en.length} letters: ${longest.en}`);
