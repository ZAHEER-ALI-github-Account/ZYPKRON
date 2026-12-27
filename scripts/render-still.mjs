// Renders the no-WebGL picture of ZPK-12 from our own 3D scene (development server on port 3128).
import { chromium } from "@playwright/test";

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1400, height: 1400 } });
await page.addInitScript(() => {
  const t = setInterval(() => {
    if (!window.zpkStudio) return;
    window.zpkStudio.view = { position: [1.6, 0, 5.4], target: [0, -0.92, 0], fov: 27 };
    clearInterval(t);
  }, 5);
});
await page.goto("http://localhost:3128/");
await page.locator(".stage[data-ready]").waitFor({ timeout: 45000 });
await page.addStyleTag({
  content: "main, header, footer, nextjs-portal { visibility: hidden !important } html, body, .stage { background: none !important } .stage::after { display: none }",
});
await page.waitForTimeout(1200);
await page.screenshot({ path: process.argv[2], omitBackground: true });
await browser.close();
