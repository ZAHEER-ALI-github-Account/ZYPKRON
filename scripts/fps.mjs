// Measures real frames per second on the production server. Usage: node scripts/fps.mjs
import { chromium } from "@playwright/test";

const base = process.env.BASE_URL ?? "http://localhost:3127";
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
for (const [name, options] of [
  ["laptop 1440x900", { viewport: { width: 1440, height: 900 } }],
  ["phone 360x760", { viewport: { width: 360, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
]) {
  const page = await browser.newPage(options);
  const started = Date.now();
  await page.goto(base + "/");
  await page.locator(".stage[data-ready]").waitFor({ timeout: 45000 });
  const ready = Date.now() - started;
  await page.waitForTimeout(6000);
  const fps = await page.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 0;
        const from = performance.now();
        const tick = (now) => (now - from > 4000 ? resolve((frames * 1000) / (now - from)) : (frames++, requestAnimationFrame(tick)));
        requestAnimationFrame(tick);
      }),
  );
  const size = await page.locator(".stage canvas").evaluate((c) => `${c.width}x${c.height}`);
  console.log(`${name}: robot visible after ${ready} ms, ${fps.toFixed(1)} fps, canvas ${size}`);
  await page.close();
}
await browser.close();
