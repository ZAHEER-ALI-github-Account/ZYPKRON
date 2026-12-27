// One long picture of the Home page per size, plus the chest closed, half open and open.
// Usage: node scripts/home-full.mjs [base] [folder]
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const [base = "http://localhost:3127", out = "screenshots/approval-home"] = process.argv.slice(2);
mkdirSync(`${out}/parts`, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const SIZES = [[1440, 860], [1366, 700], [390, 844], [360, 740]];
const shoot = async ([width, height]) => {
  const phone = width < 900;
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone });
  page.on("console", (m) => m.type() === "error" && console.log(width, m.text().slice(0, 200)));
  page.on("pageerror", (e) => console.log(width, e.message));
  await page.goto(base);
  await page.locator("canvas[data-robot][data-ready]").waitFor();
  await page.waitForTimeout(5500);
  await page.screenshot({ path: `${out}/parts/${width}-0.png` });
  const sections = page.locator("main > section");
  const chest = async (name, part, wait) => {
    await sections.nth(2).evaluate((e, p) => scrollTo({ top: e.getBoundingClientRect().top + scrollY + (e.offsetHeight - innerHeight) * p, behavior: "instant" }), part);
    await page.waitForTimeout(wait);
    await page.screenshot({ path: `${out}/chest-${name}-${width}.png` });
  };
  await chest("0-robot", 0.03, 3500);
  await chest("1-closed", 0.235, 1500);
  await chest("2-half-open", 0.31, 1500);
  await chest("3-open", 0.45, 2300);
  await chest("4-rounds", 0.62, 2000);
  await chest("5-sealing", 0.85, 1500);
  await page.addStyleTag({ content: "header { display: none !important }" });
  for (const i of [1, 3, 4, 5, 6, 7]) {
    await sections.nth(i).scrollIntoViewIfNeeded();
    await page.waitForTimeout(i === 1 ? 4500 : i === 3 ? 2600 : 1200);
    await sections.nth(i).screenshot({ path: `${out}/parts/${width}-${i}.png` });
  }
  await page.locator("footer").screenshot({ path: `${out}/parts/${width}-9.png` });
  console.log(width, "scroll width", await page.evaluate(() => document.documentElement.scrollWidth));
  await page.close();
};
await Promise.all(SIZES.map(shoot));
await browser.close();
