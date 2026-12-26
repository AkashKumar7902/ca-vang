// Renders the link preview picture: public/og.png, 1200 by 630, from the contest card (pitch/thumbnail.html).
//   nice -n 15 node pitch/render-og.mjs
//   nice -n 15 node pitch/render-og.mjs --small /tmp/og-600.png      also the size a chat app shows, 600 by 315
//   nice -n 15 node pitch/render-og.mjs --out draft.png              a draft instead of the real one
// The card is 3:2 and a link preview is wider, so it is not cropped: the same drawing is laid out again
// on a shorter sheet (the overrides below) and photographed at four fifths of that size.
import { chromium } from "playwright-core";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const here = import.meta.dirname;
const arg = (name) => {
  const at = process.argv.indexOf(name);
  return at >= 0 ? process.argv[at + 1] : undefined;
};
const input = path.join(here, "thumbnail.html");
const output = path.resolve(arg("--out") ?? path.join(here, "..", "public", "og.png"));
const small = arg("--small") ? path.resolve(arg("--small")) : undefined;
const SCALE = 0.8;
const WIDTH = 1500; // the sheet the card is drawn on: 1500 by 787.5 is 1200 by 630
const HEIGHT = 630 / SCALE;
const MAX_BYTES = 400_000;

const WIDE = `
  html, body, .pic { height: ${HEIGHT}px; }
  .name { top: 30px; }
  .vi { top: 112px; }
  .say { top: 170px; font-size: 104px; }
  .paper { left: 684px; top: -134px; width: 824px; height: 1099px; }
  .arrow { left: 500px; top: 462px; width: 120px; height: 104px; }
  .fish { left: 374px; top: 538px; width: 328px; }
`;

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/opt/google/chrome/chrome", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: Math.ceil(HEIGHT) }, deviceScaleFactor: SCALE });
  await page.goto(pathToFileURL(input).href, { waitUntil: "networkidle" });
  await page.addStyleTag({ content: WIDE });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);

  // The picture is nothing without its two typefaces: stop if either did not arrive.
  const loaded = await page.evaluate(() =>
    [...document.fonts].filter((face) => face.status === "loaded").map((face) => face.family.replace(/["']/g, "")),
  );
  const missing = ["Patrick Hand", "Be Vietnam Pro"].filter((name) => !loaded.includes(name));
  if (missing.length) throw new Error("typeface not loaded: " + missing.join(", "));

  // Everything marked data-keep and the child's words must be inside the picture.
  // (The score is not checked: its boxes are far larger than what is drawn. Look at the picture.)
  const faults = await page.evaluate(
    ([w, h]) =>
      [...document.querySelectorAll("[data-keep], .paper text:not([text-anchor])")].flatMap((el) => {
        const r = el.getBoundingClientRect();
        if (r.left >= 0 && r.top >= 0 && r.right <= w && r.bottom <= h) return [];
        const name = el.dataset.keep || el.textContent.trim() || el.tagName;
        return [name + " leaves the picture: " + [r.left, r.top, r.right, r.bottom].map(Math.round).join(" ")];
      }),
    [WIDTH, HEIGHT],
  );
  for (const fault of faults) console.log("FAULT: " + fault);

  await page.screenshot({ path: output, type: "png", clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT } });
  await page.close();

  if (small) {
    const view = await browser.newPage({ viewport: { width: 600, height: 315 }, deviceScaleFactor: 1 });
    const data = "data:image/png;base64," + readFileSync(output).toString("base64");
    await view.setContent('<body style="margin:0"><img src="' + data + '" style="display:block;width:600px;height:315px">');
    await view.waitForFunction(() => document.images[0].complete && document.images[0].naturalWidth > 0);
    await view.screenshot({ path: small, type: "png" });
    await view.close();
    console.log(small + "  600 by 315");
  }

  // Width and height as the PNG itself states them.
  const header = readFileSync(output);
  const bytes = statSync(output).size;
  console.log(output + "  " + header.readUInt32BE(16) + " by " + header.readUInt32BE(20) + "  " + bytes + " bytes");
  if (bytes >= MAX_BYTES) throw new Error("the picture must be under " + MAX_BYTES + " bytes");
} finally {
  await browser.close();
}
