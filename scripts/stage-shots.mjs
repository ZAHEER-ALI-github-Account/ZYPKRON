// The robot on the real pages, laptop and phone. Usage: node scripts/stage-shots.mjs
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = process.env.BASE_URL ?? "http://localhost:3128";
mkdirSync("screenshots/stage", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
for (const [name, options] of [
  ["1440", { viewport: { width: 1440, height: 900 } }],
  ["360", { viewport: { width: 360, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
]) {
  const page = await browser.newPage(options);
  page.on("console", (m) => m.type() === "error" && console.log(name, m.text().slice(0, 200)));
  page.on("pageerror", (e) => console.log(name, "pageerror", e.message.slice(0, 300)));
  const shot = (n) => page.screenshot({ path: `screenshots/stage/${n}-${name}.png` });
  await page.goto(base + "/");
  await page.locator(".stage[data-ready]").waitFor({ timeout: 45000 });
  await page.waitForTimeout(1500);
  await page.addStyleTag({ content: "nextjs-portal { display: none }" });
  await shot("home0");
  for (const chapter of [1, 2, 3, 4]) {
    await page.evaluate(([n, phone]) => {
      const box = document.querySelector(`[data-chapter="${n}"] > div`).getBoundingClientRect();
      scrollTo(0, scrollY + box.top + box.height / 2 - innerHeight * (phone ? 0.76 : 0.55));
    }, [chapter, name === "360"]);
    await page.waitForTimeout(2300);
    await shot(`home${chapter}`);
  }
  // Follow the links, so that the camera travels in the same canvas.
  for (const [n, path] of [["app", "/app"], ["visualize", "/visualize"], ["about", "/about"]]) {
    await page.evaluate(() => scrollTo(0, 0));
    if (name === "360") await page.getByRole("button", { name: "Menu" }).click();
    await page.locator(`header nav a[href="${path}"]`).click();
    await page.waitForURL("**" + path);
    await page.waitForTimeout(2500);
    await shot(n);
  }
  await page.close();
}
await browser.close();
