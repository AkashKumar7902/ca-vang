// Records the take "school": the driving school's class board with its sample class, held still so that the
// page's own label "Sample class: made-up pupils" stays in the picture. No 3D, no model call.
//   nice -n 10 node scripts/film-drive/record-board.mjs [--base https://ca-vang.vercel.app] [--path /board/LAI-1005?key=sample] [--name school] [--layout 1200] [--down 0]
// --down N reads the page N pixels down instead of holding it still; the label leaves the picture after about 80.
// The take is refused while the board at the public address has no learners on it: an empty board is not filmed.
// Output: film/drive-takes/<name>/ {page/*.jpg, marks.json}
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { BASE, WINDOW } from "./script.mjs";

const arg = (name, otherwise) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : otherwise);
const base = arg("--base", BASE).replace(/\/$/, "");
const path = arg("--path", "/board/LAI-1005?key=sample");
const dir = `${fileURLToPath(new URL("../../film", import.meta.url))}/drive-takes/${arg("--name", "school")}`;
rmSync(dir, { recursive: true, force: true });
mkdirSync(`${dir}/page`, { recursive: true });
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const now = () => Date.now() / 1000;

/** The page is laid out this wide (the street's window is 960), so that two rules of the board fit; the pictures stay as large as the street's. */
const layout = Number(arg("--layout", 1200));
const scale = (WINDOW.width * WINDOW.scale) / layout;
const browser = await chromium.launch({ executablePath: "/opt/google/chrome/chrome", args: ["--use-angle=gl-egl", "--ignore-gpu-blocklist", "--enable-gpu", `--force-device-scale-factor=${scale}`, "--mute-audio"] });
/** The window is this much lower than the film; the strip under it is filled with the page's own green, for the film's words. */
const BAND = Math.round((122 * WINDOW.scale) / scale); // the caption's band under the page, in the page's own pixels
const context = await browser.newContext({ viewport: { width: layout, height: Math.round((WINDOW.height * WINDOW.scale) / scale) - BAND }, deviceScaleFactor: scale, locale: "en-US" });
const page = await context.newPage();
await page.goto(`${base}${path}`, { waitUntil: "networkidle", timeout: 60000 });
await page.evaluate(() => document.fonts.ready);
await sleep(1500);
const seen = (await page.locator("body").innerText()).replace(/\s+/g, " ");
if (/\b0 pupils have taught|No pupil has finished yet/.test(seen)) {
  await browser.close();
  rmSync(dir, { recursive: true, force: true });
  throw new Error("the board is empty: nothing to film");
}

let from = 0;
const [frames, writes, events] = [[], [], []];
const mark = (what) => (events.push({ t: +(now() - from).toFixed(3), what }), console.log(events.at(-1).t.toFixed(2).padStart(8), what));
const cdp = await context.newCDPSession(page);
cdp.on("Page.screencastFrame", (frame) => {
  void cdp.send("Page.screencastFrameAck", { sessionId: frame.sessionId }).catch(() => {});
  const file = `page/${String(frames.length + 1).padStart(6, "0")}.jpg`;
  frames.push({ file, t: +(frame.metadata.timestamp - from).toFixed(4) });
  writes.push(writeFile(`${dir}/${file}`, Buffer.from(frame.data, "base64")));
});
from = now();
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080 });
// A still page sends one picture. A pixel that changes keeps them coming, so that the scroll is filmed evenly.
await page.evaluate(() => {
  const dot = document.createElement("i");
  dot.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;opacity:.01;background:#000;z-index:9";
  document.body.append(dot);
  const turn = (t) => ((dot.style.opacity = t % 2 ? ".01" : ".02"), requestAnimationFrame(() => turn(t + 1)));
  turn(0);
});
mark("start");
await sleep(2600);
const tall = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
const to = Math.min(tall, Number(arg("--down", 0)));
mark(`scroll ${to} of ${tall}`);
await page.evaluate(
  (to) =>
    new Promise((done) => {
      const began = performance.now();
      const lasts = 5200;
      const step = (t) => {
        const k = Math.min(1, (t - began) / lasts);
        scrollTo(0, to * (0.5 - 0.5 * Math.cos(Math.PI * k)));
        if (k < 1) requestAnimationFrame(step);
        else done();
      };
      requestAnimationFrame(step);
    }),
  to,
);
mark("scrolled");
await sleep(2600);
mark("end");
await cdp.send("Page.stopScreencast").catch(() => {});
await Promise.all(writes);
const ground = await page.evaluate(() => getComputedStyle(document.body).backgroundColor.match(/\d+/g).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, "0")).join(""));
// Every picture gets the strip under it, so that the take has the film's size.
renameSync(`${dir}/page`, `${dir}/window`);
mkdirSync(`${dir}/page`);
execFileSync("nice", ["-n", "10", "ffmpeg", "-v", "error", "-y", "-start_number", "1", "-i", `${dir}/window/%06d.jpg`, "-vf", `pad=${WINDOW.width * WINDOW.scale}:${WINDOW.height * WINDOW.scale}:0:0:color=0x${ground}`, "-q:v", "1", "-start_number", "1", `${dir}/page/%06d.jpg`], { stdio: "inherit" });
rmSync(`${dir}/window`, { recursive: true });
const text = (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 1200);
const gaps = frames.slice(1).map((f, i) => f.t - frames[i].t).sort((a, b) => a - b);
const smooth = { frames: frames.length, medianGapMs: +(gaps[gaps.length >> 1] * 1000).toFixed(1), p95GapMs: +(gaps[Math.floor(gaps.length * 0.95)] * 1000).toFixed(1), over50Ms: gaps.filter((g) => g > 0.05).length };
writeFileSync(`${dir}/marks.json`, JSON.stringify({ base, window: WINDOW, recorded: new Date().toISOString(), events, results: { board: text }, smooth, soundAt: null, frames }));
console.log(JSON.stringify(smooth));
await browser.close();
