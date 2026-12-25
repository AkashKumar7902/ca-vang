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

  async home({ page, base, shot }) {
    await page.goto(base);
    await page.waitForTimeout(1200);
    await shot("top");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);
    await shot("bottom");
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
