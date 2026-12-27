// Takes the first picture again (still-wide.jpg, still-tall.jpg) whenever the car, the street or the people change:
// node src/app/dev/junction/still.mjs, with the dev server on port 3460.
import { createRequire } from "node:module"; import { writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const b = await chromium.launch({ executablePath: "/opt/google/chrome/chrome", headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl-egl"] });
for (const [n, w, h, s] of [["wide", 1366, 768, 1], ["tall", 390, 844, 2]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: s }); await p.goto("http://localhost:3460/dev/junction"); await p.waitForFunction(() => window.world, null, { timeout: 60000 });
  const url = await p.evaluate(([w, h]) => window.world.picture(w, h), [w, h]); writeFileSync(new URL(`../../../components/drive/world/still-${n}.jpg`, import.meta.url), Buffer.from(url.split(",")[1], "base64")); console.log(n, Math.round(url.length * 0.75 / 1024), "KB"); await p.close(); }
await b.close();
