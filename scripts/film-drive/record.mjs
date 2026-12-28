// Records one take of "Cá Vàng học lái" from the public address, in headless Chrome.
//   nice -n 10 node scripts/film-drive/record.mjs [--base https://ca-vang.vercel.app] [--only amber,red_right] [--no-test]
//
// The recorder changes nothing the product says or does: it types, presses, and writes down when things
// happened (marks.json). The pictures are the browser's own screencast, every one kept with its time while the
// camera is on (it is off between a junction's first ticket and the next junction, which the film never shows);
// the sound is the product's own, taken where its code hands it to the loudspeaker (no microphone, no file).
// Output: film/drive-takes/<name>/ {page/*.jpg, marks.json, sound.webm}
import { chromium } from "playwright-core";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { BASE, LESSONS, WINDOW } from "./script.mjs";

const args = process.argv.slice(2);
const flag = (name, values = 1) => {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args.splice(i, values + 1).at(-1);
};
const base = (flag("--base") ?? BASE).replace(/\/$/, "");
const only = flag("--only")?.split(",");
const noTest = flag("--no-test", 0) !== undefined;
const name = flag("--name") ?? "drive";
const film = fileURLToPath(new URL("../../film", import.meta.url));
const dir = `${film}/drive-takes/${name}`;
rmSync(dir, { recursive: true, force: true });
mkdirSync(`${dir}/page`, { recursive: true });

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const now = () => Date.now() / 1000;

const browser = await chromium.launch({
  executablePath: "/opt/google/chrome/chrome",
  // The last two: the product's sound runs without a click having to wake it, and none of it reaches this laptop's loudspeaker.
  // The first of the last three: without it the screencast has the page's 960 by 540, whatever the scale the page is drawn at.
  args: ["--use-angle=gl-egl", "--ignore-gpu-blocklist", "--enable-gpu", `--force-device-scale-factor=${WINDOW.scale}`, "--autoplay-policy=no-user-gesture-required", "--mute-audio"],
});
const context = await browser.newContext({ viewport: { width: WINDOW.width, height: WINDOW.height }, deviceScaleFactor: WINDOW.scale, locale: "en-US" });

// The product's sound, taken at the last node before the loudspeaker.
await context.addInitScript(() => {
  const connect = AudioNode.prototype.connect;
  const taps = new WeakMap();
  window.__sound = { chunks: [], startedAt: null, recorder: null };
  AudioNode.prototype.connect = function (target, ...rest) {
    if (target instanceof AudioDestinationNode) {
      let tap = taps.get(target.context);
      if (!tap) {
        tap = target.context.createMediaStreamDestination();
        taps.set(target.context, tap);
        const recorder = new MediaRecorder(tap.stream, { mimeType: "audio/webm;codecs=opus", audioBitsPerSecond: 256000 });
        recorder.ondataavailable = (e) => e.data.size && window.__sound.chunks.push(e.data);
        recorder.onstart = () => (window.__sound.startedAt = Date.now() / 1000);
        recorder.start(1000);
        window.__sound.recorder = recorder;
      }
      connect.call(this, tap);
    }
    return connect.call(this, target, ...rest);
  };
});

const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));

// ---------- marks ----------

let from = 0;
const events = [];
const mark = (what, at = now()) => {
  events.push({ t: +(at - from).toFixed(3), what });
  console.log(`${(at - from).toFixed(2).padStart(8)}  ${what}`);
};
let state = "";
const waiters = [];
await page.exposeBinding("__state", (_source, value, at) => {
  state = value;
  if (from) mark(`state ${value}`, at);
  for (const w of [...waiters]) if (w.ok(value)) (waiters.splice(waiters.indexOf(w), 1), w.done(value));
});
await context.addInitScript(() => {
  let last = "";
  const look = () => {
    const root = document.querySelector(".dr");
    const value = root ? `${root.getAttribute("data-state")}` : "";
    if (value && value !== last) window.__state((last = value), Date.now() / 1000);
  };
  new MutationObserver(look).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-state"] });
});
const until = (ok, seconds = 60) =>
  ok(state)
    ? Promise.resolve(state)
    : new Promise((done, fail) => {
        const w = { ok, done };
        waiters.push(w);
        setTimeout(() => waiters.includes(w) && fail(new Error(`still "${state}" after ${seconds} s`)), seconds * 1000);
      });

// ---------- the camera ----------

const frames = [];
const writes = [];
/** Pictures are kept only while this is true: the stretches the film never shows would fill the disk. */
let filming = true;
const film_ = (on) => ((filming = on), mark(on ? "camera on" : "camera off"));
const cdp = await context.newCDPSession(page);
cdp.on("Page.screencastFrame", (frame) => {
  void cdp.send("Page.screencastFrameAck", { sessionId: frame.sessionId }).catch(() => {});
  if (!from || !filming) return;
  const file = `page/${String(frames.length + 1).padStart(6, "0")}.jpg`;
  frames.push({ file, t: +(frame.metadata.timestamp - from).toFixed(4) });
  writes.push(writeFile(`${dir}/${file}`, Buffer.from(frame.data, "base64")));
});

// ---------- the take ----------

const text = async (selector) => (await page.locator(selector).first().innerText({ timeout: 300 }).catch(() => "")).replace(/\s+/g, " ").trim();

async function say(id, words) {
  if (!(await page.locator("input.dr-field").count())) await page.getByRole("button", { name: "Type it" }).click();
  const field = page.locator("input.dr-field");
  await field.waitFor();
  await sleep(350);
  mark(`${id} typing`);
  await field.pressSequentially(words, { delay: 52 });
  mark(`${id} typed`);
  await sleep(650);
  await field.press("Enter");
  mark(`${id} sent`);
  await until((s) => s === "ride", 45);
  mark(`${id} ride`);
  const end = await until((s) => ["ticket", "pass", "waiting"].includes(s), 45);
  mark(`${id} ${end}`);
  return end;
}


/** Stops the product's sound recording and writes it down. Called before the page is left. */
let soundAt = null;
async function keepSound() {
  const sound = await page
    .evaluate(async () => {
      const s = window.__sound;
      if (!s?.recorder) return null;
      if (s.recorder.state !== "inactive") {
        await new Promise((done) => {
          s.recorder.onstop = done;
          s.recorder.stop();
        });
      }
      const bytes = new Uint8Array(await new Blob(s.chunks).arrayBuffer());
      let binary = "";
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return { startedAt: s.startedAt, base64: btoa(binary) };
    })
    .catch((e) => (console.log("no sound:", e.message), null));
  if (!sound?.base64) return console.log("no sound was recorded");
  writeFileSync(`${dir}/sound.webm`, Buffer.from(sound.base64, "base64"));
  soundAt = +(sound.startedAt - from).toFixed(3);
  mark(`sound kept, began at ${soundAt}`);
}

const results = {};
await page.goto(`${base}/?rung=3`, { waitUntil: "load", timeout: 60000 });
await until((s) => s === "waiting", 60);
await sleep(2500);
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
from = now();
mark("start");
await sleep(1200);

const lessons = LESSONS.filter((l) => !only || only.includes(l.scene));
for (const [i, lesson] of lessons.entries()) {
  const { scene } = lesson;
  mark(`${scene} asks: ${await text(".dr-say")}`);
  const first = await say(`${scene}.wrong`, lesson.wrong);
  await sleep(1400);
  results[`${scene}.wrong`] = { end: first, slip: await text(".dr-slip"), fish: await text(".dr-say") };
  if (first === "ticket") {
    await sleep(2600);
    if (scene === "amber") {
      await page.getByRole("button", { name: "Why?" }).click();
      mark(`${scene}.wrong why`);
      await sleep(900);
      results[`${scene}.wrong`].back = await text(".dr-slip");
      await sleep(3600);
    }
    await page.locator(".dr-slip .cv-btn--go").click();
    mark(`${scene}.wrong again`);
    await until((s) => s === "waiting", 30);
    mark(`${scene} asks again`);
    await sleep(900);
  }
  if (first === "waiting") await sleep(2600); // its question stands
  // After the first junction the film shows only the first sentence of each and what came of it.
  if (scene !== "amber" && !only) film_(false);
  if (first !== (lesson.first ?? "ticket")) console.log(`NOT AS PLANNED: ${scene}.wrong ended in ${first}`);
  const second = await say(`${scene}.right`, lesson.right);
  await sleep(1200);
  results[`${scene}.right`] = { end: second, slip: await text(".dr-slip"), fish: await text(".dr-say") };
  await sleep(1300);
  if (second !== "pass") break;
  if (i < lessons.length - 1) {
    await until((s) => s === "waiting", 45);
    if (!filming) film_(true);
    mark(`${lessons[i + 1].scene} arrived`);
    await sleep(1300);
  }
}

if (!noTest && !only) {
  // The test starts by itself or by its button.
  for (let n = 0; n < 40 && !["boarding", "exam", "sheet"].includes(state); n++) {
    const button = page.getByRole("button", { name: "Mock test", exact: true });
    if (await button.count()) {
      if (!filming) film_(true);
      mark("test button seen");
      await sleep(1500);
      await button.first().click();
      mark("test pressed");
      await until((s) => ["boarding", "exam"].includes(s), 20);
      break;
    }
    await sleep(500);
  }
  await until((s) => s === "sheet", 240);
  mark("sheet");
  await sleep(1800);
  results.sheet = await text(".dr-over");
  await sleep(4500);
  mark("sheet read");
  const school = page.getByRole("link", { name: "Driving school" });
  if (await school.count()) {
    await keepSound();
    await school.first().click();
    mark("school pressed");
    await page.waitForURL(/\/board\//, { timeout: 30000 });
    mark("school url");
    await page.waitForLoadState("networkidle").catch(() => {});
    await sleep(1500);
    mark("school shown");
    results.school = (await text("main")).slice(0, 1500);
    await sleep(4500);
    // Down the page slowly, as a reader would.
    const tall = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    mark(`school scroll ${tall}`);
    await page.evaluate(
      (to) =>
        new Promise((done) => {
          const began = performance.now();
          const lasts = Math.min(9000, Math.max(2500, to * 6));
          const step = (t) => {
            const k = Math.min(1, (t - began) / lasts);
            scrollTo(0, to * (0.5 - 0.5 * Math.cos(Math.PI * k)));
            if (k < 1) requestAnimationFrame(step);
            else done();
          };
          requestAnimationFrame(step);
        }),
      Math.min(tall, 1400),
    );
    mark("school scrolled");
    await sleep(3000);
  }
}
mark("end");

await cdp.send("Page.stopScreencast").catch(() => {});
await Promise.all(writes);
if (!soundAt) await keepSound();

const gaps = frames.slice(1).map((f, i) => f.t - frames[i].t).sort((a, b) => a - b);
const smooth = {
  frames: frames.length,
  seconds: +(frames.at(-1).t - frames[0].t).toFixed(2),
  medianGapMs: +(gaps[gaps.length >> 1] * 1000).toFixed(1),
  p95GapMs: +(gaps[Math.floor(gaps.length * 0.95)] * 1000).toFixed(1),
  over50Ms: gaps.filter((g) => g > 0.05).length,
};
writeFileSync(`${dir}/marks.json`, JSON.stringify({ base, window: WINDOW, recorded: new Date().toISOString(), events, results, smooth, soundAt, errors, frames }));
console.log(JSON.stringify(results, null, 1));
console.log(JSON.stringify(smooth), "errors:", errors.length);
await browser.close();

// Something in the page session keeps node waiting after the browser has gone.
process.exit(0);
