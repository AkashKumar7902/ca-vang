import { readFileSync } from "node:fs";
import type { Page } from "playwright-core";
import { SAMPLE_LESSONS } from "../../src/lib/samples/lessons.ts";
import type { Stage } from "./scenarios.mts";

// The two teacher screens. Lesson making is answered here in the browser, not by
// the paid model, except in the scenarios whose name starts with "paid".

const TEXT = SAMPLE_LESSONS[0].sourceText;
const LESSON = {
  ...SAMPLE_LESSONS[0],
  id: "NUOC-4821",
  sample: false,
  createdAt: Date.now(),
  keyPoints: SAMPLE_LESSONS[0].keyPoints.map((k, i) => (i === 2 ? { ...k, sourceQuote: "" } : k)),
};

async function answerWith(page: Page, status: number, body: unknown, delay = 0) {
  await page.unroute("**/api/lesson");
  await page.route("**/api/lesson", async (route) => {
    await new Promise((r) => setTimeout(r, delay));
    await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  });
}
const go = (page: Page) => page.click("form button[type=submit]");
const end = (page: Page) => page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

/** Prints anything that makes the page wider than the screen, and any control under 48 px. */
async function measure(page: Page) {
  const found = await page.evaluate(() => ({
    wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    small: [...document.querySelectorAll("main :is(button, a, summary, textarea, input:not([type=radio])), main label:has([type=radio])")]
      .filter((e) => (e as HTMLElement).offsetParent && e.getBoundingClientRect().height < 47.5)
      .map((e) => `${e.tagName} ${e.textContent?.slice(0, 30)} ${Math.round(e.getBoundingClientRect().height)}`),
  }));
  console.log("measured", JSON.stringify(found));
}

export const scenarios: Record<string, (stage: Stage) => Promise<void>> = {
  async make({ page, base, shot }) {
    await page.goto(`${base}/make`);
    await page.waitForTimeout(900);
    await shot("form");
    await measure(page);
    await page.fill("#cv-text", TEXT);
    for (const code of ["no_key", "rate_limited", "daily_cap", "too_long", "model_refused", "model_failed", "bad_request"]) {
      await answerWith(page, 500, { ok: false, code, message: "x" });
      await go(page);
      console.log(code, "→", await page.innerText(".cv-mk__error"));
    }
    await end(page);
    await shot("error");
    await answerWith(page, 200, { ok: true, lesson: LESSON, teacherKey: "0123456789abcdef" }, 1500);
    await go(page);
    await page.waitForTimeout(800);
    await shot("working");
    await page.waitForSelector(".cv-mk__points");
    await page.waitForTimeout(400);
    await shot("made");
    await measure(page);
    await end(page);
    await page.waitForTimeout(300);
    await shot("made-end");
    await page.click(".cv-mk__links > button");
    await page.waitForTimeout(300);
    await shot("again");
    await measure(page);
    console.log("text kept", (await page.inputValue("#cv-text")) === TEXT);
    await page.reload();
    await page.waitForSelector(".cv-mk__mine li");
    console.log("listed after reload", await page.innerText(".cv-mk__mine li"));
  },

  /** What is sent for a 4000 px photo and for a file that is not a picture. LOOK_PHOTO names the photo. */
  async photo({ page, base, shot }) {
    let sent: Record<string, string> = {};
    await page.route("**/api/lesson", async (route) => {
      sent = route.request().postDataJSON();
      await route.fulfill({ status: 500, contentType: "application/json", body: '{"ok":false,"code":"no_key","message":""}' });
    });
    await page.goto(`${base}/make`);
    await page.waitForTimeout(600);
    await page.fill("#cv-text", TEXT); // must not travel with the photo
    await page.click("text=/Ảnh trang sách|A photo of the page/");
    await page.setInputFiles("#cv-photo", { name: "x.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a picture") });
    await page.waitForTimeout(500);
    await shot("bad");
    await page.setInputFiles("#cv-photo", process.env.LOOK_PHOTO!);
    await page.waitForSelector(".cv-mk__photo");
    await page.waitForTimeout(300);
    await shot("ready");
    await measure(page);
    await go(page);
    await page.waitForSelector(".cv-mk__error");
    const jpeg = Buffer.from(sent.imageBase64, "base64");
    console.log("sent", Object.keys(sent).join(), sent.imageMediaType, `${jpeg.length} bytes, starts ${jpeg.subarray(0, 3).toString("hex")}`);
    await page.click("text=/Chỉ tên bài|Just a topic/");
    await page.waitForTimeout(200);
    await shot("topic");
  },

  /** One real call to the model. LOOK_PHOTO set: from the photo; else from the text. */
  async paid({ page, base, shot }) {
    await page.goto(`${base}/make`);
    await page.waitForTimeout(900);
    if (process.env.LOOK_PHOTO) {
      await page.click("text=/Ảnh trang sách|A photo of the page/");
      await page.setInputFiles("#cv-photo", process.env.LOOK_PHOTO);
      await page.waitForSelector(".cv-mk__photo");
    } else await page.fill("#cv-text", readFileSync(process.env.LOOK_TEXT!, "utf8"));
    const start = Date.now();
    await go(page);
    await page.waitForSelector(".cv-mk__points, .cv-mk__error", { timeout: 120_000 });
    console.log("seconds", (Date.now() - start) / 1000);
    await page.waitForTimeout(400);
    await shot("made");
    if (await page.$(".cv-mk__error")) return;
    console.log(await page.innerText(".cv-mk__lesson"));
    const board = await page.getAttribute(".cv-mk__private a", "href");
    console.log("board", board);
    await page.goto(base + board);
    await page.waitForSelector(".cv-bd");
    await page.waitForTimeout(400);
    await shot("empty-board");
    await measure(page);
  },

  async board({ page, base, shot }) {
    await page.goto(`${base}/board/NUOC-1001?key=sample`);
    await page.waitForSelector(".cv-bd, .cv-bd__problem", { timeout: 30_000 });
    await page.waitForTimeout(500);
    await shot("sample");
    await page.goto(`${base}/dev/board`);
    await page.waitForSelector(".cv-bd");
    await page.waitForTimeout(500);
    await page.evaluate(() => document.querySelector(".cv-bd")!.scrollIntoView());
    await shot("dev");
    await measure(page);
    await page.click(".cv-bd__grid > summary");
    await page.evaluate(() => document.querySelector(".cv-bd__grid")!.scrollIntoView());
    await page.evaluate(() => document.querySelector(".cv-bd__scroll")!.scrollBy(180, 0));
    await page.waitForTimeout(300);
    await shot("grid");
    const saved = page.waitForEvent("download");
    await page.click('header button:has-text("CSV")');
    const file = await saved;
    console.log(file.suggestedFilename(), readFileSync((await file.path())!, "utf8").split("\r\n").slice(0, 3));
    await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    await shot("open");
  },

  async problems({ page, base, shot }) {
    await page.goto(`${base}/board/NUOC-1001?key=wrong`);
    await page.waitForSelector(".cv-bd__problem");
    await shot("wrong-key");
    await page.route("**/api/board/**", (route) => route.abort());
    await page.goto(`${base}/board/NUOC-1001?key=sample`);
    await page.waitForSelector(".cv-bd__problem");
    await shot("offline");
    await page.unroute("**/api/board/**");
    await page.click(".cv-bd__problem button");
    await page.waitForSelector(".cv-bd");
    console.log("retry opened the board");
  },
};
