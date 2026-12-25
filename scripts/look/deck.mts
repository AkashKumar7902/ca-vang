// Renders the pitch deck: one PNG per slide for checking, and the PDF, with a copy in public/
// so that the site serves the deck at /deck.pdf.
//   npx tsx scripts/look/deck.mts [--png-only] [--preview DIR]
import { chromium } from "playwright-core";
import { copyFileSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../../pitch");
const at = process.argv.indexOf("--preview");
const preview = at >= 0 ? process.argv[at + 1] : path.join(root, ".preview");
mkdirSync(preview, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/opt/google/chrome/chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto("file://" + root + "/deck.html");
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(800);

const slides = await page.$$(".slide");
for (const [i, slide] of slides.entries()) {
  // Anything that sticks out of its slide, or runs into the footer, is a layout fault.
  const overflow = await slide.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const foot = el.querySelector(".foot")?.getBoundingClientRect();
    let worst = 0;
    for (const child of el.querySelectorAll("*")) {
      if (child.closest(".foot") || child.closest("svg") || child.closest(".crop")) continue;
      const r = child.getBoundingClientRect();
      if (r.width === 0) continue;
      worst = Math.max(worst, r.bottom - (foot ? foot.top : box.bottom), r.right - box.right);
    }
    return Math.round(worst);
  });
  const name = "slide-" + String(i + 1).padStart(2, "0") + ".png";
  await slide.screenshot({ path: path.join(preview, name) });
  console.log("slide " + (i + 1) + ": " + (overflow > 0 ? "OVERFLOWS by " + overflow + "px" : "fits"));
}
if (!process.argv.includes("--png-only")) {
  const pdf = path.join(root, "ca-vang-deck.pdf");
  await page.pdf({ path: pdf, width: "1280px", height: "720px", printBackground: true, margin: { top: "0", right: "0", bottom: "0", left: "0" } });
  const served = path.join(root, "../public/deck.pdf");
  mkdirSync(path.dirname(served), { recursive: true });
  copyFileSync(pdf, served);
  console.log(`${pdf}\n${served}: ${(statSync(served).size / 1e6).toFixed(1)} MB`);
}
await browser.close();
