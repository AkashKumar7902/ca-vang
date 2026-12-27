// Records what each ready sentence drives, through readDrive(), the function the route calls,
// and writes src/lib/drive/recorded/chips.json. Every sentence has a wanted result (chips.ts);
// one that gives anything else loses its recording, so it is not offered, and the script says which.
//
//   scripts/with-key.sh npx tsx scripts/capture-drive.mts                      all of them
//   ... amber red_right                                                        some junctions; the rest is kept
//   ... amber.en.3                                                             or some sentences
//   ... --together                                                             cheaper: one visit teaches several junctions
//   ... --check                                                                read again; no recording is written
//
// A ready sentence is a visit of its own, or with --together one of a visit that says one thing at each junction. An answer to a question is the second sentence, after
// the one that raised the question, with that question marked as asked.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { meter } from "../evals/drive/meter.mts";
import { CHIPS } from "../src/lib/drive/chips";
import { readDrive } from "../src/lib/drive/read";
import { DRIVE_LESSON_ID, type AskId, type RecordedRide, type Said } from "../src/lib/drive/types";
import { hasKey } from "../src/lib/model/call";
import { DRIVE } from "../src/lib/samples/drive";

if (!hasKey()) throw new Error("No model key. Run this through scripts/with-key.sh.");
if (DRIVE.id !== DRIVE_LESSON_ID) throw new Error("The lesson has another id.");
const target = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "lib", "drive", "recorded", "chips.json");
const flags = process.argv.slice(2).filter((a) => a.startsWith("--"));
const wanted = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const chips = CHIPS.filter((c) => wanted.length === 0 || wanted.includes(c.id) || wanted.includes(c.scene));
if (chips.length === 0) throw new Error("No ready sentence of that name.");

/** No ready sentence raises this question, so it is raised by hand. */
const RAISED_BY: Partial<Record<AskId, { vi: string; en: string }>> = {
  amber_before_line: { vi: "Đèn vàng mà lỡ qua vạch rồi thì đi tiếp", en: "On yellow, if you're already over the line, keep going" },
};

type Ready = (typeof CHIPS)[number];
function visit(chip: Ready): Said[] {
  const chipSaid = (text: string): Said => ({ text, via: "chip", lead: 0 });
  if (!chip.answers) return [chipSaid(chip.say)];
  const raised = RAISED_BY[chip.answers]?.[chip.lang] ?? CHIPS.find((c) => c.scene === chip.scene && c.lang === chip.lang && c.want.ask === chip.answers)?.say;
  if (!raised) throw new Error(`Nothing raises the question that ${chip.id} answers.`);
  return [chipSaid(raised), chipSaid(chip.say)];
}

const spend = meter();
const done: RecordedRide[] = [];
const wrong: string[] = [];
const groups: Ready[][] = [];
for (const chip of chips) {
  const room = flags.includes("--together") ? groups.find((g) => g[0].lang === chip.lang && g.every((c) => c.scene !== chip.scene)) : undefined;
  if (room) room.push(chip);
  else groups.push([chip]);
}

let next = 0;
await Promise.all(
  Array.from({ length: 5 }, async () => {
    while (next < groups.length) {
      const group = groups[next++];
      const said: Said[] = [];
      const at = group.map((chip) => said.push(...visit(chip)) - 1);
      const reading = await readDrive({ lang: group[0].lang, said, waived: group.flatMap((c) => c.answers ?? []) });
      if (!reading.ok) {
        wrong.push(`${group.map((c) => c.id).join(", ")}: ${reading.code} ${reading.message}`);
        continue;
      }
      const others = Object.values(reading.rides).filter((r) => r.outcome !== "untaught" && group.every((c) => c.scene !== r.scene));
      group.forEach((chip, i) => {
        const ride = reading.rides[chip.scene];
        const { want } = chip;
        const asWanted = ride.outcome === want.outcome && ride.ending === want.ending && ride.ask === (want.ask ?? null) && ride.sentence === at[i] && others.length === 0;
        if (!asWanted) {
          wrong.push(`${chip.id} "${chip.say}"\n     wanted ${JSON.stringify(want)}\n     got    ${JSON.stringify(ride)}${others.length ? ` and also ${others.map((r) => r.scene).join(", ")}` : ""}`);
          return;
        }
        // On its own a ride is about the first sentence of a visit; recorded() moves it where it belongs.
        done.push({ chip: chip.id, recordedAt: new Date().toISOString(), ride: { ...ride, sentence: 0 } });
      });
    }
  }),
);
console.log(`${done.length} of ${chips.length} as wanted; ${spend.done()}`);
for (const d of done) console.log(`  ${d.chip.padEnd(16)} ${d.ride.outcome.padEnd(5)} «${d.ride.quote}»`);
// Paid for either way, so what was heard is kept with the test runs.
const runs = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "evals", "drive", "runs");
await mkdir(runs, { recursive: true });
await writeFile(path.join(runs, `chips-${new Date().toISOString().slice(0, 19).replaceAll(":", "")}.json`), `${JSON.stringify({ flags, visits: groups.map((g) => g.map((c) => c.id)), done, wrong }, null, 1)}\n`);
if (flags.includes("--check")) {
  if (wrong.length > 0) console.error(`\nNot as wanted:\n  ${wrong.join("\n  ")}`);
  process.exit(wrong.length > 0 ? 1 : 0);
}
const kept: RecordedRide[] = JSON.parse(await readFile(target, "utf8"));
const all = CHIPS.flatMap((c) => done.find((d) => d.chip === c.id) ?? (chips.includes(c) ? [] : (kept.find((k) => k.chip === c.id) ?? [])));
await writeFile(target, `${JSON.stringify(all, null, 1)}\n`);
console.log(`written: ${all.length} of ${CHIPS.length} ready sentences have a recording`);
if (wrong.length > 0) {
  console.error(`\nNot as wanted, and without a recording now:\n  ${wrong.join("\n  ")}`);
  process.exit(1);
}
