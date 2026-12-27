// The product screenshots for the pitch deck, the README and the contest gallery, written to pitch/shots/.
// What each one must show is in pitch/shots/README.md.
//   npx tsx scripts/look/deck-shots.mts [home teach phone board room make class tryout] [--base http://localhost:3457] [--out dir]
// No names = the whole set. Needs a running dev server with the model key.
// Makes real model calls: 18 live listening calls, 4 quizzes and 1 paid lesson.
import { chromium, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from "playwright-core";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const flag = (name: string, fallback: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : fallback;
};
const base = flag("--base", "http://localhost:3457");
const out = flag("--out", fileURLToPath(new URL("../../pitch/shots", import.meta.url)));
mkdirSync(out, { recursive: true });

// The wrong one is last, so that the goldfish's last line quotes it.
const SAID = [
  "nước ở sông ở biển á trời nắng nóng thì nó bay hơi lên trời",
  "mấy hạt nước trong mây nó to lên nặng quá thì rớt xuống thành mưa",
  "nước mưa thì chảy ra sông ra biển á còn một ít thì thấm xuống đất",
  "rồi mây là khói bay lên tụ lại đó",
];
/**
 * Who says them on the class screen: four names of the made-up sample class. The last one, who says
 * the wrong sentence, never mentioned clouds in that class (samples/classes.ts), so the board can
 * only have the sentence beside this name from the session just taught.
 */
const TAPPED = ["Gia Minh", "Bảo Anh", "Khánh Linh", "Trúc Lam"];
const BOOK =
  "Cây xanh tự tạo ra thức ăn cho mình. Quá trình đó gọi là quang hợp và diễn ra chủ yếu ở lá. Lá có màu xanh vì chứa chất diệp lục, chất này hấp thụ năng lượng của ánh sáng mặt trời. Rễ hút nước từ đất, nước theo thân đi lên lá. Lá lấy khí các-bô-níc từ không khí qua những lỗ rất nhỏ gọi là khí khổng. Nhờ năng lượng ánh sáng, cây biến nước và khí các-bô-níc thành đường và khí ô-xi. Cây dùng đường để lớn lên, còn khí ô-xi thoát ra ngoài không khí.";

const DESKTOP: BrowserContextOptions = { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 2, locale: "en-US" };
const PHONE: BrowserContextOptions = { ...DESKTOP, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

const calls: Record<string, number> = {};
const browser: Browser = await chromium.launch({
  executablePath: process.env.CHROME ?? "/opt/google/chrome/chrome",
  headless: true,
  args: ["--autoplay-policy=no-user-gesture-required"],
});

async function fresh(options: BrowserContextOptions): Promise<BrowserContext> {
  const context = await browser.newContext(options);
  context.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (r.method() === "POST" && path.startsWith("/api/")) calls[path] = (calls[path] ?? 0) + 1;
  });
  context.on("response", (r) => {
    if (r.url().includes("/api/") && !r.ok()) console.log("[api]", r.status(), r.url());
  });
  context.on("page", (page) => {
    page.on("console", (m) => {
      if (m.type() === "error") console.log("[console.error]", m.text().slice(0, 300));
    });
    page.on("pageerror", (e) => console.log("[pageerror]", e.message.slice(0, 300)));
  });
  return context;
}

async function shot(page: Page, file: string) {
  await page.bringToFront();
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" }); // the Next.js dev badge
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForTimeout(400);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (wide > 0) console.log(`WRONG: ${file} page is ${wide}px too wide`);
  const local = await page.evaluate(() => {
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = texts.nextNode(); node; node = texts.nextNode()) {
      const el = node.parentElement!;
      const box = el.getBoundingClientRect();
      const seen = el.checkVisibility({ visibilityProperty: true }) && box.bottom > 0 && box.top < window.innerHeight;
      if (seen && node.textContent?.includes(window.location.host)) return node.textContent;
    }
    return null;
  });
  if (local) throw new Error(`${file}: a local address is in the frame: ${local}`);
  await page.screenshot({ path: `${out}/${file}` });
  console.log("saved", file);
}

type Size = [width: number, height: number];
/** Windows of the same shape as 1366 by 768, for a picture the deck shows whole. */
const WIDER: Size[] = [[1366, 768], [1440, 810], [1472, 828], [1504, 846], [1536, 864], [1600, 900], [1664, 936], [1728, 972]];
const taller = (width: number, from: number): Size[] => Array.from({ length: 30 }, (_, i) => [width, from + i * 16]);

/** Takes the first window in the list in which none of these boxes has anything scrolled out of sight. */
async function grow(page: Page, sizes: Size[], boxes: string): Promise<void> {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(900);
    const whole = await page.evaluate(
      (selector) => [...document.querySelectorAll(selector)].every((e) => e.scrollHeight - e.clientHeight <= 1),
      boxes,
    );
    if (whole) return console.log(`window for ${boxes}: ${width} by ${height}`);
  }
  throw new Error(`no window in the list shows the whole of ${boxes}`);
}

const lines = (page: Page) => page.locator(".cv-nb__lines li").count();

const blur = (page: Page) =>
  page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    window.scrollTo(0, 0);
  });

/** What the screen says, as a reader gets it: for the log, and to compare with the shot list. */
async function words(page: Page, label: string) {
  console.log(`--- words on ${label}\n${await page.innerText("body")}\n---`);
}

/** The paper the four sentences must earn: 3 of 6, question 2 wrong, 5 and 6 never taught. */
async function rightPaper(page: Page) {
  const rows = await page.locator(".cv-paper__rows > li").allInnerTexts();
  const marks = rows.map((r) => (/Never taught/i.test(r) ? "-" : /\bWrong\b/i.test(r) ? "x" : "v")).join("");
  if (marks !== "vxvv--") throw new Error(`paper: marks are ${marks}, not vxvv--`);
}

/** Opens the lesson as Minh and teaches the four sentences. False if the goldfish left one out. */
async function teach(page: Page): Promise<boolean> {
  await page.goto(`${base}/teach/NUOC-1001`);
  await page.fill("#cv-name", "Minh");
  await page.keyboard.press("Enter");
  await page.waitForSelector("#cv-typed");
  await page.waitForTimeout(700);
  for (const [i, text] of SAID.entries()) {
    await page.fill("#cv-typed", text);
    await page.keyboard.press("Enter");
    try {
      await page.waitForFunction((n) => document.querySelectorAll(".cv-nb__lines li").length >= n, i + 1, { timeout: 40_000 });
    } catch {
      console.log(`not credited: "${text}" (${await lines(page)} lines); goldfish: ${await page.innerText(".cv-bubble")}`);
      return false;
    }
    await page.waitForTimeout(900);
    console.log(`said: ${text}\n  fish: ${await page.innerText(".cv-bubble")}`);
  }
  return true;
}

/** Up to three attempts, each in a new browser context. */
async function taught(options: BrowserContextOptions, then: (page: Page) => Promise<void>) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const context = await fresh(options);
    const page = await context.newPage();
    const ok = await teach(page);
    if (ok) await then(page);
    await context.close();
    if (ok) return console.log(`attempts: ${attempt}`);
  }
  throw new Error("the goldfish did not credit all four sentences in 3 attempts");
}

async function quiz(page: Page) {
  await page.click(".cv-btn--quiz");
  await page.waitForSelector(".cv-paper", { timeout: 60_000 });
  await page.waitForTimeout(7000);
  await page.waitForSelector(".cv-paper .cv-sketch:not([data-waiting]) > *", { state: "attached", timeout: 30_000 });
  await page.waitForTimeout(3500); // the strokes
  console.log(await page.innerText(".cv-paper"));
  await rightPaper(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  const crossed = await page.locator(".cv-paper__crossed").count();
  console.log(`crossed-out section on this paper: ${crossed ? "yes" : "no"}`);
}

const scenarios: Record<string, () => Promise<void>> = {
  async home() {
    const context = await fresh(DESKTOP);
    const page = await context.newPage();
    await page.goto(base);
    await page.waitForTimeout(2000);
    await shot(page, "01-home.png");
    await context.close();
  },

  async teach() {
    await taught(DESKTOP, async (page) => {
      await blur(page);
      await page.waitForSelector(".cv-nb__page .cv-sketch:not([data-waiting]) > *", { state: "attached", timeout: 30_000 });
      await page.waitForTimeout(3500);
      await grow(page, WIDER, ".cv-chalk, .cv-nb__scroll"); // all four sentences and all four notebook lines
      await words(page, "02");
      await shot(page, "02-teach.png");
      await page.setViewportSize(DESKTOP.viewport!);
      await quiz(page);
      await words(page, "03");
      await shot(page, "03-paper.png");
      // Question 2 to the top, so that as many of rows 2 to 6 as fit are in the frame.
      const seen = await page.evaluate(() => {
        const rows = [...document.querySelectorAll(".cv-paper__rows > li")];
        window.scrollBy(0, rows[1].getBoundingClientRect().top - 8);
        return rows.map((r, i) => `q${i + 1} ${Math.round(r.getBoundingClientRect().top)}..${Math.round(r.getBoundingClientRect().bottom)} ${r.className}`);
      });
      console.log("rows after scroll", seen.join("; "));
      await shot(page, "04-paper-rows.png");
    });
  },

  async phone() {
    await taught(PHONE, async (page) => {
      await blur(page);
      await shot(page, "05-teach-phone.png");
      await quiz(page);
      await shot(page, "06-paper-phone.png");
      // At phone size: on the wide screen the card is already in picture 04.
      const card = page.locator(".cv-parent");
      await card.evaluate((e) => e.scrollIntoView({ block: "center" }));
      await page.waitForTimeout(600);
      const box = (await card.boundingBox())!;
      if (box.y < 0 || box.y + box.height > PHONE.viewport!.height) throw new Error("card: not whole in the frame");
      if ((await card.locator("li").count()) !== 3) throw new Error("card: not three questions");
      await words(page, "16");
      await shot(page, "16-parent-card.png");
    });
  },

  async board() {
    const context = await fresh(DESKTOP);
    const page = await context.newPage();
    await page.goto(`${base}/board/NUOC-1001?key=sample`);
    await page.waitForSelector(".cv-bd", { timeout: 30_000 });
    await page.waitForTimeout(800);
    await words(page, "07");
    await shot(page, "07-board.png");
    await page.click(".cv-bd__grid > summary");
    await page.evaluate(() => document.querySelector(".cv-bd__grid")!.scrollIntoView());
    await shot(page, "08-board-grid.png");
    await context.close();
  },

  async room() {
    const context = await fresh(DESKTOP); // one context: the trial room links tabs of one profile only
    const open = async (query: string, phone = false) => {
      const page = await context.newPage();
      if (phone) await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${base}/room/NUOC-1001?${query}`);
      return page;
    };
    const teacher = await open("key=sample&mode=devices&as=t1");
    const minh = await open("as=p1");
    const lan = await open("as=p2", true);
    await teacher.waitForSelector(".cv-room__lobby");
    for (const [page, name] of [[minh, "Minh"], [lan, "Lan"]] as const) {
      await page.bringToFront();
      await page.fill("#cv-name", name);
      await page.keyboard.press("Enter");
    }
    await teacher.waitForFunction(() => document.querySelectorAll(".cv-room__joined li").length === 2, null, { timeout: 15_000 });
    await teacher.bringToFront();
    await teacher.click(".cv-room__lobby .cv-btn--go");
    for (const p of [minh, lan]) await p.waitForSelector("#cv-typed", { timeout: 10_000 });

    for (const [i, text] of SAID.entries()) {
      const pupil = i % 2 === 0 ? minh : lan;
      const before = await teacher.locator(".cv-bubble").innerText();
      const had = await lines(teacher);
      await pupil.bringToFront();
      await pupil.fill("#cv-typed", text);
      await pupil.keyboard.press("Enter");
      await teacher.waitForFunction((old) => document.querySelector(".cv-bubble")?.textContent !== old, before, { timeout: 40_000 });
      await teacher
        .waitForFunction((n) => document.querySelectorAll(".cv-nb__lines li").length > n, had, { timeout: 8_000 })
        .catch(() => console.log(`no new notebook line for: "${text}"`));
      await teacher.waitForTimeout(900);
      console.log(`said: ${text}\n  fish: ${await teacher.locator(".cv-bubble").innerText()}`);
    }
    const known = await lines(teacher);
    console.log("room notebook lines", known);
    if (known < 4) throw new Error("room: fewer than four notebook lines");
    for (const [page, file] of [[teacher, "09-room-teacher.png"], [lan, "10-room-pupil-phone.png"]] as const) {
      await page.bringToFront(); // hidden tabs do not animate
      await blur(page);
      await page.waitForTimeout(800);
      if (page === lan) await grow(lan, taller(390, 844), ".cv-chalk"); // the first sentence too
      await words(page, file);
      await shot(page, file);
    }
    await teacher.bringToFront();
    await quiz(teacher);
    // As tall as the page, so that the closed section under the paper is in the picture.
    await teacher.setViewportSize({ width: 1366, height: await teacher.evaluate(() => document.documentElement.scrollHeight) });
    await teacher.waitForTimeout(900);
    const only = (await teacher.locator(".cv-only").boundingBox())!;
    if (only.y + only.height > teacher.viewportSize()!.height) throw new Error("room: the teacher's section is not in the frame");
    console.log("window for 11", JSON.stringify(teacher.viewportSize()));
    await words(teacher, "11");
    await shot(teacher, "11-room-paper.png");
    await context.close();
  },

  /** One paid call. Never retried. */
  async make() {
    const context = await fresh(DESKTOP);
    const page = await context.newPage();
    await page.goto(`${base}/make`);
    await page.waitForTimeout(1200);
    await page.fill("#cv-text", BOOK);
    await page.locator("input[name=lang]").first().check(); // Vietnamese
    await page.click("form button[type=submit]");
    await page.waitForSelector(".cv-mk__points, .cv-mk__error", { timeout: 60_000 });
    if (await page.$(".cv-mk__error")) throw new Error(`make: ${await page.innerText(".cv-mk__error")}`);
    await page.waitForTimeout(1000);
    console.log(await page.innerText(".cv-mk__lesson"));
    await blur(page);
    // The two links carry this machine's address (and the board's private key). They are blanked
    // where they stand, so that nothing else on the page moves.
    await page.addStyleTag({ content: ".cv-mk__url { visibility: hidden !important; }" });
    await shot(page, "12-make.png");
    await context.close();
  },

  /** One screen, whole class (13), then the same session on the sample class board (15). */
  async class() {
    const context = await fresh(DESKTOP);
    const page = await context.newPage();
    await page.goto(`${base}/room/NUOC-1001?key=sample&mode=one`);
    await page.getByRole("button", { name: "Fill in the sample class (made-up names)" }).click();
    await page.getByRole("button", { name: "Start teaching" }).click();
    await page.waitForSelector("#cv-typed");
    await page.waitForTimeout(700);
    for (const [i, text] of SAID.entries()) {
      const before = await page.locator(".cv-bubble").innerText();
      await page.locator(".cv-chip").filter({ hasText: new RegExp(`^${TAPPED[i]}$`) }).click();
      await page.fill("#cv-typed", text);
      await page.keyboard.press("Enter");
      await page.waitForFunction((old) => document.querySelector(".cv-bubble")?.textContent !== old, before, { timeout: 40_000 });
      await page.waitForTimeout(1500);
      console.log(`${TAPPED[i]} said: ${text}\n  fish: ${await page.locator(".cv-bubble").innerText()}`);
    }
    await blur(page);
    await page.waitForTimeout(800);
    // Taller, so that each of the four sentences shows under its name. No wider window of the same
    // shape does it: the board's writing grows with the width.
    await grow(page, taller(1366, 768), ".cv-chalk");
    await words(page, "13");
    await shot(page, "13-one-screen.png");
    await page.setViewportSize(DESKTOP.viewport!);

    await quiz(page);
    await page.getByRole("link", { name: "See it on the sample board" }).click();
    await page.getByText("kept in this tab only").waitFor({ timeout: 30_000 });
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.scrollTo(0, 0));
    // The idea about clouds, and the pupil who typed the wrong sentence with those words.
    const clouds = page.locator(".cv-bd__point").filter({ hasText: "mây là khói" }).first();
    const theirs = clouds.locator(".cv-bd__said li").filter({ hasText: TAPPED[3] }).first();
    if (!(await theirs.isVisible())) await clouds.locator(".cv-bd__said summary").click(); // "n more"
    await theirs.waitFor({ state: "visible", timeout: 5_000 });
    await theirs.locator(".cv-bd__just").waitFor({ state: "visible", timeout: 5_000 }); // the tag beside the sentence
    // Scroll only as far as the pupil's words need, so that the label above stays in the frame.
    await page.evaluate(() => {
      (document.activeElement as HTMLElement | null)?.blur();
      window.scrollTo(0, 0);
    });
    const box = (await theirs.boundingBox())!;
    const over = box.y + box.height - 750;
    if (over > 0) await page.evaluate((by) => window.scrollBy(0, by), over);
    // The line about the session is the paragraph just above the label.
    const about = page.locator(".cv-bd__head p:has(+ .cv-bd__sample)");
    if (!/\S/.test(await about.innerText())) throw new Error("board: no line about the session");
    if ((await about.boundingBox())!.y < 0) throw new Error("board: the session's line and the pupil's words do not fit one frame");
    console.log("boxes for 15", JSON.stringify({ head: await page.locator(".cv-bd__head").boundingBox(), idea: await clouds.boundingBox() }));
    await words(page, "15");
    await shot(page, "15-class-on-board.png");
    await context.close();
  },

  /** What the first screen's button opens in English, after its first two ready-made sentences. */
  async tryout() {
    const context = await fresh(DESKTOP);
    const page = await context.newPage();
    await page.goto(`${base}/teach/PLANT-1002?try=1`);
    await page.waitForSelector(".cv-try__chip");
    await page.waitForTimeout(700);
    for (const i of [0, 1]) {
      await page.locator(".cv-try__chip").nth(i).click();
      await page.waitForFunction((n) => document.querySelectorAll(".cv-nb__lines li").length >= n, i + 1, { timeout: 40_000 });
      await page.waitForTimeout(1500);
      console.log(`fish: ${await page.innerText(".cv-bubble")}`);
    }
    await blur(page);
    await page.waitForTimeout(800);
    await words(page, "14");
    await shot(page, "14-tryout.png");
    await context.close();
  },
};

const wanted = args.length ? args : Object.keys(scenarios);
for (const name of wanted) if (!scenarios[name]) throw new Error(`scenario? one of: ${Object.keys(scenarios).join(", ")}`);

try {
  for (const name of wanted) {
    console.log(`--- ${name}`);
    try {
      await scenarios[name]();
    } catch (cause) {
      console.log("FAILED:", name, cause instanceof Error ? cause.message : cause);
      process.exitCode = 1;
      for (const context of browser.contexts()) await context.close();
    }
  }
} finally {
  console.log("POSTs to /api:", JSON.stringify(calls));
  await browser.close();
}
