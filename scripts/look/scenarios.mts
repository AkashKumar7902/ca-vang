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

async function openDrive({ page, base, phone }: Stage) {
  if (!phone) await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(base);
  await page.addStyleTag({ content: "nextjs-portal { display: none }" }); // the dev server's badge sits on the button
}
const paper = async (page: Page) => {
  await page.waitForSelector(".dr-slip", { timeout: 60_000 });
  await page.waitForTimeout(900);
};
const toDock = async (stage: Stage) => {
  await openDrive(stage);
  await stage.page.waitForTimeout(500);
  await stage.page.keyboard.press("Escape"); // ends the pre-roll
  await stage.page.waitForSelector(".dr-dock");
};

/** The first eight seconds: somebody else's words, the ride, the ticket. */
scenarios.intro = async (stage) => {
  await openDrive(stage);
  await stage.page.waitForTimeout(3200);
  await stage.shot("ride");
  await paper(stage.page);
  await stage.shot("ticket");
};

/** Ready sentences only, nothing sent to the model: fined, asked, answered, passed. */
scenarios.home = async (stage) => {
  const { page, shot } = stage;
  await toDock(stage);
  await shot("ready");
  await page.click(".dr-chip >> nth=0");
  await page.waitForTimeout(2100);
  await shot("ride");
  await paper(page);
  await shot("fined");
  await page.click(".dr-slip .cv-btn--go");
  await page.click(".dr-chip >> nth=0"); // half a rule
  await page.waitForSelector(".dr-dock");
  await page.waitForTimeout(500);
  await shot("asks");
  await page.click(".dr-chip >> nth=0");
  await paper(page);
  await shot("passed");
};

/** The test and its sheet, for somebody who has had their first ticket. */
scenarios.test = async (stage) => {
  const { page, shot } = stage;
  await page.addInitScript(() => sessionStorage.setItem("cavang.drive.shown", "2"));
  await toDock(stage);
  await page.click(".dr-chip >> nth=0");
  await paper(page);
  await page.click(".dr-slip .cv-btn--go");
  await page.click(".dr-test");
  await page.waitForTimeout(7000);
  await shot("riding");
  await page.click(".dr-test");
  await page.waitForSelector(".dr-sheet");
  await page.waitForTimeout(900);
  await shot("sheet");
};

/** A sentence typed and read for real. Costs one reading. */
scenarios.told = async (stage) => {
  const { page, shot } = stage;
  await toDock(stage);
  await page.fill(".dr-field", process.env.SAY ?? "Đèn đỏ thì cứ quẹo phải, chạy chậm là được");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(700);
  await shot("reading");
  await page.waitForSelector('[data-phase="driving"]', { timeout: 60_000 });
  await page.waitForTimeout(2000);
  await shot("ride");
  await page.waitForSelector('[data-phase="verdict"]');
  await page.waitForTimeout(900);
  await shot("verdict");
};
