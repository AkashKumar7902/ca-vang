// Drives the local app in the machine's own Chrome and saves screenshots.
//   npx tsx scripts/look/drive.mts <scenario> [--phone] [--base http://localhost:3457] [--out dir]
// A scenario is a function in scripts/look/scenarios.mts. Used for looking at
// every screen after a change, not for tests. Without --out they go to .look/, which git ignores.
import { chromium, type Page } from "playwright-core";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { scenarios } from "./scenarios.mts";

const args = process.argv.slice(2);
const flag = (name: string, fallback: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const name = args[0];
const phone = args.includes("--phone");
const base = flag("--base", "http://localhost:3457");
const out = flag("--out", path.resolve(import.meta.dirname, "../../.look"));
const lang = flag("--lang", "vi");

if (!name || !scenarios[name]) {
  console.error(`scenario? one of: ${Object.keys(scenarios).join(", ")}`);
  process.exit(2);
}
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? "/opt/google/chrome/chrome",
  headless: true,
  args: ["--use-angle=gl-egl", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
});
const context = await browser.newContext({
  viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
  deviceScaleFactor: phone ? 2 : 1,
  isMobile: phone,
  hasTouch: phone,
  locale: lang === "vi" ? "vi-VN" : "en-US",
});
const page = await context.newPage();
page.on("console", (m) => {
  if (m.type() === "error") console.log("[console.error]", m.text().slice(0, Number(process.env.ERRLEN ?? 300)));
});
page.on("pageerror", (e) => console.log("[pageerror]", e.message.slice(0, Number(process.env.ERRLEN ?? 300))));

let n = 0;
const shot = async (label: string, target: Page = page) => {
  const file = `${out}/${name}${phone ? "-phone" : ""}-${String(++n).padStart(2, "0")}-${label}.png`;
  await target.screenshot({ path: file });
  console.log(file);
};

try {
  await scenarios[name]({ page, context, base, shot, phone });
} finally {
  await browser.close();
}
