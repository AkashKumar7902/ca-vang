// Drives a live room in the machine's own Chrome: a teacher and two pupils as
// three tabs of ONE browser profile (that is all BroadcastChannel can link).
//   npx tsx scripts/look/room.mts [--base http://localhost:3457] [--out dir] [--lang vi] [--no-model]
// Makes real model calls: about 5 live ones and two quizzes. --no-model stops
// before anyone speaks. For looking at the screens, not a test. Without --out the
// pictures go to .look/room/, which git ignores.
import { chromium, type Page } from "playwright-core";
import { mkdirSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (name: string, fallback: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const base = flag("--base", "http://localhost:3457");
const out = flag("--out", path.resolve(import.meta.dirname, "../../.look/room"));
const lang = flag("--lang", "vi");
const lesson = `${base}/room/NUOC-1001`;
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? "/opt/google/chrome/chrome",
  headless: true,
  args: ["--autoplay-policy=no-user-gesture-required"],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: lang === "vi" ? "vi-VN" : "en-US" });

// A stand-in for the browser's speech recognition, which needs a real microphone:
// window.__hear(text, final) plays the part of a person talking. It checks our
// own wiring only, not recognition.
await context.addInitScript(() => {
  const w = window as unknown as Record<string, unknown>;
  let now: Record<string, ((e?: unknown) => void) | null> | null = null;
  w.SpeechRecognition = w.webkitSpeechRecognition = class {
    start() {
      now = this as unknown as typeof now;
      setTimeout(() => now?.onstart?.(), 0);
    }
    stop() {
      setTimeout(() => (this as unknown as NonNullable<typeof now>).onend?.(), 50);
    }
    abort() {
      this.stop();
    }
  };
  w.__hear = (transcript: string, isFinal: boolean) =>
    now?.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript, confidence: 1 }], { isFinal })] });
});
const hear = (page: Page, text: string, final: boolean) =>
  page.evaluate(([words, end]) => (window as unknown as { __hear(t: string, f: boolean): void }).__hear(words as string, end as boolean), [text, final]);

const calls = { live: 0, audit: 0 };
async function open(who: string, url: string, phone = false): Promise<Page> {
  const page = await context.newPage();
  if (phone) await page.setViewportSize({ width: 390, height: 844 });
  page.on("console", (m) => {
    if (m.type() === "error") console.log(`[${who} console.error]`, m.text().slice(0, 300));
  });
  page.on("pageerror", (e) => console.log(`[${who} pageerror]`, e.message.slice(0, 300)));
  page.on("request", (r) => {
    if (!r.url().endsWith("/api/listen")) return;
    const mode: "live" | "audit" = JSON.parse(r.postData() ?? "{}").mode;
    calls[mode] += 1;
    if (who !== "teacher") console.log(`WRONG: ${who} called the model`);
  });
  await page.goto(url);
  return page;
}

const teacher = await open("teacher", `${lesson}?key=sample&mode=devices&as=t1`);
const minh = await open("minh", `${lesson}?as=p1`, true);
const lan = await open("lan", `${lesson}?as=p2`);
const all = { teacher, minh, lan };

let n = 0;
async function shoot(label: string) {
  n += 1;
  for (const [who, page] of Object.entries(all)) {
    await page.bringToFront(); // hidden tabs do not animate
    await page.waitForTimeout(250);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (wide > 0) console.log(`WRONG: ${who} is ${wide}px too wide at ${label}`);
    const file = `${out}/${String(n).padStart(2, "0")}-${label}-${who}.png`;
    await page.screenshot({ path: file });
    console.log(file);
  }
}

async function enter(page: Page, name: string) {
  await page.bringToFront();
  await page.fill("#cv-name", name);
  await page.keyboard.press("Enter");
}

/** Types a sentence and waits until the goldfish's answer has reached every tab. */
async function say(page: Page, text: string) {
  const before = await teacher.locator(".cv-bubble").innerText();
  await page.bringToFront();
  await page.fill("#cv-typed", text);
  await page.keyboard.press("Enter");
  await teacher.waitForFunction((old) => document.querySelector(".cv-bubble")?.textContent !== old, before, { timeout: 35_000 });
  const bubble = await teacher.locator(".cv-bubble").innerText();
  for (const p of [minh, lan]) {
    await p.waitForFunction((now) => (document.querySelector(".cv-bubble") as HTMLElement | null)?.innerText === now, bubble, { timeout: 5_000 });
  }
  console.log(`said: ${text}\n  fish: ${bubble}`);
}

try {
  await teacher.waitForSelector(".cv-room__lobby");
  await minh.waitForSelector("#cv-name");
  await enter(minh, "Minh");
  await enter(lan, "Lan");
  await teacher.waitForFunction(() => document.querySelectorAll(".cv-room__joined li").length === 2, null, { timeout: 10_000 });
  await shoot("lobby");

  await teacher.bringToFront();
  await teacher.click(".cv-room__lobby .cv-btn--go");
  for (const p of [minh, lan]) await p.waitForSelector("#cv-typed", { timeout: 5_000 });
  await shoot("empty");

  if (!args.includes("--no-model")) {
    await say(minh, "nước ở sông ở biển trời nắng nóng thì nó bay hơi lên trời");
    await shoot("one");
    await say(lan, "mây là khói bay lên");
    await say(minh, "mấy hạt nước trong mây to lên nặng quá thì rớt xuống thành mưa");
    await say(lan, "nước mưa thì chảy ra sông ra biển á còn một ít thì thấm xuống đất");
    await teacher.waitForTimeout(800);
    await shoot("four");

    await teacher.bringToFront();
    await teacher.click(".cv-btn--quiz");
    await lan.waitForFunction(() => document.querySelector<HTMLInputElement>(".cv-tray .cv-btn")?.disabled, null, { timeout: 5_000 });
    await shoot("marking");
    for (const p of Object.values(all)) await p.waitForSelector(".cv-paper", { timeout: 60_000 });
    for (const p of Object.values(all)) {
      await p.bringToFront(); // the red pen writes only in the visible tab
      await p.waitForTimeout(5_500);
    }
    await shoot("paper");
    await minh.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await teacher.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await shoot("paper-end");

    await teacher.click(".cv-quiz .cv-btn--go");
    for (const p of [minh, lan]) await p.waitForSelector("#cv-typed", { timeout: 5_000 });
    await shoot("again");

    // Lan mends the idea by voice; the others see who is talking.
    await lan.bringToFront();
    await lan.click(".cv-mic");
    await lan.waitForSelector(".cv-mic--on");
    await hear(lan, "hơi nước lên cao gặp lạnh", false);
    await teacher.waitForFunction(() => document.querySelector(".cv-room__talking")?.textContent?.includes("Lan"), null, { timeout: 3_000 });
    await teacher.screenshot({ path: `${out}/91-talking-teacher.png` });
    await lan.screenshot({ path: `${out}/91-talking-lan.png` });
    await hear(lan, "hơi nước lên cao gặp lạnh thì tụ lại thành hạt nước nhỏ rồi thành mây", true);
    await teacher.waitForTimeout(6_000);
    await shoot("mended");
    await teacher.bringToFront();
    await teacher.click(".cv-btn--quiz");
    await teacher.waitForSelector(".cv-paper", { timeout: 60_000 });
    await teacher.waitForTimeout(5_500);
    await teacher.click(".cv-top .cv-btn:last-child"); // English
    await teacher.click(".cv-actions .cv-btn:last-child"); // finish
    await shoot("done-english");
    await teacher.click(".cv-actions button"); // start over
    await teacher.waitForSelector(".cv-room__lobby");
    await teacher.click(".cv-room__lobby .cv-btn--go");
    await lan.waitForSelector("#cv-typed");
    // It was on when the quiz began, and nobody pressed it since.
    console.log("Lan's microphone turned off by the quiz:", (await lan.locator(".cv-mic--on").count()) === 0);
  }

  // The teacher's own phone, then the teacher's tab closing.
  await teacher.setViewportSize({ width: 390, height: 844 });
  await teacher.bringToFront();
  await teacher.screenshot({ path: `${out}/90-teacher-phone.png`, fullPage: true });
  await teacher.goto(`${lesson}?key=nope`);
  await teacher.waitForSelector(".cv-room__notice .cv-btn");
  await lan.fill("#cv-typed", "nước mưa");
  await lan.keyboard.press("Enter");
  await shoot("teacher-gone-and-wrong-key");
  await lan.waitForTimeout(9_500);
  await lan.screenshot({ path: `${out}/92-lost-lan.png` });
  await teacher.goto(`${lesson}?key=sample&mode=devices&as=t1`);
  await lan.waitForFunction(() => !document.querySelector(".cv-room__alert"), null, { timeout: 10_000 });
  await teacher.waitForFunction(() => document.querySelectorAll(".cv-room__who li").length === 2, null, { timeout: 10_000 });
  console.log("teacher came back: both pupils are in the room again");
} catch (cause) {
  console.log("FAILED:", cause instanceof Error ? cause.message : cause);
  await shoot("failed");
  process.exitCode = 1;
} finally {
  console.log(`model calls: ${calls.live} live, ${calls.audit} audit`);
  await browser.close();
}
