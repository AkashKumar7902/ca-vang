// Draws, once, the sentences a visitor can tap (the first screen's chips and the try-out trays), so
// that they are shown at once and also on a server with no key.
//   npx tsx scripts/capture-drawings.mts [--base http://localhost:3457]
// Paid: one drawing for each sentence. Only sentences that teach something are kept.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ALL_ASKS } from "../src/lib/dare/config";
import { drawKey, type Drawing } from "../src/lib/draw/drawing";
import { recordedDare } from "../src/lib/dare/recorded";
import { TRY_OUTS } from "../src/lib/samples/tryout";

const at = process.argv.indexOf("--base");
const base = at >= 0 ? process.argv[at + 1] : "http://localhost:3457";
const file = fileURLToPath(new URL("../src/lib/draw/recorded.json", import.meta.url));

// The words the goldfish writes down from each chip are what the page asks a drawing for.
const sentences = new Set<string>();
for (const ask of ALL_ASKS) {
  for (const chip of ask.chips) {
    const text = ask.opens + chip;
    const reading = recordedDare(ask.lessonId, text);
    for (const claim of reading?.claims ?? []) sentences.add(claim.quote);
    if (!reading) sentences.add(text);
  }
}
// The recorded sessions replay with no key and send nothing, so every sentence they quote needs its picture here.
const replays = fileURLToPath(new URL("../src/lib/samples/recorded/", import.meta.url));
const quotes = (value: unknown): void => {
  if (!value || typeof value !== "object") return;
  if ("quote" in value && typeof value.quote === "string") sentences.add(value.quote);
  Object.values(value).forEach(quotes);
};
for (const name of readdirSync(replays).filter((n) => n.endsWith(".json"))) quotes(JSON.parse(readFileSync(replays + name, "utf8")));
for (const tray of Object.values(TRY_OUTS)) for (const s of tray) if (s.kind === "right" || s.kind === "wrong") sentences.add(s.text);
for (const extra of process.argv.slice(2).filter((a, i, all) => !a.startsWith("--") && all[i - 1] !== "--base")) sentences.add(extra);

// Drawings already saved are kept (they were looked at); only the missing ones are paid for.
const saved: Record<string, Drawing> = JSON.parse(readFileSync(file, "utf8"));
for (const text of sentences) {
  if (saved[drawKey(text)]) continue;
  const response = await fetch(`${base}/api/draw`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, fine: true }) });
  const answer = (await response.json()) as { ok: boolean; drawing?: Drawing; message?: string };
  console.log(answer.ok ? `${answer.drawing!.length} shapes` : `NONE (${answer.message})`, "|", text);
  if (answer.ok) saved[drawKey(text)] = answer.drawing!;
}
writeFileSync(file, `${JSON.stringify(saved)}\n`);
console.log(`saved ${Object.keys(saved).length} drawings`);
