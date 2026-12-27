// Hero pictures for comparing the site with design/hero.html.
// Usage: node scripts/hero-shots.mjs design http://localhost:3130/design/hero.html
//        node scripts/hero-shots.mjs site http://localhost:3128/
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const [name, url] = process.argv.slice(2);
mkdirSync("screenshots/hero", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const shots = [
  [1440, 860, [1, 2, 2.7, 6]],
  [1366, 700, [6]],
  [390, 844, [1, 2, 2.7, 6]],
];
await Promise.all(
  shots.map(async ([width, height, times]) => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: width < 900 ? 2 : 1 });
    page.on("console", (m) => m.type() === "error" && console.log(width, m.text().slice(0, 300)));
    page.on("pageerror", (e) => console.log(width, "pageerror", e.message.slice(0, 300)));
    await page.goto(url);
    await page.waitForFunction(() => window.READY, null, { timeout: 40000 });
    for (const t of times) {
      await page.evaluate((s) => window.SEEK(s), t);
      await page.waitForTimeout(t > 3 ? 3200 : 250);
      await page.addStyleTag({ content: "nextjs-portal { display: none }" });
      await page.screenshot({ path: `screenshots/hero/${name}-${width}-${t}.png` });
    }
    const size = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, window.PATH]);
    console.log(name, width, ...size);
    await page.screenshot({ path: `screenshots/hero/${name}-${width}-full.png`, fullPage: true });
  }),
);
await browser.close();
