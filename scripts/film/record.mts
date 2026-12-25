// Records the film's sections by driving the app in headless Chrome.
//   npx tsx scripts/film/record.mts [A B C D E] [--base http://localhost:3457] [--agora]
// No names = all. A and E are always recorded together: E shows what A left in the browser.
// Makes real model calls. A section that goes wrong is thrown away and the run ends non-zero.
import { chromium, errors, type Browser, type BrowserContext, type CDPSession, type Page } from "playwright-core";
import { appendFileSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { BOOK, SAY, SECTIONS, TIMING, type AgoraCaption, type Marks, type Track } from "./script.ts";

type Section = Marks["section"];

const args = process.argv.slice(2);
const take = (name: string, values: 0 | 1) => {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args.splice(i, values + 1).at(-1);
};
const base = (take("--base", 1) ?? "http://localhost:3457").replace(/\/$/, "");
const agoraCaption: AgoraCaption = take("--agora", 0) ? "agora" : "tabs";
const unknown = args.filter((a) => !(a in SECTIONS));
if (unknown.length) throw new Error(`section? ${unknown.join(" ")}; one of: ${Object.keys(SECTIONS).join(" ")}`);
const wanted = new Set<Section>((args.length ? args : Object.keys(SECTIONS)) as Section[]);
if (wanted.has("A") || wanted.has("E")) wanted.add("A").add("E");

const takes = fileURLToPath(new URL("../../film/takes", import.meta.url));
mkdirSync(takes, { recursive: true });

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const now = () => Date.now() / 1000;

// ---------- the camera ----------

const MIN_GAP = 1 / 31; // the film has 30 frames a second; more would only fill the disk

class Camera {
  private seen: { file: string; at: number }[] = [];
  private writes: Promise<void>[] = [];
  private closed = false;
  private constructor(
    readonly name: string,
    private dir: string,
    private cdp: CDPSession,
  ) {}

  static async open(page: Page, name: string, dir: string, maxHeight: number): Promise<Camera> {
    mkdirSync(`${dir}/${name}`, { recursive: true });
    const cdp = await page.context().newCDPSession(page);
    const camera = new Camera(name, dir, cdp);
    cdp.on("Page.screencastFrame", (frame) => {
      void cdp.send("Page.screencastFrameAck", { sessionId: frame.sessionId }).catch(() => {});
      camera.keep(frame.data, frame.metadata.timestamp ?? now());
    });
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 82, maxWidth: 1920, maxHeight });
    const limit = now() + 10;
    while (camera.seen.length === 0) {
      if (now() > limit) throw new Error(`${name}: no picture from the browser`);
      await sleep(20);
    }
    return camera;
  }

  private keep(data: string, at: number) {
    if (this.closed) return; // a last frame can arrive after the stop, when the folder has moved
    const last = this.seen.at(-1);
    // Too soon after the last one: replace it, so that the newest picture is never the one lost.
    const file = last && at - last.at < MIN_GAP ? last.file : `${this.name}/${String(this.seen.length + 1).padStart(6, "0")}.jpg`;
    if (file !== last?.file) this.seen.push({ file, at });
    const before = file === last?.file ? this.writes.pop() : undefined;
    this.writes.push(Promise.resolve(before).then(() => writeFile(`${this.dir}/${file}`, Buffer.from(data, "base64"))));
  }

  async close(from: number): Promise<Track> {
    this.closed = true;
    await this.cdp.send("Page.stopScreencast").catch(() => {});
    await Promise.all(this.writes);
    const { cssLayoutViewport: v } = await this.cdp.send("Page.getLayoutMetrics");
    return {
      name: this.name,
      width: v.clientWidth,
      height: v.clientHeight,
      frames: this.seen.map((f) => ({ file: f.file, t: Math.max(0, +(f.at - from).toFixed(4)) })),
    };
  }
}

// ---------- one section ----------

const calls: Record<string, number> = {}; // for the whole run

/** Lets a step note its one moment (script.ts, Step.fromMoment). */
interface Note {
  moment(): void;
}

class Shoot {
  readonly dir: string;
  private cameras: Camera[] = [];
  private steps: Marks["steps"] = [];
  private from = 0;
  private callsBefore = { ...calls };
  current = "before the first step";
  changed?: string;

  constructor(readonly section: Section) {
    this.dir = `${takes}/${section}.new`;
    rmSync(this.dir, { recursive: true, force: true });
    mkdirSync(this.dir, { recursive: true });
  }

  async roll(pages: { page: Page; name: string; maxHeight?: number }[]) {
    for (const { page, name, maxHeight } of pages) this.cameras.push(await Camera.open(page, name, this.dir, maxHeight ?? 1080));
    this.from = now();
  }

  /** Runs a step and holds its last picture. The next step starts where this one ends. */
  async step(id: string, act: (note: Note) => Promise<void>) {
    const plan = SECTIONS[this.section].find((s) => s.id === id);
    if (!plan) throw new Error(`no step ${id} in script.ts`);
    this.current = id;
    const start = this.steps.at(-1)?.end ?? 0;
    let moment: number | undefined;
    await act({ moment: () => (moment = +(now() - this.from).toFixed(3)) });
    await sleep(plan.hold * 1000);
    const end = +(now() - this.from).toFixed(3);
    this.steps.push({ id, start, end, ...(moment === undefined ? {} : { moment }) });
    console.log(`  ${id}  ${start.toFixed(1)} to ${end.toFixed(1)}`);
  }

  async wrap() {
    const missing = SECTIONS[this.section].filter((s, i) => this.steps[i]?.id !== s.id);
    if (missing.length) throw new Error(`steps not recorded: ${missing.map((s) => s.id).join(" ")}`);
    const tracks = [];
    for (const camera of this.cameras) tracks.push(await camera.close(this.from));
    const modelCalls = Object.fromEntries(Object.entries(calls).map(([k, n]) => [k, n - (this.callsBefore[k] ?? 0)]));
    const marks: Marks = {
      section: this.section,
      base,
      recordedAt: new Date().toISOString(),
      agoraCaption,
      duration: this.steps.at(-1)!.end,
      steps: this.steps,
      tracks,
      changed: this.changed,
      modelCalls,
    };
    writeFileSync(`${this.dir}/marks.json`, JSON.stringify(marks));
    rmSync(`${takes}/${this.section}`, { recursive: true, force: true });
    renameSync(this.dir, `${takes}/${this.section}`);
    log({ section: this.section, ok: true, duration: marks.duration, modelCalls });
    console.log(`  ${this.section} done: ${marks.duration.toFixed(1)} s, ${tracks.map((t) => `${t.name} ${t.frames.length} frames`).join(", ")}`);
  }

  async fail(cause: unknown) {
    const why = cause instanceof Error ? cause.message.split("\n")[0] : String(cause);
    const modelCalls = Object.fromEntries(Object.entries(calls).map(([k, n]) => [k, n - (this.callsBefore[k] ?? 0)]));
    log({ section: this.section, ok: false, step: this.current, why, modelCalls });
    console.error(`FAILED: section ${this.section}, step ${this.current}: ${why}`);
    for (const camera of this.cameras) await camera.close(this.from).catch(() => {}); // or it would go on writing frames
    rmSync(this.dir, { recursive: true, force: true });
  }
}

/** Every attempt, good or bad: build.mts reports them in film/README.md. */
function log(entry: object) {
  appendFileSync(`${takes}/log.jsonl`, `${JSON.stringify({ at: new Date().toISOString(), base, ...entry })}\n`);
}

// ---------- helpers for the app ----------

async function fresh(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5, locale: "en-US" });
  context.setDefaultTimeout(TIMING.waitMs);
  await context.addInitScript("globalThis.__name = (f) => f;"); // tsx wraps named functions in this; the page has none
  await context.addInitScript(() => {
    if (!location.protocol.startsWith("http")) return;
    localStorage.setItem("cavang.lang", "en");
    const hide = () => {
      const style = document.createElement("style");
      style.textContent = "nextjs-portal { display: none !important; }"; // the Next.js dev badge
      document.head.append(style);
    };
    if (document.head) hide();
    else document.addEventListener("DOMContentLoaded", hide);
  });
  context.on("request", (r) => {
    if (r.method() !== "POST") return;
    const path = new URL(r.url()).pathname;
    let name = path === "/api/lesson" ? "lesson" : "";
    if (path === "/api/listen") name = (r.postDataJSON() as { mode?: string }).mode === "audit" ? "quiz re-read" : "listening";
    if (name) calls[name] = (calls[name] ?? 0) + 1;
  });
  context.on("response", (r) => {
    if (r.url().includes("/api/") && !r.ok()) console.log("  [api]", r.status(), new URL(r.url()).pathname);
  });
  context.on("page", (page) => page.on("pageerror", (e) => console.log("  [pageerror]", e.message.slice(0, 300))));
  return context;
}

const settle = async (page: Page) => {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await sleep(1000);
};

/** Moves the page the way a hand would, until `selector` is `gap` pixels below the top (or centred). */
async function scrollTo(page: Page, selector: string | null, gap: number | "center" = 8, ms = TIMING.scrollMs) {
  await page.evaluate(
    async ({ selector, gap, ms }) => {
      let to = 0;
      if (selector) {
        const box = document.querySelector(selector)!.getBoundingClientRect();
        const above = gap === "center" ? Math.max(8, (innerHeight - box.height) / 2) : gap;
        to = scrollY + box.top - above;
      }
      to = Math.min(Math.max(0, to), document.documentElement.scrollHeight - innerHeight);
      const start = scrollY;
      if (Math.abs(to - start) < 2) return;
      const began = performance.now();
      await new Promise<void>((done) => {
        const move = (t: number) => {
          const p = Math.min(1, Math.max(0, (t - began) / ms));
          window.scrollTo(0, start + (to - start) * (p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2));
          if (p < 1) requestAnimationFrame(move);
          else done();
        };
        requestAnimationFrame(move);
      });
    },
    { selector, gap, ms },
  );
}

const fishSays = (page: Page) => page.locator(".cv-bubble").innerText();

async function type(page: Page, text: string) {
  await page.click("#cv-typed");
  await page.keyboard.type(text, { delay: TIMING.keyMs });
  await sleep(250);
  await page.keyboard.press("Enter");
}

const notes = (page: Page) => page.locator(".cv-nb__lines li").allInnerTexts();

/**
 * `speaker` types a sentence; `watch` (the same page, or the teacher's) must write it down and answer.
 * A "new" idea must add a line to the notebook. "changed" is enough when teaching again, where a
 * sentence may add a line or rewrite one that was there (the smoke; the cycle, if it guessed it early).
 */
async function teach(speaker: Page, text: string, watch = speaker, expect: "new" | "changed" = "new") {
  const had = await notes(watch);
  const before = await fishSays(watch);
  await type(speaker, text);
  try {
    await watch.waitForFunction(
      ({ had, before, expect }) => {
        const lines = [...document.querySelectorAll<HTMLElement>(".cv-nb__lines li")].map((li) => li.innerText);
        // The label under the bowl counts the same beliefs as the notebook; its first number must have caught up.
        const counted = Number(document.querySelector<HTMLElement>(".cv-knows")?.innerText.match(/\d+/)?.[0]);
        if (counted !== lines.length) return false;
        const wrote = expect === "new" ? lines.length > had.length : lines.some((line) => !had.includes(line));
        return wrote && (document.querySelector(".cv-bubble") as HTMLElement | null)?.innerText !== before;
      },
      { had, before, expect },
    );
  } catch {
    throw new Error(`no ${expect} line in the notebook (${(await notes(watch)).join(" / ")}) for: "${text}"; the goldfish said: ${await fishSays(watch)}`);
  }
  const wrote = (await notes(watch)).filter((line) => !had.includes(line));
  console.log(`    said:  ${text}\n    wrote: ${wrote.join(" / ")}\n    fish:  ${await fishSays(watch)}`);
}

/** Notes the moment the goldfish's answer is on screen, after the line has had time to show. */
async function answered(note: Note) {
  await sleep(300);
  note.moment();
}

/**
 * Presses the quiz button and waits until the red marks and the score have been
 * inked on every screen that shows the paper; that is the step's moment.
 */
async function quiz(page: Page, note: Note, screens: Page[] = [page]) {
  await page.click(".cv-btn--quiz");
  await Promise.all(screens.map((s) => s.waitForSelector(".cv-paper")));
  await page.evaluate(() => window.scrollTo(0, 0));
  await Promise.all(
    screens.map((s) =>
      s.waitForSelector('.cv-paper[data-revealed="true"]', { state: "attached", timeout: TIMING.revealMs }).catch((e: unknown) => {
        if (!(e instanceof errors.TimeoutError)) throw e;
        console.warn(`  WARNING: the paper never got data-revealed; taking ${TIMING.revealMs / 1000} s after it appeared`);
      }),
    ),
  );
  note.moment();
}

/** The captions state results, so a take with other results is not the film. */
async function expectPaper(page: Page, score: string, marks: { wrong: number; unknown: number }) {
  const got = (await page.innerText(".cv-score")).trim();
  const count = (mark: string) => page.locator(`.cv-q--${mark}`).count();
  const wrong = await count("wrong");
  const none = await count("unknown");
  if (got !== score || wrong !== marks.wrong || none !== marks.unknown) {
    throw new Error(`the captions need ${score} with ${marks.wrong} wrong and ${marks.unknown} never taught; the paper says ${got}, ${wrong} and ${none}`);
  }
  if (await page.locator(".cv-paper__note").count()) throw new Error(`the re-read did not run: ${await page.innerText(".cv-paper__note")}`);
}

// ---------- the sections ----------

async function sectionA(browser: Browser, shoot: Shoot): Promise<Page> {
  const page = await (await fresh(browser)).newPage();
  await page.goto(`${base}/teach/NUOC-1001`);
  await page.waitForLoadState("load");
  await sleep(1000); // typing before React is ready would be lost
  await page.fill("#cv-name", "Minh");
  await page.keyboard.press("Enter");
  await page.waitForSelector("#cv-typed");
  await settle(page);

  await shoot.roll([{ page, name: "page" }]);
  await shoot.step("A0", async () => {});
  await shoot.step("A1", async (note) => {
    await teach(page, SAY.s1);
    await answered(note);
  });
  await shoot.step("A2", async (note) => {
    await teach(page, SAY.s2);
    await answered(note);
  });
  await shoot.step("A3", async (note) => {
    await teach(page, SAY.s3);
    await answered(note);
  });
  await shoot.step("A4", async (note) => {
    await teach(page, SAY.s4);
    const lines = (await notes(page)).length;
    if (lines !== 4) throw new Error(`the caption says four of six ideas; the notebook has ${lines}`);
    await answered(note);
  });
  await shoot.step("A5", async (note) => {
    await quiz(page, note);
    await expectPaper(page, "3/6", { wrong: 1, unknown: 2 });
  });
  await shoot.step("A6", async () => {});
  await shoot.step("A7", () => scrollTo(page, ".cv-paper__rows > li:nth-child(2)"));
  await shoot.step("A8", () => scrollTo(page, ".cv-parent", "center"));
  await shoot.step("A9", async (note) => {
    await scrollTo(page, ".cv-actions .cv-btn--go", "center", 500);
    await page.click(".cv-actions .cv-btn--go");
    await page.waitForSelector("#cv-typed");
    await page.evaluate(() => window.scrollTo(0, 0));
    await sleep(500);
    await teach(page, SAY.r1, page, "changed");
    await answered(note);
  });
  await shoot.step("A10", async (note) => {
    await teach(page, SAY.r2, page, "changed");
    await sleep(1500);
    await teach(page, SAY.r3, page, "changed");
    await answered(note);
  });
  await shoot.step("A11", async (note) => {
    await quiz(page, note);
    await expectPaper(page, "6/6", { wrong: 0, unknown: 0 });
  });
  await shoot.wrap();
  return page;
}

async function sectionE(page: Page, shoot: Shoot) {
  await page.goto(base);
  await page.waitForSelector(".cv-shift input");
  await settle(page);
  await scrollTo(page, ".cv-home__section:has(.cv-shift)", "center", 1);
  await sleep(500);
  await shoot.roll([{ page, name: "page" }]);
  await shoot.step("E0", async () => {
    await sleep(TIMING.todayMs);
    await page.focus(".cv-shift input");
    for (let day = 1; day <= TIMING.sliderDays; day++) {
      await sleep(TIMING.sliderMs / TIMING.sliderDays);
      await page.keyboard.press("ArrowRight");
    }
    const day = await page.inputValue(".cv-shift input");
    if (day !== String(TIMING.sliderDays)) throw new Error(`the slider is at day ${day}`);
    const ideas = await page.locator(".cv-mem__item").count();
    const forgotten = await page.locator(".cv-mem__item--forgotten").count();
    if (!ideas || forgotten !== ideas) throw new Error(`the caption says it has forgotten; ${forgotten} of ${ideas} ideas are`);
    if (!(await page.locator(".cv-mem a").count())) throw new Error("the caption says it asks to be taught again; there is no link to do so");
    console.log(`    ${await page.innerText(".cv-mem")}`);
  });
  await shoot.step("E1", async () => {});
  await shoot.wrap();
}

async function sectionB(browser: Browser, shoot: Shoot) {
  const page = await (await fresh(browser)).newPage();
  await page.goto(`${base}/board/NUOC-1001?key=sample`);
  await page.waitForSelector(".cv-bd");
  await settle(page);
  await shoot.roll([{ page, name: "page" }]);
  await shoot.step("B0", async () => {});
  await shoot.step("B1", async () => {});
  await shoot.step("B2", async (note) => {
    await scrollTo(page, ".cv-bd__grid");
    note.moment();
  });
  await shoot.wrap();
}

async function sectionC(browser: Browser, shoot: Shoot) {
  const health = (await (await fetch(`${base}/api/health`)).json()) as { agora?: string };
  if ((health.agora === "set") !== (agoraCaption === "agora")) {
    throw new Error(`the app says agora: ${health.agora}, so the "${agoraCaption}" caption would be untrue; ${health.agora === "set" ? "add" : "drop"} --agora`);
  }
  const context = await fresh(browser); // one context: without Agora the room links tabs of one profile only
  const open = async (query: string, phone: boolean) => {
    const page = await context.newPage();
    if (phone) await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${base}/room/NUOC-1001?${query}`);
    return page;
  };
  const teacher = await open("key=sample&mode=devices&as=t1", false);
  const minh = await open("as=p1", true);
  const lan = await open("as=p2", true);
  await teacher.waitForSelector(".cv-room__lobby");
  for (const page of [minh, lan]) await page.waitForSelector("#cv-name");
  await Promise.all([teacher, minh, lan].map(settle));
  if (["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname)) {
    // The invite link in the teacher's lobby. As in section D, a filter paints only.
    await teacher.addStyleTag({ content: ".cv-room__url { filter: blur(9px) !important; }" });
    const blurred = await teacher.$$eval(".cv-room__url", (all) => all.filter((e) => getComputedStyle(e).filter.startsWith("blur")).length);
    if (blurred !== 1) throw new Error(`the invite link should be blurred, ${blurred} are`);
    shoot.changed = "Section C: the room's invite link on the teacher's lobby screen (a localhost address) is blurred.";
  }

  await shoot.roll([
    { page: teacher, name: "teacher" },
    { page: minh, name: "minh", maxHeight: 844 },
    { page: lan, name: "lan", maxHeight: 844 },
  ]);
  await shoot.step("C0", async () => {
    await sleep(600);
    for (const [i, [page, name]] of ([[minh, "Minh"], [lan, "Lan"]] as const).entries()) {
      await page.fill("#cv-name", ""); // the browser remembers no name yet, but a second take might
      await page.click("#cv-name");
      await page.keyboard.type(name, { delay: 90 });
      await page.keyboard.press("Enter");
      await teacher.waitForFunction((n) => document.querySelectorAll(".cv-room__joined li").length === n, i + 1);
    }
  });
  await shoot.step("C1", async () => {
    await teacher.click(".cv-room__lobby .cv-btn--go");
    for (const page of [minh, lan]) await page.waitForSelector("#cv-typed");
    await sleep(600);
    for (const [i, key] of (["s1", "s2", "s3", "s4"] as const).entries()) {
      if (i > 0) await sleep(1200);
      await teach(i % 2 === 0 ? minh : lan, SAY[key], teacher);
    }
  });
  await shoot.step("C2", async () => {
    console.log(`    ${(await teacher.innerText(".cv-room__who")).replace(/\n+/g, " | ")}`);
  });
  await shoot.step("C3", async (note) => {
    await quiz(teacher, note, [teacher, minh, lan]);
    await expectPaper(teacher, "3/6", { wrong: 1, unknown: 2 });
    const why = await teacher.innerText(".cv-q--wrong .cv-q__why");
    console.log(`    wrong row: ${why}`);
    if (!why.includes("Lan")) throw new Error(`the wrong answer does not name Lan: ${why}`);
  });
  await shoot.wrap();
}

async function sectionD(browser: Browser, shoot: Shoot) {
  const page = await (await fresh(browser)).newPage();
  await page.goto(`${base}/make`);
  await page.waitForSelector("#cv-text");
  await settle(page);
  // The class link and the private board link with its key. A filter paints only, so nothing moves.
  await page.addStyleTag({ content: ".cv-mk__url { filter: blur(7px) !important; }" });
  shoot.changed = "Section D: the two addresses on screen (the class link, and the private class-board link with its key) are blurred.";
  await shoot.roll([{ page, name: "page" }]);
  await shoot.step("D0", async () => {
    await sleep(600);
    await page.fill("#cv-text", BOOK);
    await sleep(900);
    await page.locator("input[name=lang]").first().check(); // Vietnamese
    await scrollTo(page, "form button[type=submit]", "center");
    await sleep(900);
    await page.click("form button[type=submit]");
    await page.waitForSelector(".cv-mk__points, .cv-mk__error");
    if (await page.locator(".cv-mk__error").count()) throw new Error(await page.innerText(".cv-mk__error"));
  });
  const ideas = await page.locator(".cv-mk__points > li").count();
  const quoted = await page.locator(".cv-mk__points q").count();
  const blurred = await page.$$eval(".cv-mk__url", (all) => all.filter((e) => getComputedStyle(e).filter.startsWith("blur")).length);
  if (blurred !== 2) throw new Error(`two addresses should be blurred, ${blurred} are`);
  await shoot.step("D1", async () => {
    if (ideas !== 6 || quoted !== 6) throw new Error(`the caption says six ideas with their sentences; the lesson has ${ideas} ideas, ${quoted} with a sentence`);
    await sleep(TIMING.ideasHoldMs);
    await scrollTo(page, ".cv-mk__points > li:last-child", "center", TIMING.ideasScrollMs);
  });
  await shoot.wrap();
}

// ---------- the run ----------

async function attempt<T>(section: Section, run: (shoot: Shoot) => Promise<T>): Promise<T> {
  console.log(`--- ${section}`);
  const shoot = new Shoot(section);
  try {
    return await run(shoot);
  } catch (cause) {
    await shoot.fail(cause);
    process.exitCode = 1;
    throw cause;
  }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? "/opt/google/chrome/chrome",
  headless: true,
  args: [
    "--autoplay-policy=no-user-gesture-required",
    // Without this the screencast is 1280 pixels wide whatever the page's own scale factor.
    "--force-device-scale-factor=1.5",
  ],
});
const others: Partial<Record<Section, (browser: Browser, shoot: Shoot) => Promise<void>>> = { B: sectionB, C: sectionC, D: sectionD };
try {
  if (wanted.has("A")) {
    const page = await attempt("A", (shoot) => sectionA(browser, shoot));
    await attempt("E", (shoot) => sectionE(page, shoot));
    await page.context().close();
  }
  for (const [section, run] of Object.entries(others) as [Section, (b: Browser, s: Shoot) => Promise<void>][]) {
    if (wanted.has(section)) await attempt(section, (shoot) => run(browser, shoot));
    for (const context of browser.contexts()) await context.close();
  }
} catch {
  // attempt() has already said which step and why
} finally {
  console.log("model calls:", JSON.stringify(calls));
  await browser.close();
}
