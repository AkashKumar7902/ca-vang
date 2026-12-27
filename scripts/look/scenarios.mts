import type { BrowserContext, Page } from "playwright-core";

export interface Stage {
  page: Page;
  context: BrowserContext;
  base: string;
  phone: boolean;
  shot(label: string, target?: Page): Promise<void>;
}

async function say(page: Page, text: string) {
  await page.fill("#cv-typed", text);
  await page.keyboard.press("Enter");
}

/** Waits until the goldfish has answered the words just sent. */
async function heard(page: Page, beliefs: number) {
  await page.waitForFunction((n) => document.querySelectorAll(".cv-nb__lines li").length >= n, beliefs, { timeout: 30_000 });
  await page.waitForTimeout(900);
}

export const scenarios: Record<string, (stage: Stage) => Promise<void>> = {
  async fish({ page, base, shot }) {
    await page.goto(`${base}/dev/fish`);
    await page.waitForTimeout(800);
    await shot("sheet");
  },

  /** The water-cycle lesson: one idea taught wrong, two never taught. */
  async teach({ page, base, shot }) {
    await page.goto(`${base}/teach/NUOC-1001`);
    await page.waitForSelector("#cv-name");
    await shot("name");
    await page.fill("#cv-name", "Minh");
    await page.keyboard.press("Enter");
    await page.waitForSelector("#cv-typed");
    await page.waitForTimeout(600);
    await shot("empty");
    await say(page, "nước ở sông ở biển á trời nắng nóng thì nó bay hơi lên trời");
    await heard(page, 1);
    await shot("one");
    await say(page, "rồi mây là khói bay lên tụ lại đó");
    await heard(page, 2);
    await say(page, "mấy hạt nước trong mây nó to lên nặng quá thì rớt xuống thành mưa");
    await heard(page, 3);
    await say(page, "nước mưa thì chảy ra sông ra biển á còn một ít thì thấm xuống đất");
    await heard(page, 4);
    await shot("four");
    await page.click(".cv-btn--quiz");
    await page.waitForSelector(".cv-paper", { timeout: 40_000 });
    await page.waitForTimeout(6500);
    await shot("paper");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);
    await shot("paper-end");
  },
};

/** Opens the teaching screen only (no model call). */
scenarios.open = async ({ page, base, shot }) => {
  await page.goto(`${base}/teach/NUOC-1001`);
  await page.waitForSelector("#cv-name");
  await page.fill("#cv-name", "Minh");
  await page.keyboard.press("Enter");
  await page.waitForSelector("#cv-typed");
  await page.waitForTimeout(700);
  await shot("empty");
};

/* ------------------------------------------------------------------ the driving screen */

/** Opens it for somebody who has come this far (the ladder: 0 never been here … 4 may take the exam). */
async function openDrive({ page, base, phone }: Stage, rung: number) {
  if (!phone) await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(rung === 0 ? `${base}/?fresh=1` : `${base}/?rung=${rung}`);
  await page.addStyleTag({ content: "nextjs-portal { display: none }" }); // the dev server's badge sits on the button
  await page.waitForSelector(".jn-canvas[data-ready]", { timeout: 40_000 });
}
const answers = (page: Page) => page.waitForSelector(".dr-chips[data-out]", { timeout: 40_000 });
const answer = async (page: Page, n: number) => {
  await answers(page);
  await page.waitForTimeout(400);
  await page.click(`.dr-say:not([data-leaving]) .dr-chip >> nth=${n}`);
};
const until = async (page: Page, state: string) => {
  await page.waitForSelector(`.dr[data-state="${state}"]`, { timeout: 60_000 });
  await page.waitForTimeout(900);
};

/** The first seconds: what this is, somebody else's words, their ride, their ticket. */
scenarios.intro = async (stage) => {
  const { page, shot } = stage;
  await openDrive(stage, 0);
  await page.waitForTimeout(700);
  await shot("headline");
  await page.waitForSelector(".dr-h1", { state: "detached" });
  await page.waitForTimeout(1500);
  await shot("ride");
  await page.waitForSelector(".dr-slip", { timeout: 60_000 });
  await page.waitForTimeout(900);
  await shot("example");
};

/** Ready answers only, nothing sent to the model: fined, why, half a rule, the whole of it, onward. */
scenarios.home = async (stage) => {
  const { page, shot } = stage;
  await openDrive(stage, 1);
  await answers(page);
  await page.waitForTimeout(600);
  await shot("asked");
  await answer(page, 0);
  await page.waitForTimeout(2000);
  await shot("ride");
  await until(page, "ticket");
  await shot("fined");
  await page.click(".dr-why");
  await page.waitForTimeout(400);
  await shot("why");
  await page.click(".dr-slip .cv-btn--go");
  await answer(page, 1); // half a rule
  await page.waitForSelector('.dr[data-phase="verdict"]', { timeout: 30_000 });
  await answers(page);
  await page.waitForTimeout(500);
  await shot("asks");
  await answer(page, 0);
  await until(page, "pass");
  await shot("passed");
  await until(page, "onward");
  await shot("onward");
};

/** The exam and its sheet, for somebody who has taught one junction. */
scenarios.test = async (stage) => {
  const { page, shot } = stage;
  await openDrive(stage, 4);
  await answer(page, 2);
  await until(page, "pass");
  await answers(page);
  await page.click(".dr-route button");
  await page.waitForTimeout(500);
  await shot("places");
  await page.click(".dr-test");
  await page.waitForTimeout(6000);
  await shot("riding");
  await page.click(".dr-skip");
  await until(page, "sheet");
  await shot("sheet");
};

/** A sentence typed and read for real. Costs one reading. */
scenarios.told = async (stage) => {
  const { page, shot } = stage;
  await openDrive(stage, 3);
  await answers(page);
  if (!(await page.isVisible(".dr-field"))) await page.click(".dr-small"); // the keyboard
  await page.fill(".dr-field", process.env.SAY ?? "Đèn đỏ thì cứ quẹo phải, chạy chậm là được");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(700);
  await shot("reading");
  await page.waitForSelector('[data-phase="driving"]', { timeout: 60_000 });
  await page.waitForTimeout(1500);
  await shot("ride");
  await page.waitForSelector('[data-phase="verdict"]');
  await page.waitForTimeout(900);
  await shot("verdict");
};
