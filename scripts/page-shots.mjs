// Pictures of all pages at laptop and phone size. Usage: node scripts/page-shots.mjs [base] [paths...]
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const [base = "http://localhost:3128", ...only] = process.argv.slice(2);
mkdirSync("screenshots/pages", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
await Promise.all(
  [1440, 360].map(async (width) => {
    const phone = width < 900;
    const page = await browser.newPage({ viewport: { width, height: phone ? 780 : 860 }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone });
    page.on("console", (m) => m.type() === "error" && console.log(width, m.text().slice(0, 300)));
    page.on("pageerror", (e) => console.log(width, "pageerror", e.message.slice(0, 300)));
    for (const path of only.length ? only : ["app", "visualize", "lab", "about"]) {
      await page.goto(`${base}/${path}`);
      await page.locator("canvas[data-robot][data-ready], .stage[data-ready]:not([data-away])").first().waitFor({ timeout: 40000 });
      await page.addStyleTag({ content: "nextjs-portal { display: none }" });
      await page.waitForTimeout(2200);
      await page.screenshot({ path: `screenshots/pages/${path || "home"}-${width}.png` });
    }
    await page.close();
  }),
);
await browser.close();
