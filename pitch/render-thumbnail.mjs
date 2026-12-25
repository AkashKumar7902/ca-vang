// Renders the Devpost thumbnail: pitch/thumbnail.html to pitch/thumbnail.png at 1500 by 1000 (3:2).
//   nice -n 15 node pitch/render-thumbnail.mjs
//   nice -n 15 node pitch/render-thumbnail.mjs --small /tmp/thumb-300.png      also the gallery size, 300 by 200
//   nice -n 15 node pitch/render-thumbnail.mjs --in draft.html --out draft.png  a draft instead of the real one
// The small picture is the big PNG shown by Chrome in a 300 by 200 box, which is what the gallery does to it.
import { chromium } from "playwright-core";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const here = import.meta.dirname;
const arg = (name) => {
  const at = process.argv.indexOf(name);
  return at >= 0 ? process.argv[at + 1] : undefined;
};
const input = path.resolve(arg("--in") ?? path.join(here, "thumbnail.html"));
const output = path.resolve(arg("--out") ?? path.join(here, "thumbnail.png"));
const small = arg("--small") ? path.resolve(arg("--small")) : undefined;
const WIDTH = 1500;
const HEIGHT = 1000;

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/opt/google/chrome/chrome", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(input).href, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);

  // The picture is nothing without its two typefaces: stop if either did not arrive.
  // (Google serves each in several pieces; only the pieces the page's letters need are fetched.)
  const fonts = await page.evaluate(() => {
    const loaded = [...document.fonts].filter((face) => face.status === "loaded").map((face) => face.family.replace(/["']/g, ""));
    return { "Patrick Hand": loaded.includes("Patrick Hand"), "Be Vietnam Pro": loaded.includes("Be Vietnam Pro") };
  });
  const missing = Object.keys(fonts).filter((name) => !fonts[name]);
  if (missing.length) throw new Error("typeface not loaded: " + missing.join(", "));

  // Anything marked data-keep that leaves the picture, or the page scrolling, is a layout fault.
  const faults = await page.evaluate(([w, h]) => {
    const out = [];
    const root = document.documentElement;
    if (root.scrollWidth > w || root.scrollHeight > h) out.push("page is " + root.scrollWidth + " by " + root.scrollHeight);
    for (const el of document.querySelectorAll("[data-keep]")) {
      const r = el.getBoundingClientRect();
      if (r.left < 0 || r.top < 0 || r.right > w || r.bottom > h) {
        out.push((el.dataset.keep || el.tagName) + " leaves the picture: " + [r.left, r.top, r.right, r.bottom].map(Math.round).join(" "));
      }
    }
    return out;
  }, [WIDTH, HEIGHT]);
  for (const fault of faults) console.log("FAULT: " + fault);

  await page.screenshot({ path: output, type: "png", clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT } });
  await page.close();

  if (small) {
    const view = await browser.newPage({ viewport: { width: 300, height: 200 }, deviceScaleFactor: 1 });
    const data = "data:image/png;base64," + readFileSync(output).toString("base64");
    await view.setContent('<body style="margin:0"><img src="' + data + '" style="display:block;width:300px;height:200px">');
    await view.waitForFunction(() => document.images[0].complete && document.images[0].naturalWidth > 0);
    await view.screenshot({ path: small, type: "png" });
    await view.close();
    console.log(small + "  300 by 200");
  }

  const bytes = statSync(output).size;
  console.log(output + "  " + WIDTH + " by " + HEIGHT + "  " + bytes + " bytes (" + (bytes / 1048576).toFixed(2) + " MB; Devpost allows 5 MB)");
} finally {
  await browser.close();
}
