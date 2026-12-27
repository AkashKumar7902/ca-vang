// Records what each ready sentence drives, through readDrive(), the function the route calls,
// and writes src/lib/drive/recorded/chips.json. Every sentence has a wanted result (chips.ts);
// if one gives anything else nothing is written and the script says which.
//
//   scripts/with-key.sh npx tsx scripts/capture-drive.mts                      all of them
//   ... amber red_right                                                        some junctions; the rest is kept
//   ... amber.en.3                                                             or some sentences
//
// A ready sentence is a visit of its own. An answer to a question is the second sentence, after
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
const wanted = process.argv.slice(2);
const chips = CHIPS.filter((c) => wanted.length === 0 || wanted.includes(c.id) || wanted.includes(c.scene));
if (chips.length === 0) throw new Error("No ready sentence of that name.");

/** No ready sentence raises this question, so it is raised by hand. */
const RAISED_BY: Partial<Record<AskId, { vi: string; en: string }>> = {
  amber_before_line: { vi: "Đèn vàng mà lỡ qua vạch rồi thì đi tiếp", en: "On yellow, if you're already over the line, keep going" },
};

function visit(chip: (typeof CHIPS)[number]): Said[] {
  const chipSaid = (text: string): Said => ({ text, via: "chip", lead: 0 });
  if (!chip.answers) return [chipSaid(chip.say)];
  const raised = RAISED_BY[chip.answers]?.[chip.lang] ?? CHIPS.find((c) => c.scene === chip.scene && c.lang === chip.lang && c.want.ask === chip.answers)?.say;
  if (!raised) throw new Error(`Nothing raises the question that ${chip.id} answers.`);
  return [chipSaid(raised), chipSaid(chip.say)];
}

const spend = meter();
const done: RecordedRide[] = [];
const wrong: string[] = [];
let next = 0;
await Promise.all(
  Array.from({ length: 5 }, async () => {
    while (next < chips.length) {
      const chip = chips[next++];
      const said = visit(chip);
      const reading = await readDrive({ lang: chip.lang, said, waived: chip.answers ? [chip.answers] : [] });
      if (!reading.ok) {
        wrong.push(`${chip.id}: ${reading.code} ${reading.message}`);
        continue;
      }
      const ride = reading.rides[chip.scene];
      const { want } = chip;
      const others = Object.values(reading.rides).filter((r) => r.scene !== chip.scene && r.outcome !== "untaught");
      const asWanted =
        ride.outcome === want.outcome && ride.ending === want.ending && ride.ask === (want.ask ?? null) && ride.sentence === said.length - 1 && others.length === 0;
      if (!asWanted) {
        wrong.push(`${chip.id} "${chip.say}"\n     wanted ${JSON.stringify(want)}\n     got    ${JSON.stringify(ride)}${others.length ? ` and also ${others.map((r) => r.scene).join(", ")}` : ""}`);
        continue;
      }
      // On its own a ride is about the first sentence of a visit; recorded() moves it where it belongs.
      done.push({ chip: chip.id, recordedAt: new Date().toISOString(), ride: { ...ride, sentence: 0 } });
    }
  }),
);
console.log(`${done.length} of ${chips.length} as wanted; ${spend.done()}`);
for (const d of done) console.log(`  ${d.chip.padEnd(16)} ${d.ride.outcome.padEnd(5)} «${d.ride.quote}»`);
// Paid for either way, so what was heard is kept with the test runs.
const runs = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "evals", "drive", "runs");
await mkdir(runs, { recursive: true });
await writeFile(path.join(runs, `chips-${new Date().toISOString().slice(0, 19).replaceAll(":", "")}.json`), `${JSON.stringify({ done, wrong }, null, 1)}\n`);
if (wrong.length > 0) {
  console.error(`\nNo recording was changed. Not as wanted:\n  ${wrong.join("\n  ")}`);
  process.exit(1);
}
const kept: RecordedRide[] = JSON.parse(await readFile(target, "utf8"));
const all = CHIPS.flatMap((c) => done.find((d) => d.chip === c.id) ?? kept.find((k) => k.chip === c.id) ?? []);
await writeFile(target, `${JSON.stringify(all, null, 1)}\n`);
console.log(`written: ${all.length} of ${CHIPS.length} ready sentences have a recording`);
