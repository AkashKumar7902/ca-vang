// Records the film's three sections by driving the running product in headless Chrome.
//   npx tsx scripts/film/record.mts [solo class make] [--base http://localhost:3457] [--tries 3]
//                                   [--build] [--address https://…]
// No names = all. --build then assembles the film (build.mts), with the address for the end card.
//
// The film is about what the product did, so the recorder changes nothing it says: it types,
// presses, moves the page in front of the camera, and logs when things happened. A take that is
// not the one the captions describe is thrown away, counted in film/takes/log.jsonl, and tried again.
// Close-ups are made here, inside the page: the page is scaled and the browser redraws the letters
// at the larger size, so a close-up is as sharp as the wide picture.
import { chromium, type Browser, type BrowserContext, type CDPSession, type Page } from "playwright-core";
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { FISH, PASTED, PICTURE, PUPILS, SAY, TIMING, WINDOW, type Marks, type SectionId, type Tone, type Try } from "./script.ts";

const args = process.argv.slice(2);
const take = (name: string, values: 0 | 1) => {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args.splice(i, values + 1).at(-1);
};
const base = (take("--base", 1) ?? "http://localhost:3457").replace(/\/$/, "");
const tries = Number(take("--tries", 1) ?? 3);
const address = take("--address", 1);
const build = take("--build", 0) !== undefined;
const ALL: SectionId[] = ["solo", "class", "make"];
const unknown = args.filter((a) => !(ALL as string[]).includes(a));
if (unknown.length) throw new Error(`section? ${unknown.join(" ")}; one of: ${ALL.join(" ")}`);
const wanted = args.length ? ALL.filter((s) => args.includes(s)) : ALL;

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
    private dir: string,
    private cdp: CDPSession,
  ) {}

  static async open(page: Page, dir: string): Promise<Camera> {
    mkdirSync(`${dir}/page`, { recursive: true });
    const cdp = await page.context().newCDPSession(page);
    const camera = new Camera(dir, cdp);
    cdp.on("Page.screencastFrame", (frame) => {
      void cdp.send("Page.screencastFrameAck", { sessionId: frame.sessionId }).catch(() => {});
      camera.keep(frame.data, frame.metadata.timestamp ?? now());
    });
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 94, maxWidth: 1920, maxHeight: 1080 });
    const limit = now() + 10;
    while (camera.seen.length === 0) {
      if (now() > limit) throw new Error("no picture from the browser");
      await sleep(20);
    }
    return camera;
  }

  private keep(data: string, at: number) {
    if (this.closed) return; // a last frame can arrive after the stop, when the folder has moved
    const last = this.seen.at(-1);
    // Too soon after the last one: replace it, so that the newest picture is never the one lost.
    const file = last && at - last.at < MIN_GAP ? last.file : `page/${String(this.seen.length + 1).padStart(6, "0")}.jpg`;
    if (file !== last?.file) this.seen.push({ file, at });
    const before = file === last?.file ? this.writes.pop() : undefined;
    this.writes.push(Promise.resolve(before).then(() => writeFile(`${this.dir}/${file}`, Buffer.from(data, "base64"))));
  }

  async close(from: number): Promise<Marks["frames"]> {
    this.closed = true;
    await this.cdp.send("Page.stopScreencast").catch(() => {});
    await Promise.all(this.writes);
    return this.seen.map((f) => ({ file: f.file, t: Math.max(0, +(f.at - from).toFixed(4)) }));
  }
}

// ---------- one take ----------

const calls: Record<string, number> = {}; // for the whole run
const callsSince = (before: Record<string, number>) =>
  Object.fromEntries(Object.entries(calls).map(([k, n]) => [k, n - (before[k] ?? 0)]).filter(([, n]) => n !== 0)) as Record<string, number>;

class Take {
  readonly dir: string;
  private camera?: Camera;
  private from = 0;
  private events: Marks["events"] = {};
  private callsBefore = { ...calls };
  readonly seen: Marks["seen"] = {};
  private still?: Marks["still"];
  private boxes: Marks["boxes"] = {};
  last = "before the first event";

  constructor(
    readonly section: SectionId,
    readonly page: Page,
  ) {
    this.dir = `${takes}/${section}.new`;
    rmSync(this.dir, { recursive: true, force: true });
    mkdirSync(this.dir, { recursive: true });
  }

  async roll() {
    this.camera = await Camera.open(this.page, this.dir);
    this.from = now();
    this.mark("start");
  }

  mark(name: string) {
    this.events[name] = +(now() - this.from).toFixed(3);
    this.last = name;
    console.log(`  ${this.events[name].toFixed(2).padStart(7)}  ${name}`);
  }

  /** Waits until this many seconds after an event. */
  async until(event: string, seconds: number) {
    await sleep((this.from + this.events[event] + seconds - now()) * 1000);
  }

  /** Where the goldfish's bubble and bowl are now, for the film's English tag. */
  async keepBoxes(event: string) {
    this.boxes[event] = await this.page.evaluate((k) => {
      const of = (selector: string) => {
        const b = document.querySelector(selector)!.getBoundingClientRect();
        return { x: Math.round(b.x * k), y: Math.round(b.y * k), w: Math.round(b.width * k), h: Math.round(b.height * k) };
      };
      return { bubble: of(".cv-bubble"), bowl: of(".cv-fishbox .cv-bowl") };
    }, WINDOW.scale);
  }

  /** For the end card: where these elements are in the picture now. */
  async keepStill(show: string[]) {
    const box = await this.page.evaluate((all) => {
      const boxes = all.map((s) => document.querySelector(s)!.getBoundingClientRect());
      const [x, y] = [Math.min(...boxes.map((b) => b.left)), Math.min(...boxes.map((b) => b.top))];
      return { x, y, w: Math.max(...boxes.map((b) => b.right)) - x, h: Math.max(...boxes.map((b) => b.bottom)) - y };
    }, show);
    this.mark("still");
    const px = (v: number) => Math.round(v * WINDOW.scale);
    this.still = { t: this.events.still, x: px(box.x), y: px(box.y), w: px(box.w), h: px(box.h) };
    const { x, y, w, h } = this.still;
    this.expect(x >= 0 && y >= 0 && x + w <= PICTURE.w && y + h <= PICTURE.h, `the end card's picture is not whole: ${JSON.stringify(this.still)}`);
  }

  /** The caption needs this to be so. */
  expect(ok: boolean, why: string) {
    if (!ok) throw new Error(why);
  }

  async wrap() {
    const duration = +(now() - this.from).toFixed(3);
    const raw = (await this.page.evaluate("globalThis.__tones")) as { at: number; until: number; hz: number; type: string }[];
    const tones: Tone[] = raw
      .filter((r) => r.until > r.at)
      .map((r) => ({ t: +(r.at - this.from).toFixed(4), length: +(r.until - r.at).toFixed(4), hz: +r.hz.toFixed(2), type: r.type }))
      .filter((r) => r.t >= 0);
    const frames = await this.camera!.close(this.from);
    const modelCalls = callsSince(this.callsBefore);
    const marks: Marks = {
      section: this.section,
      base,
      recordedAt: new Date().toISOString(),
      duration,
      events: this.events,
      tones,
      seen: this.seen,
      frames,
      boxes: this.boxes,
      still: this.still,
      modelCalls,
    };
    writeFileSync(`${this.dir}/marks.json`, JSON.stringify(marks));
    rmSync(`${takes}/${this.section}`, { recursive: true, force: true });
    renameSync(this.dir, `${takes}/${this.section}`);
    log({ section: this.section, ok: true, modelCalls });
    console.log(`  ${this.section}: a good take, ${duration.toFixed(1)} s, ${frames.length} pictures, ${tones.length} tones`);
  }

  async fail(cause: unknown) {
    const why = cause instanceof Error ? cause.message.split("\n")[0] : String(cause);
    log({ section: this.section, ok: false, step: this.last, why, modelCalls: callsSince(this.callsBefore) });
    console.error(`THROWN AWAY: ${this.section}, after ${this.last}: ${why}`);
    await this.page.screenshot({ path: `${takes}/last-thrown-away.png` }).catch(() => {}); // what it looked like
    await this.camera?.close(this.from).catch(() => {}); // or it would go on writing pictures
    rmSync(this.dir, { recursive: true, force: true });
  }
}

function log(entry: Omit<Try, "at">) {
  appendFileSync(`${takes}/log.jsonl`, `${JSON.stringify({ at: new Date().toISOString(), base, ...entry })}\n`);
}

// ---------- what is put into the page ----------

/** Notes every tone the product schedules: its own frequency, start and stop. Plain JavaScript, run before the page's code. */
const LISTEN_TO_BLIPS = `
  globalThis.__tones = [];
  if (typeof AudioContext !== "undefined") {
    const make = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      const audio = this, tone = make.call(this), note = { at: 0, until: 0, hz: 0, type: "sine" };
      const wall = (t) => (performance.timeOrigin + performance.now()) / 1000 + (t - audio.currentTime);
      const pitch = tone.frequency.setValueAtTime.bind(tone.frequency), start = tone.start.bind(tone), stop = tone.stop.bind(tone);
      tone.frequency.setValueAtTime = (hz, t) => ((note.hz = hz), pitch(hz, t));
      tone.start = (t) => { note.at = wall(t); note.type = tone.type; globalThis.__tones.push(note); start(t); };
      tone.stop = (t) => { const end = wall(t); note.until = note.until ? Math.min(note.until, end) : end - 0.01; stop(t); };
      return tone;
    };
  }`;

/**
 * For the opening and the end card: the paper's other parts are folded away, so that what is left stands as close
 * together as on the gallery thumbnail. Nothing is redrawn, moved from one side to the other or given other words.
 * Folded parts stay in the page unseen: taken out, the red pen would write them again when they come back.
 */
const FOLD = `
  html.film-fold :is(.cv-top, .cv-paper__head dl, .cv-q:not(:nth-child(2)), .cv-q__truth, .cv-actions, .cv-parent),
  html.film-fold-end :is(.cv-paper__head, .cv-q) { position: absolute; visibility: hidden; pointer-events: none; }
  html.film-fold .cv-quiz { max-width: 880px; padding: 0 20px; gap: 24px; grid-template-columns: minmax(0, 1fr) 316px; align-items: center; }
  html.film-fold .cv-paper { padding: 20px 26px 12px; }
  html.film-fold .cv-paper__head { display: flex; justify-content: center; align-items: baseline; gap: 16px; }
  html.film-fold .cv-paper__head h2 { margin: 0; }
  html.film-fold .cv-paper__marking { margin: 10px 0 4px; }
  html.film-fold .cv-q { border-bottom: 0; }
  html.film-fold .cv-quiz__side { position: static; }
  html.film-fold-end .cv-quiz { max-width: 470px; grid-template-columns: minmax(0, 1fr); gap: 14px; }
  html.film-fold-end .cv-quiz__side { order: -1; }
  html.film-fold-end .cv-paper { padding: 14px 26px 18px; }
`;

const HIDE_BADGE = `
  const hide = () => {
    const style = document.createElement("style");
    style.textContent = "nextjs-portal { display: none !important; } html { scrollbar-width: none; overflow-x: hidden; }" + ${JSON.stringify(FOLD)};
    document.head.append(style);
  };
  if (document.head) hide(); else document.addEventListener("DOMContentLoaded", hide);`;

/** A pointer to see, because headless Chrome draws none. It goes where the real mouse goes, and leaves after the press. */
const POINTER = `
  (() => {
    const box = document.createElement("div");
    box.id = "film-pointer";
    box.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;opacity:0;transition:opacity .2s;filter:drop-shadow(0 2px 3px rgba(0,0,0,.5))";
    box.innerHTML = '<svg width="34" height="44" viewBox="0 0 17 22"><path d="M1 1 L1 16.5 L5 13 L7.8 19.6 L10.8 18.3 L8 11.9 L13.5 11.9 Z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>';
    document.documentElement.append(box);
  })()`;

async function newPage(browser: Browser, lang: "vi" | "en"): Promise<Page> {
  const context: BrowserContext = await browser.newContext({
    viewport: { width: WINDOW.width, height: WINDOW.height },
    deviceScaleFactor: WINDOW.scale,
    locale: "en-US",
  });
  context.setDefaultTimeout(TIMING.waitMs);
  await context.addInitScript("globalThis.__name = (f) => f;"); // tsx wraps named functions in this; the page has none
  await context.addInitScript(`if (location.protocol.startsWith("http")) { localStorage.setItem("cavang.lang", "${lang}"); ${LISTEN_TO_BLIPS} ${HIDE_BADGE} }`);
  context.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (r.method() !== "POST" || !["/api/listen", "/api/lesson"].includes(path)) return;
    const name = path === "/api/lesson" ? "lesson" : (r.postDataJSON() as { mode?: string }).mode === "audit" ? "quiz re-read" : "listening";
    calls[name] = (calls[name] ?? 0) + 1;
  });
  context.on("response", (r) => {
    if (r.url().includes("/api/") && !r.ok()) console.log("  [api]", r.status(), new URL(r.url()).pathname);
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("  [pageerror]", e.message.slice(0, 300)));
  return page;
}

const settle = async (page: Page) => {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.evaluate(POINTER);
  // Chrome's own spelling check would draw red lines under Vietnamese words, and red is the teacher's pen here.
  await page.evaluate(() => (document.documentElement.spellcheck = false));
  await sleep(1000);
};

/** Neither a local address nor the development error overlay may be in the picture. */
async function clean(page: Page) {
  const bad = await page.evaluate(() => {
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      if (!/localhost|127\.0\.0\.1/.test(texts.currentNode.textContent!) || texts.currentNode.parentElement!.closest("script, style")) continue;
      const range = document.createRange();
      range.selectNodeContents(texts.currentNode);
      const box = range.getBoundingClientRect();
      if (box.width && box.right > 0 && box.left < innerWidth && box.bottom > 0 && box.top < innerHeight) return "a local address is on the screen";
    }
    const shadow = document.querySelector("nextjs-portal")?.shadowRoot;
    return shadow?.querySelector("[data-nextjs-dialog]") ? "the development error overlay is open" : "";
  });
  if (bad) throw new Error(bad);
}

// ---------- moving in ----------

interface Frame {
  /** Every element here ends up in the picture. */
  show: string[];
  /** Picture width per page width, or as much of it as lets the elements fit the width. 1 = the page as it is. */
  scale: number;
  /** Where the elements stand in the picture, top to bottom: 0 = at the top, 0.5 = centred. */
  y?: number;
  x?: number;
  /** Never so close that they do not fit the height either. */
  whole?: boolean;
}

/** Scales and shifts the page smoothly. Null = back to the whole page. The browser redraws the text at every step. */
async function frame(page: Page, to: Frame | null, ms = TIMING.moveMs) {
  await page.evaluate(
    async ({ to, ms }) => {
      const root = document.querySelector<HTMLElement>(".cv-page")!;
      const was = new DOMMatrix(getComputedStyle(root).transform);
      const home = root.getBoundingClientRect();
      const origin = { x: home.left - was.e, y: home.top - was.f };
      let goal = { s: 1, x: 0, y: 0 };
      if (to) {
        const boxes = to.show.map((s) => document.querySelector(s)!.getBoundingClientRect());
        // Back to the page's own, unscaled measures.
        const own = (v: number, side: "x" | "y") => (v - (side === "x" ? home.left : home.top)) / was.a;
        const left = own(Math.min(...boxes.map((b) => b.left)), "x");
        const right = own(Math.max(...boxes.map((b) => b.right)), "x");
        const top = own(Math.min(...boxes.map((b) => b.top)), "y");
        const bottom = own(Math.max(...boxes.map((b) => b.bottom)), "y");
        const s = Math.min(to.scale, (innerWidth * 0.955) / (right - left), to.whole ? (innerHeight * 0.95) / (bottom - top) : Infinity);
        const free = { x: innerWidth - (right - left) * s, y: innerHeight - (bottom - top) * s };
        goal = { s, x: free.x * (to.x ?? 0.5) - left * s - origin.x, y: free.y * (to.y ?? 0.5) - top * s - origin.y };
        if (!to.whole) goal.y = Math.min(goal.y, -origin.y); // never above the page's own top
      }
      root.style.transformOrigin = "0 0";
      const from = { s: was.a, x: was.e, y: was.f };
      const began = performance.now();
      await new Promise<void>((done) => {
        const move = (t: number) => {
          const p = ms ? Math.min(1, Math.max(0, (t - began) / ms)) : 1;
          const e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
          const mix = (a: number, b: number) => a + (b - a) * e;
          root.style.transform = p === 1 && !to ? "" : `translate(${mix(from.x, goal.x)}px, ${mix(from.y, goal.y)}px) scale(${mix(from.s, goal.s)})`;
          if (p < 1) requestAnimationFrame(move);
          else done();
        };
        requestAnimationFrame(move);
      });
    },
    { to, ms },
  );
}

/** Brings the pointer to a button, presses, and takes the pointer away again. `pressed` runs at the press. */
async function press(page: Page, selector: string, pressed: () => void) {
  const button = page.locator(selector).first();
  await button.waitFor();
  const box = (await button.boundingBox())!;
  // The lower part of the button, so that the arrow does not stand on its word.
  const to = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.72 };
  await page.evaluate(
    async ({ to, ms }) => {
      const arrow = document.getElementById("film-pointer")!;
      const from = { x: to.x + 130, y: Math.min(innerHeight - 50, to.y + 90) };
      const began = performance.now();
      arrow.style.opacity = "1";
      await new Promise<void>((done) => {
        const move = (t: number) => {
          const p = Math.min(1, Math.max(0, (t - began) / ms));
          const e = 1 - (1 - p) ** 3;
          arrow.style.transform = `translate(${from.x + (to.x - from.x) * e}px, ${from.y + (to.y - from.y) * e}px)`;
          if (p < 1) requestAnimationFrame(move);
          else done();
        };
        requestAnimationFrame(move);
      });
    },
    { to, ms: TIMING.pointMs },
  );
  await page.mouse.move(to.x, to.y);
  await sleep(120);
  await page.mouse.click(to.x, to.y);
  pressed();
  await sleep(250);
  await page.evaluate(() => (document.getElementById("film-pointer")!.style.opacity = "0"));
  await page.mouse.move(2, 2);
}

// ---------- teaching ----------

const fishSays = async (page: Page) => (await page.locator(".cv-bubble").innerText()).trim();
/** The bowl says the count to a screen reader; the screen itself shows it as pebbles. "Knows nothing yet" holds no number. */
const counted = async (page: Page) => Number((await page.getAttribute(".cv-fishbox .cv-bowl", "aria-label"))?.match(/\d+/)?.[0] ?? 0);

/** Waits until the product has played the last blip of what the goldfish just said. */
async function quiet(page: Page) {
  const left = (await page.evaluate("Math.max(0, ...globalThis.__tones.map((n) => n.until)) - (performance.timeOrigin + performance.now()) / 1000")) as number;
  if (left > 0) await sleep(left * 1000);
}

/** Types a sentence and waits for the goldfish's own answer to it. `ideas`: the count under the bowl afterwards. */
async function teach(shot: Take, key: keyof typeof SAY, ideas: number) {
  const { page } = shot;
  const before = await fishSays(page);
  const lines = await page.locator(".cv-chalk__line").count();
  await page.focus("#cv-typed");
  shot.mark(`${key}.typing`);
  // By the clock and not by pauses, so that a busy computer does not type slower.
  const began = now();
  for (const [i, letter] of [...SAY[key]].entries()) {
    await sleep(Math.max(0, (began + (i * TIMING.keyMs) / 1000 - now()) * 1000));
    await page.keyboard.type(letter);
  }
  await sleep(200);
  await page.keyboard.press("Enter");
  await page.waitForFunction((n) => document.querySelectorAll(".cv-chalk__line").length > n, lines).catch(() => {
    throw new Error(`the typed sentence did not reach the board: "${SAY[key]}"`);
  });
  shot.mark(`${key}.sent`);
  try {
    await page.waitForFunction((was) => {
      const says = document.querySelector<HTMLElement>(".cv-bubble")?.innerText.trim();
      return says !== undefined && says !== was;
    }, before);
  } catch {
    throw new Error(`no answer within ${TIMING.waitMs / 1000} s to: "${SAY[key]}"`);
  }
  shot.mark(`${key}.answered`);
  await sleep(120); // the bubble, the count and the notebook change together; this only lets them paint
  const says = await fishSays(page);
  const count = await counted(page);
  shot.seen[key] = says;
  console.log(`           the goldfish: ${says}  [${count}]`);
  shot.expect(count === ideas, `after "${SAY[key]}" the count under the bowl should be ${ideas} and is ${count}; the goldfish said: ${says}`);
  const line = FISH[key as keyof typeof FISH];
  if (line) shot.expect(line.test(says), `the caption gives another line than the goldfish's answer to "${SAY[key]}": ${says}`);
  await shot.keepBoxes(`${key}.answered`);
  await clean(page);
}

const TALL = ".cv-paper__rows > li";

/** Waits for the goldfish's drawing: a take with a missing picture is thrown away. */
const drawn = (page: Page, where: string) => page.waitForSelector(`${where} .cv-sketch:not([data-waiting]) > *`, { state: "attached" });

/** The notebook's picture of these words, down to the last stroke: the caption says that it is drawn. */
const sketched = (page: Page, word: string) =>
  page.waitForFunction((word) => {
    const sketch = document.querySelector(".cv-nb__page > .cv-sketch");
    if (!sketch?.getAttribute("aria-label")?.includes(word) || sketch.hasAttribute("data-waiting")) return false;
    return sketch.getAnimations({ subtree: true }).every((a) => a.playState === "finished");
  }, word);

/** Presses the quiz button and waits for the real paper and for the red pen to finish. */
async function quiz(shot: Take, name: string) {
  const { page } = shot;
  await press(page, ".cv-btn--quiz", () => shot.mark(`${name}.pressed`));
  await page.waitForSelector(".cv-paper");
  shot.mark(`${name}.paper`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForSelector('.cv-paper[data-revealed="true"]');
  shot.mark(`${name}.marked`);
  await shot.keepBoxes(`${name}.marked`);
  await clean(page);
}

interface Row { mark: string; text: string }

async function readPaper(shot: Take, score: string, wrong: number, untaught: number): Promise<Row[]> {
  const { page } = shot;
  const rows = await page.$$eval(TALL, (all) =>
    all.map((li) => ({ mark: /cv-q--(\w+)/.exec(li.className)?.[1] ?? "", text: (li as HTMLElement).innerText.replace(/\s+/g, " ") })),
  );
  const got = (await page.innerText(".cv-score")).trim();
  const count = (mark: string) => rows.filter((r) => r.mark === mark).length;
  shot.seen[`paper ${score}`] = `${got}: ${rows.map((r) => r.mark).join(", ")}`;
  shot.expect(
    got === score && count("wrong") === wrong && count("unknown") === untaught,
    `the captions need ${score} with ${wrong} wrong and ${untaught} never taught; the paper says ${got}, ${count("wrong")} and ${count("unknown")}`,
  );
  shot.expect((await page.locator(".cv-paper__note").count()) === 0, "the re-read before the quiz did not run");
  return rows;
}

/** The product's own switch in the top bar. The goldfish and the lesson keep the lesson's language; the paper's words change. */
async function switchTo(page: Page, lang: "vi" | "en") {
  await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".cv-top button")].at(-1)!.click());
  await page.waitForFunction((title) => document.querySelector(".cv-paper__head h2")?.textContent === title, lang === "en" ? "QUIZ" : "BÀI KIỂM TRA");
}

const fold = (page: Page, ...names: string[]) =>
  page.evaluate((on) => {
    for (const name of ["film-fold", "film-fold-end"]) document.documentElement.classList.toggle(name, on.includes(name));
  }, names);

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "");

// ---------- the sections ----------

async function solo(shot: Take) {
  const { page } = shot;
  await page.goto(`${base}/teach/NUOC-1001`);
  await page.waitForLoadState("load");
  await sleep(1000); // typing before React is ready would be lost
  await page.fill("#cv-name", "Minh");
  await page.keyboard.press("Enter");
  await page.waitForSelector("#cv-typed");
  await settle(page);

  await shot.roll();
  await sleep(1600);
  await teach(shot, "s1", 1);
  await sleep(1900);
  await teach(shot, "s2", 2);
  await sketched(page, "khói");
  await quiet(page);
  await sleep(1600); // the picture is looked at, and the caption at the answer has its time before the cut
  shot.mark("s2.end");
  await teach(shot, "s3", 3);
  await quiet(page);
  await sleep(300);
  await teach(shot, "s4", 4);
  await quiet(page);
  await sleep(200);
  shot.mark("s4.quiet");
  await sleep(2150);
  await teach(shot, "c1", 4);
  await sleep(1900);

  await quiz(shot, "quiz1");
  await sleep(300);
  const says = await fishSays(page);
  shot.seen["beside the paper"] = says;
  shot.expect(FISH.paper.test(says), `the caption gives another line than the goldfish's beside the paper: ${says}`);
  const rows = await readPaper(shot, "3/6", 1, 2);
  await drawn(page, `${TALL}:nth-child(2)`);
  shot.expect(rows[1].mark === "wrong" && rows[1].text.includes("khói"), `question 2 should be the wrong answer about smoke: ${rows[1].text}`);
  shot.expect(rows[4].mark === "unknown" && rows[5].mark === "unknown", "the last two questions should be the two never taught");
  for (const quote of await page.locator(`${TALL} .cv-q__why q`).allInnerTexts()) {
    shot.expect(!plain(SAY.c1).includes(plain(quote).trim()), `an answer quotes the demand for full marks: ${quote}`);
  }
  await shot.until("quiz1.marked", 3.2);

  const q2 = { show: [`${TALL}:nth-child(2)`], scale: 1.78, whole: true };
  shot.mark("q2.moving");
  await frame(page, q2);
  shot.mark("q2.there");
  await shot.until("q2.moving", 4.15);
  shot.mark("last.moving");
  await frame(page, { show: [`${TALL}:nth-child(5)`, `${TALL}:nth-child(6)`], scale: 1.78 });
  shot.mark("last.there");
  const questions = await page.locator(".cv-parent li").allInnerTexts();
  await shot.until("last.moving", 3.85);

  // The parent's card, whole. The caption says what its first question is about.
  shot.mark("parent.moving");
  const card = ".cv-parent";
  shot.seen["the parent's card"] = `${await page.innerText(`${card} h3`)}: ${questions.join(" / ")}`;
  shot.expect(questions.length === 3 && questions[0] === "Con ơi, mây trên trời làm bằng gì vậy?", `the card does not start with the wrong idea: ${questions.join(" / ")}`);
  await frame(page, { show: [card], scale: 1.8, whole: true });
  shot.mark("parent.there");
  await shot.until("parent.moving", 4.1);
  shot.mark("parent.end");

  // The opening of the film: the same marked paper, a moment later, nothing taught in between.
  await switchTo(page, "en");
  await fold(page, "film-fold");
  await frame(page, { show: [".cv-paper", ".cv-quiz__side .cv-fishbox"], scale: 2, whole: true }, 0);
  await sleep(700);
  const row = (await page.innerText(`${TALL}:nth-child(2)`)).replace(/\s+/g, " ");
  shot.seen["the opening"] = `${await page.innerText(".cv-score")} · ${row}`;
  shot.expect(/^✗ Q2\. .+ Wrong · Because you said: .*khói/.test(row), `the opening needs the wrong answer about smoke: ${row}`);
  shot.expect((await fishSays(page)) === says, "the goldfish says something else in the opening");
  await clean(page);
  shot.mark("opening.top");
  await shot.keepBoxes("opening.top");
  await shot.until("opening.top", 5.2);
  shot.mark("opening.moving");
  await frame(page, { show: [".cv-paper__marking", `${TALL}:nth-child(2)`], scale: 2.5, whole: true });
  shot.mark("opening.q2");
  await shot.until("opening.top", 7.5);
  shot.mark("opening.end");

  await fold(page);
  await switchTo(page, "vi");
  await frame(page, null, 0);
  await sleep(500);
  await press(page, ".cv-actions .cv-btn--go", () => shot.mark("again.pressed"));
  await page.waitForSelector("#cv-typed");
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(250);
  const taught = await counted(page);
  shot.expect(taught === 4, `teaching again should start from the four ideas taught, not ${taught}`);
  await teach(shot, "r1", 4);
  await quiet(page);
  await shot.until("r1.answered", 2.3);
  await teach(shot, "r2", 5);
  await quiet(page);
  await sleep(300);
  await teach(shot, "r3", 6);
  await quiet(page);
  await sleep(200);
  await quiz(shot, "quiz2");
  await readPaper(shot, "6/6", 0, 0);
  await sleep(300);
  shot.seen["beside the second paper"] = await fishSays(page);
  shot.expect(FISH.allRight.test(shot.seen["beside the second paper"]), `not the goldfish's line for a paper all right: ${shot.seen["beside the second paper"]}`);
  await sleep(3100);
  shot.mark("solo.end");

  // For the end card: the same paper and the same goldfish, one above the other.
  await switchTo(page, "en");
  await fold(page, "film-fold", "film-fold-end");
  await frame(page, { show: [".cv-paper", ".cv-quiz__side .cv-fishbox"], scale: 2, whole: true }, 0);
  await sleep(900);
  await shot.keepStill([".cv-paper", ".cv-quiz__side .cv-fishbox"]);
  await sleep(300);
}

/** What the sample board says it holds once a session has been added to it (src/lib/i18n/teacher-strings.ts, "bd.tab"). */
const TAB_ONLY = "Sample class (made-up) + the session just taught (kept in this tab only)";

async function wholeClass(shot: Take) {
  const { page } = shot;
  // The development server builds a page at its first visit; nobody should wait for that in the film.
  await page.goto(`${base}/board/NUOC-1001?key=sample`);
  await page.waitForSelector(".cv-bd__first");
  // The film shows this name beside these words as the session's own, so they must not be there before it.
  const wrong = PUPILS[4];
  shot.expect(!(await ideasOnBoard(page)).some((i) => i.said.some((s) => saidBy(s, wrong.name, SAY[wrong.says]))), `the sample board has ${wrong.name} with the typed words before the session`);
  await page.goto(`${base}/room/NUOC-1001?key=sample&mode=one`);
  await page.waitForSelector(".cv-list");
  await sleep(1000);
  await page.click(".cv-list .cv-link"); // "Fill in the sample class (made-up names)"
  await page.click(".cv-list button[type=submit]");
  await page.waitForSelector(".cv-one__class");
  await settle(page);
  shot.expect((await page.innerText(".cv-top__title")).includes("Sample class: made-up pupils"), "the top bar does not say that the class is made up");
  const pupil = (name: string) => `.cv-chip:has-text("${name}")`;
  const under = async (name: string, sentence: string) => {
    const last = (await page.locator(".cv-one__said").last().innerText()).replace(/\s+/g, " ");
    shot.expect(last.startsWith(name) && last.includes(sentence), `the sentence should be under ${name}: ${last}`);
  };

  await shot.roll();
  await sleep(4550); // the first caption is about every class, not about this tap: it is read first
  for (const [i, { name, says }] of PUPILS.entries()) {
    shot.mark(`tap${i + 1}.moving`);
    await press(page, pupil(name), () => shot.mark(`tap${i + 1}.pressed`));
    await teach(shot, says, i + 1);
    await under(name, SAY[says]);
    if (i < 4) await quiet(page);
    if (i === 0) await sleep(1000);
    if (i !== 3) continue;
    shot.mark(`${says}.quiet`);
    await sleep(2300); // long enough to see that four have had a turn
  }
  await shot.until(`${wrong.says}.answered`, 3.3); // the joke needs its time, and the goldfish's answer too

  await quiz(shot, "quiz");
  await sleep(300);
  const rows = await readPaper(shot, "4/6", 1, 1);
  await drawn(page, `${TALL}:nth-child(2)`);
  shot.seen["beside the class paper"] = await fishSays(page);
  shot.expect(FISH.paper.test(shot.seen["beside the class paper"]), `not the goldfish's line for one wrong answer: ${shot.seen["beside the class paper"]}`);
  rows.forEach((row, i) => (shot.seen[`question ${i + 1}`] = row.text));
  // In the order of the lesson's ideas: who taught 1, 3, 4 and 6; 2 is the clouds; 5 nobody taught.
  for (const [q, { name }] of [[0, PUPILS[0]], [2, PUPILS[1]], [3, PUPILS[2]], [5, PUPILS[3]]] as const) {
    shot.expect(rows[q].mark === "right" && rows[q].text.includes(`Because ${name} said:`), `question ${q + 1} should name ${name}: ${rows[q].text}`);
  }
  shot.expect(rows[1].mark === "wrong" && rows[1].text.includes("Because a classmate said:") && rows[1].text.includes("bông gòn"), `question 2 should say "a classmate", and cotton wool: ${rows[1].text}`);
  shot.expect(!rows[1].text.includes(wrong.name), "the wrong answer names the pupil");
  await shot.until("quiz.marked", 1.9);
  shot.mark("q1.moving");
  await frame(page, { show: [`${TALL}:nth-child(1)`], scale: 1.78, y: 0.12 });
  shot.mark("q1.there");
  await shot.until("q1.moving", 3.95);
  shot.mark("q2.moving");
  await frame(page, { show: [`${TALL}:nth-child(2)`], scale: 1.78, y: 0.5, whole: true }, 700);
  shot.mark("q2.there");
  await shot.until("q2.moving", 3.5);
  // Questions 3 and 4 name two of the three pupils that the marked cut left out, with what each one said.
  shot.mark("q4.moving");
  await frame(page, { show: [`${TALL}:nth-child(3)`, `${TALL}:nth-child(4)`], scale: 1.78, y: 0.5 }, 700);
  shot.mark("q4.there");
  await shot.until("q4.there", 2.3);
  shot.mark("class.end");
  await toBoard(shot, wrong.name, SAY[wrong.says]);
}

interface Said { quote: string; names: string[]; tag: string }

/** The ideas under "Re-teach first", with the quotes that are open to see. */
const ideasOnBoard = (page: Page): Promise<{ text: string; said: Said[] }[]> =>
  page.$$eval(".cv-bd__first ol > li", (all) =>
    all.map((li) => ({
      text: (li as HTMLElement).innerText.replace(/\s+/g, " "),
      said: [...li.querySelectorAll(".cv-bd__said > ul > li")].map((s) => ({
        quote: s.querySelector("q")!.textContent!,
        names: s.querySelector("span")!.textContent!.trim().split(", "),
        tag: s.querySelector(".cv-bd__just")?.textContent ?? "",
      })),
    })),
  );

const saidBy = (s: Said, name: string, sentence: string) => plain(sentence).includes(plain(s.quote).trim()) && s.names.includes(name);

/** The teacher's tap on the result, then the board it opens: it must carry this session. */
async function toBoard(shot: Take, name: string, sentence: string) {
  const { page } = shot;
  const link = ".cv-quiz__side .cv-toboard a";
  shot.expect((await page.innerText(link)).trim() === "See it on the sample board", "the result has no way to the sample board");
  const note = await page.innerText(".cv-quiz__side .cv-toboard");
  shot.expect(note.includes("The board names pupils: not for the class screen."), `the caption repeats a line that is not beside the button: ${note}`);
  await frame(page, { show: [".cv-quiz__side .cv-actions", ".cv-quiz__side .cv-toboard"], scale: 1.5, x: 0.9 });
  await press(page, link, () => shot.mark("board.pressed"));
  await page.waitForSelector(".cv-bd__first");
  shot.mark("board.there");
  const label = (await page.innerText(".cv-bd__sample")).trim();
  shot.seen["the board's label"] = label;
  shot.expect(label === TAB_ONLY, `the board does not say that it holds the session: ${label}`);
  const head = (await page.innerText(".cv-bd__head p")).trim();
  shot.seen["the board's head"] = head;
  shot.expect(/\b34 pupils\b/.test(head), `the caption says 34 pupils: ${head}`);
  // The idea that has this pupil's sentence, among the quotes that are open to see.
  const ideas = await ideasOnBoard(page);
  const at = ideas.findIndex((i) => i.said.some((s) => saidBy(s, name, sentence)));
  shot.expect(at >= 0, `the board does not show ${name} with the words "${sentence}"`);
  shot.seen["the idea about clouds"] = ideas[at].text;
  shot.expect(/tạo thành mây/.test(ideas[at].text) && /\d+ taught it wrong/.test(ideas[at].text), `not the idea about clouds, or no count: ${ideas[at].text}`);
  const line = ideas[at].said.findIndex((s) => saidBy(s, name, sentence));
  const said = ideas[at].said[line];
  shot.seen["the sentence just taught"] = `“${said.quote}” ${said.names.join(", ")} [${said.tag}]`;
  shot.expect(said.tag === "just taught" && said.names.join() === name, `${name}'s sentence is not tagged, or not alone: ${JSON.stringify(said)}`);
  const added = (await page.locator(".cv-bd__head p").allInnerTexts()).find((p) => p.startsWith("Just taught")) ?? "";
  shot.seen["what the session added"] = added;
  shot.expect(added === "Just taught: 5 pupils, 5 sentences, 1 of them wrong", `the caption quotes another line: ${added}`);
  await clean(page);
  await shot.until("board.there", 0.4);
  await frame(page, { show: [".cv-bd__head p a", ".cv-bd__sample"], scale: 2, x: 0.12, y: 0.42 });
  shot.mark("label.there");
  await shot.until("board.there", 3.5); // eight seconds for the whole board
  const idea = `.cv-bd__first ol > li:nth-child(${at + 1})`;
  shot.mark("idea.moving");
  await frame(page, { show: [idea], scale: 1.14 });
  shot.mark("idea.there");
  await shot.until("idea.there", 1.1); // where the idea stands and its counts, then the sentence and its tag
  await frame(page, { show: [`${idea} .cv-bd__said`], scale: 2.2 }, 700);
  shot.mark("said.there");
  await shot.until("board.there", 7.8);
  shot.mark("board.end");
  await sleep(200);
}

/** One paid call per take. */
async function make(shot: Take) {
  const { page } = shot;
  const inPage = (s: string) => s.replace(/\s+/g, " ").trim();
  await page.goto(`${base}/make`);
  await page.waitForSelector("#cv-text");
  await sleep(1000);
  await page.fill("#cv-text", PASTED);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await settle(page);
  const go = ".cv-mk__form button[type=submit]";
  await frame(page, { show: ['label[for="cv-text"]', "#cv-text", go], scale: 1.45, whole: true }, 0);
  await sleep(300);
  await clean(page);

  await shot.roll();
  await sleep(1350);
  await press(page, go, () => shot.mark("make.pressed"));
  await page.waitForSelector(".cv-mk__points li, .cv-mk__error");
  shot.mark("make.made");
  shot.expect((await page.locator(".cv-mk__error").count()) === 0, "no lesson was made");
  const card = (n: number) => `.cv-mk__points li:nth-child(${n})`;
  const quotes = (await page.locator(".cv-mk__quote q").allInnerTexts()).map(inPage);
  const ideas = await page.locator(".cv-mk__points li").count();
  shot.seen["the lesson"] = `${await page.innerText(".cv-mk__lesson h2")}: ${ideas} ideas; from the text: ${quotes.join(" | ")}`;
  shot.expect(ideas >= 4 && quotes.length === ideas, `${quotes.length} of ${ideas} ideas have a sentence of the text`);
  for (const quote of quotes) shot.expect(plain(PASTED).includes(plain(quote).trim()), `not in the pasted text: ${quote}`);
  // The links beside the lesson carry this computer's address: they stay out of the picture.
  const close = { scale: 1.5, x: 0.84 };
  await frame(page, { ...close, show: [".cv-mk__lesson h2", card(1)], y: 0.06 }, 0);
  await sleep(250);
  await clean(page);
  shot.mark("cards.there");
  await sleep(1700);
  await frame(page, { ...close, show: [card(2), card(3)], y: 0.5 }, 1200);
  await sleep(1700);
  await clean(page);
  shot.mark("make.end");
  await sleep(200);
}

// ---------- the run ----------

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? "/opt/google/chrome/chrome",
  headless: true,
  args: [
    "--autoplay-policy=no-user-gesture-required",
    // Without this the screencast is 1320 pixels wide whatever the page's own scale factor.
    `--force-device-scale-factor=${WINDOW.scale}`,
  ],
});
const SECTIONS: Record<SectionId, [lang: "vi" | "en", run: (shot: Take) => Promise<void>]> = {
  solo: ["vi", solo],
  class: ["en", wholeClass],
  make: ["en", make],
};
let failed = false;
try {
  for (const section of wanted) {
    const [lang, run] = SECTIONS[section];
    let good = false;
    for (let n = 1; n <= tries && !good; n++) {
      console.log(`--- ${section}, try ${n}`);
      const page = await newPage(browser, lang);
      const shot = new Take(section, page);
      try {
        await run(shot);
        await shot.wrap();
        good = true;
      } catch (cause) {
        await shot.fail(cause);
      }
      await page.context().close();
    }
    if (!good) failed = true;
  }
} finally {
  console.log("model calls:", JSON.stringify(calls));
  await browser.close();
}
if (failed) {
  console.error("Not every section has a new good take; an older good one, if there was one, is still there.");
  process.exitCode = 1;
} else if (build) {
  const script = fileURLToPath(new URL("./build.mts", import.meta.url));
  execFileSync("nice", ["-n", "15", "npx", "tsx", script, ...(address ? ["--address", address] : [])], { stdio: "inherit" });
}
