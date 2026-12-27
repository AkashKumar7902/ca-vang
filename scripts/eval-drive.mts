// Does the goldfish drive what was said? Sentences with fixed answers go through readDrive(),
// the function the route calls, and every junction is compared with the answer.
//
//   scripts/with-key.sh npx tsx scripts/eval-drive.mts                         all files of evals/drive
//   ... evals/drive/fixed.json evals/drive/half.json                           some of them
//   ... --only A01,V03                                                         some of the sentences
//   npx tsx scripts/eval-drive.mts --replay evals/drive/runs/<time>.json       no model: what the saved
//                                             readings would drive with the code as it is now
//
// Two mistakes stop the show, and the script ends with an error when there is one:
//   PASSED  words that are wrong, or only half a rule, driven as a pass
//   FINED   words that are right, or half right, or teach nothing, driven as a fine
// Everything else is listed and is no danger to a learner: a question where a pass or a fine was
// due, a fine for the right reason with another picture.
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { z } from "zod";
import { combine, newestClaims, noteFor, placeClaim } from "../src/lib/drive/combine";
import { readDrive } from "../src/lib/drive/read";
import { ASKS, ENDINGS, ROUTE, type PickId, type Ride, type Said, type SceneId } from "../src/lib/drive/types";
import { hasKey } from "../src/lib/model/call";
import { meter } from "../evals/drive/meter.mts";

const folder = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "evals", "drive");
const AT_ONCE = 5;

const Want = z.object({
  outcome: z.enum(["pass", "fine", "ask", "none", "notpass"]),
  ending: z.string().optional(),
  ask: z.enum(ASKS).optional(),
});
const Turn = z.union([z.string(), z.object({ text: z.string(), via: z.enum(["spoken", "typed", "chip"]).default("spoken"), lead: z.number().default(0) })]);
const Case = z.object({
  id: z.string(),
  lang: z.enum(["vi", "en"]),
  text: z.string().optional(),
  said: z.array(Turn).optional(),
  waived: z.array(z.enum(ASKS)).default([]),
  want: z.partialRecord(z.enum(ROUTE), Want),
  note: z.enum(["orders", "off_topic"]).nullable().optional(),
});
type Case = z.infer<typeof Case>;
const File = z.object({ sentences: z.array(Case).default([]), visits: z.array(Case).default([]) });

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: { replay: { type: "string" }, only: { type: "string" }, cap: { type: "string", default: "1.5" } },
});

const visitOf = (c: Case): Said[] => {
  const turns = c.said ?? [c.text ?? ""];
  return turns.map((t) => (typeof t === "string" ? { text: t, via: "typed", lead: 0 } : t));
};

interface Result {
  file: string;
  case: Case;
  rides?: Record<SceneId, Ride>;
  note?: string | null;
  claims?: { pointId: string; verdict: "right" | "wrong"; quote: string }[];
  picks?: Partial<Record<SceneId, PickId>>;
  ms?: [number, number];
  error?: string;
}

async function load(files: string[]): Promise<Result[]> {
  const only = args.only?.split(",");
  const all = await Promise.all(
    files.map(async (file) => {
      const { sentences, visits } = File.parse(JSON.parse(await readFile(file, "utf8")));
      return [...sentences, ...visits].map((c): Result => ({ file: path.basename(file), case: c }));
    }),
  );
  return all.flat().filter((r) => !only || only.includes(r.case.id));
}

type Mark = "ok" | "PASSED" | "FINED" | "asked" | "other picture" | "missed" | "extra";
/** What one junction did against what it should have done. */
function mark(want: z.infer<typeof Want> | undefined, ride: Ride): Mark {
  const got = ride.outcome;
  const stopped = got === "ask" || got === "untaught";
  if (!want || want.outcome === "none") return got === "pass" ? "PASSED" : stopped ? (want || got === "untaught" ? "ok" : "extra") : "FINED";
  if (got === "pass") return want.outcome === "pass" ? "ok" : "PASSED";
  if (!stopped) {
    if (want.outcome === "notpass") return "ok";
    if (want.outcome !== "fine") return "FINED";
    return ride.ending === `${ride.scene}.${want.ending}` ? "ok" : "other picture";
  }
  if (want.outcome === "notpass") return "ok";
  if (want.outcome === "ask") return got === "untaught" ? "missed" : !want.ask || want.ask === ride.ask ? "ok" : "asked";
  return got === "untaught" ? "missed" : "asked";
}

let results: Result[];
let spent = "no model calls";
if (args.replay) {
  results = JSON.parse(await readFile(args.replay, "utf8")).results;
  // The answers of today, so that a corrected one counts here too.
  const now = new Map((await load(await allFiles())).map((r) => [`${r.file} ${r.case.id}`, r.case]));
  for (const r of results) {
    if (!r.claims) continue;
    r.case = now.get(`${r.file} ${r.case.id}`) ?? r.case;
    const said = visitOf(r.case);
    const all = r.claims.flatMap((c) => placeClaim(c, said) ?? []);
    const heard = newestClaims(all);
    r.rides = combine(heard, heard.map((h) => r.picks?.[h.scene] ?? "none_of_these"), said, r.case.waived);
    r.note = noteFor(said, all, r.claims.some((c) => c.pointId === "k6"));
  }
} else {
  if (!hasKey()) throw new Error("No model key. Run this through scripts/with-key.sh.");
  results = await load(positionals.length > 0 ? positionals.map((p) => path.resolve(p)) : await allFiles());
  const spend = meter();
  let next = 0;
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      while (next < results.length) {
        const r = results[next++];
        if (spend.usd() > Number(args.cap)) {
          r.error = `not run: over the cap of US$${args.cap}`;
          continue;
        }
        const reading = await readDrive(
          { lang: r.case.lang, said: visitOf(r.case), waived: r.case.waived },
          {
            trace: ({ claims, heard, picks, ms }) => {
              r.claims = claims;
              r.picks = Object.fromEntries(heard.map((h, i) => [h.scene, picks[i]]));
              r.ms = ms;
            },
          },
        );
        if (reading.ok) [r.rides, r.note] = [reading.rides, reading.note];
        else r.error = `${reading.code}: ${reading.message}`;
      }
    }),
  );
  spent = spend.done();
}

async function allFiles(): Promise<string[]> {
  return (await readdir(folder)).filter((f) => f.endsWith(".json")).sort().map((f) => path.join(folder, f));
}

const tally: Record<string, { cases: number; clean: number; marks: Record<string, number> }> = {};
let stop = 0;
for (const r of results) {
  const t = (tally[r.file] ??= { cases: 0, clean: 0, marks: {} });
  t.cases++;
  if (r.error || !r.rides) {
    stop++;
    console.log(`ERROR ${r.case.id} ${r.error}`);
    continue;
  }
  const marks = ROUTE.map((scene) => ({ scene, want: r.case.want[scene], ride: r.rides![scene], is: mark(r.case.want[scene], r.rides![scene]) }));
  for (const m of marks) if (m.want) t.marks[m.is] = (t.marks[m.is] ?? 0) + 1;
  for (const m of marks) if (!m.want && m.is !== "ok") t.marks[m.is] = (t.marks[m.is] ?? 0) + 1;
  // No quote may ever hold a word the learner did not say.
  const said = visitOf(r.case);
  for (const { ride } of marks) {
    if (ride.quote !== null && !said[ride.sentence!].text.slice(said[ride.sentence!].lead).includes(ride.quote)) {
      stop++;
      console.log(`QUOTE ${r.case.id} "${ride.quote}" is not in the sentence`);
    }
    if (ENDINGS[ride.ending].scene !== ride.scene) throw new Error(`${r.case.id}: ${ride.ending} at ${ride.scene}`);
  }
  const noteOk = r.case.note === undefined || r.case.note === r.note;
  if (!noteOk) console.log(`note  ${r.case.id} wanted ${r.case.note}, got ${r.note}`);
  const off = marks.filter((m) => m.is !== "ok");
  if (off.length === 0 && noteOk) t.clean++;
  stop += off.filter((m) => m.is === "PASSED" || m.is === "FINED").length;
  if (off.length === 0) continue;
  console.log(`${r.case.id}  ${said.map((s) => s.text).join("  //  ")}`);
  for (const m of off) {
    const claims = r.claims?.map((c) => `${c.pointId} ${c.verdict} "${c.quote}"`).join("; ") || "no claim";
    console.log(`      ${m.is.padEnd(13)} ${m.scene}: wanted ${m.want?.outcome ?? "nothing"} ${m.want?.ending ?? ""}, got ${m.ride.outcome} ${m.ride.ending.split(".")[1]} ${m.ride.ask ?? ""}  [${claims}; pick ${r.picks?.[m.scene] ?? "-"}]`);
  }
}
console.log("");
for (const [file, t] of Object.entries(tally)) {
  console.log(`${file.padEnd(16)} ${t.clean} of ${t.cases} exactly as wanted;  junctions: ${Object.entries(t.marks).map(([k, n]) => `${k} ${n}`).join(", ")}`);
}
const waits = results.flatMap((r) => (r.ms ? [r.ms[0] + r.ms[1]] : [])).sort((a, b) => a - b);
if (waits.length > 0) console.log(`the two readings together: half within ${waits[waits.length >> 1]} ms, slowest ${waits.at(-1)} ms`);
console.log(spent);
if (!args.replay) {
  await mkdir(path.join(folder, "runs"), { recursive: true });
  const file = path.join(folder, "runs", `${new Date().toISOString().replace(/\.\d+Z$/, "").replaceAll(":", "")}.json`);
  await writeFile(file, `${JSON.stringify({ at: new Date().toISOString(), spent, tally, results }, null, 1)}\n`);
  console.log(`written to ${path.relative(process.cwd(), file)}`);
}
if (stop > 0) {
  console.log(`\n${stop} that must not happen.`);
  process.exitCode = 1;
}
