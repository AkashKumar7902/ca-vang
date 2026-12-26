// Presses the product's microphone button and lets a machine voice (espeak-ng) speak to it.
// No person speaks here. What was done and what came out: evals/voice/README.md.
//   nice -n 15 npx tsx scripts/voice/machine-voice.mts vi|en
// Needs Linux with Google Chrome and ffmpeg, a running server with the model key, and the internet:
// Chrome sends the sound to Google. Opens up to 4 recognition sessions (more if Chrome restarts one).
// Writes evals/voice/result-vi.json or result-en.json.
//
// Chrome's own switch for a sound file as microphone (--use-file-for-fake-audio-capture) feeds
// getUserMedia only. Speech recognition ignores it and opens the computer's default input. So this
// Chrome gets an ALSA input that reads a named pipe, and the pipe is filled at the speed of speech.
// PULSE_SERVER points nowhere, for this Chrome only, so that no real microphone can be opened.
import { chromium, type Page } from "playwright-core";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const RUNS = {
  vi: {
    lesson: "NUOC-1001",
    voice: "espeak-ng -v vi -s 130",
    said: [
      "nước ở sông ở biển á trời nắng nóng thì nó bay hơi lên trời",
      "mấy hạt nước trong mây nó to lên nặng quá thì rớt xuống thành mưa",
      "nước mưa thì chảy ra sông ra biển á còn một ít thì thấm xuống đất",
      "rồi mây là khói bay lên tụ lại đó",
    ],
  },
  en: {
    lesson: "PLANT-1002",
    voice: "espeak-ng -v en-us -s 140",
    said: [
      "Plants make their own food.",
      "The green part of the leaf catches energy from sunlight.",
      "The roots take in water from the soil, and it goes up the stem to the leaves.",
      "The plant breathes out oxygen, and people breathe it in.",
    ],
  },
};
const which = process.argv[2];
if (which !== "vi" && which !== "en") throw new Error("say which: vi or en");
const run = RUNS[which];
const BASE = process.env.BASE ?? "http://localhost:3457";
const here = fileURLToPath(new URL("../../evals/voice", import.meta.url));

const dir = mkdtempSync(join(tmpdir(), "machine-voice-"));
const pipe = join(dir, "mic.fifo");
const clip = join(dir, "clip.raw");
execFileSync("mkfifo", [pipe]);
writeFileSync(
  join(dir, "asound.conf"),
  `</usr/share/alsa/alsa.conf>\npcm.feed { type file slave.pcm { type null } file "/dev/null" infile "${pipe}" format "raw" }\n`,
);
/** 100 ms of 48 kHz stereo 16-bit, which is what the recogniser reads at a time. Smaller pieces arrive with gaps. */
const PIECE = 4800 * 4;
// Its own process, because opening a pipe waits for the reader. Each time Chrome opens the microphone
// it gets the clip once, then silence.
const feeder = spawn(
  process.execPath,
  [
    "-e",
    `const fs = require("fs"); const [pipe, clip] = process.argv.slice(1); const n = ${PIECE};
     const nap = (ms) => ms > 0 && Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
     for (;;) {
       const fd = fs.openSync(pipe, "w");
       const sound = fs.readFileSync(clip); fs.writeFileSync(clip, "");
       const t0 = performance.now();
       try { for (let i = 0; ; i++) { const b = Buffer.alloc(n); b.set(sound.subarray(i * n, (i + 1) * n)); fs.writeSync(fd, b); nap(t0 + (i + 1) * 100 - performance.now()); } }
       catch (e) { if (e.code !== "EPIPE") throw e; }
       fs.closeSync(fd); nap(50);
     }`,
    pipe,
    clip,
  ],
  { stdio: ["ignore", "ignore", "inherit"] },
);

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? "/opt/google/chrome/chrome",
  headless: true,
  args: ["--alsa-input-device=feed"],
  env: { ...process.env, ALSA_CONFIG_PATH: join(dir, "asound.conf"), PULSE_SERVER: "unix:/nonexistent" },
});

/** A string, not a function: it runs in the page before the product does, and only listens. */
const LISTEN_IN = `(() => {
  const proto = webkitSpeechRecognition.prototype, start = proto.start; let n = 0;
  proto.start = function () {
    const id = ++n, t0 = performance.now();
    const log = (what) => console.log("[mic]" + JSON.stringify({ session: id, ms: Math.round(performance.now() - t0), what }));
    log("start() " + this.lang);
    for (const e of ["audiostart", "speechstart", "speechend", "audioend", "nomatch", "end"]) this.addEventListener(e, () => log(e));
    this.addEventListener("error", (e) => log("error " + e.error));
    this.addEventListener("result", (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) log("final: " + e.results[i][0].transcript);
    });
    return start.call(this);
  };
})()`;

interface Heard {
  session: number;
  ms: number;
  what: string;
}

async function open(events: Heard[]): Promise<Page> {
  const context = await browser.newContext({ locale: "en-US", viewport: { width: 1366, height: 768 } });
  await context.grantPermissions(["microphone"], { origin: BASE });
  await context.addInitScript(LISTEN_IN);
  const page = await context.newPage();
  page.on("console", (m) => {
    if (m.text().startsWith("[mic]")) events.push(JSON.parse(m.text().slice(5)) as Heard);
  });
  await page.goto(`${BASE}/teach/${run.lesson}`);
  await page.fill("#cv-name", "Machine voice");
  await page.keyboard.press("Enter");
  await page.waitForSelector(".cv-mic");
  await page.waitForTimeout(1000);
  return page;
}

const chalk = (page: Page) => page.locator(".cv-chalk__line:not(.cv-chalk__line--heard)").allInnerTexts();
const fish = (page: Page) => page.innerText(".cv-bubble");

/** Waits for the goldfish to have read everything sent so far. */
async function answered(page: Page, before: string) {
  await page.waitForFunction((b) => (document.querySelector(".cv-bubble") as HTMLElement).innerText !== b, before, { timeout: 40_000 }).catch(() => {});
  await page.waitForTimeout(1000);
}

async function quiz(page: Page) {
  const button = page.locator(".cv-btn--quiz");
  if (await button.isDisabled()) return null; // it was taught nothing
  await button.click();
  await page.waitForSelector(".cv-paper__rows > li", { timeout: 60_000 });
  await page.waitForTimeout(8000); // the red pen
  return (await page.locator(".cv-paper__rows > li").allInnerTexts()).map((r) => r.replace(/\s+/g, " ").trim());
}

try {
  const events: Heard[] = [];
  const page = await open(events);
  const spoken: { said: string; heard: string[]; goldfish: string; events: Heard[] }[] = [];
  for (const [i, said] of run.said.entries()) {
    const wav = join(here, `${which}-${i + 1}.wav`);
    execFileSync("ffmpeg", ["-v", "error", "-threads", "4", "-y", "-i", wav, "-ar", "48000", "-ac", "2", "-f", "s16le", clip]);
    const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", wav]));
    const [linesBefore, eventsBefore, fishBefore] = [(await chalk(page)).length, events.length, await fish(page)];
    await page.click(".cv-mic"); // on
    await page.waitForTimeout(seconds * 1000 + 2500);
    if ((await page.getAttribute(".cv-mic", "aria-pressed")) === "true") await page.click(".cv-mic"); // off
    await page.waitForTimeout(2500);
    const heard = (await chalk(page)).slice(linesBefore);
    if (heard.length > 0) await answered(page, fishBefore);
    const turn = { said, heard, goldfish: heard.length > 0 ? await fish(page) : "", events: events.slice(eventsBefore) };
    spoken.push(turn);
    console.log(`said:  ${said}\nheard: ${heard.join(" / ") || "(nothing)"}\nfish:  ${turn.goldfish || "(silent)"}\n`);
  }
  const spokenPaper = await quiz(page);

  // The same sentences typed, by a new pupil in a new browser profile.
  const typed: { said: string; goldfish: string }[] = [];
  let typedPaper: string[] | null = null;
  if (spokenPaper) {
    const other = await open([]);
    for (const said of run.said) {
      const before = await fish(other);
      await other.fill("#cv-typed", said);
      await other.keyboard.press("Enter");
      await answered(other, before);
      typed.push({ said, goldfish: await fish(other) });
    }
    typedPaper = await quiz(other);
  }
  const result = {
    note: "A machine voice, not a person.",
    at: new Date().toISOString(),
    lesson: run.lesson,
    voice: run.voice,
    chrome: browser.version(),
    sessions: events.filter((e) => e.what.startsWith("start()")).length,
    spoken,
    spokenPaper,
    typed,
    typedPaper,
  };
  writeFileSync(join(here, `result-${which}.json`), `${JSON.stringify(result, null, 2)}\n`);
  console.log("sessions:", result.sessions, "\nspoken paper:", spokenPaper, "\ntyped paper:", typedPaper);
} finally {
  await browser.close();
  feeder.kill();
  rmSync(dir, { recursive: true, force: true });
}
