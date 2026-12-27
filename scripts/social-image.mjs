// Renders app/opengraph-image.png from our own robot (development server on port 3128).
import { chromium } from "@playwright/test";

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1.75 });
await page.goto("http://localhost:3128/");
await page.locator(".stage[data-ready]").waitFor({ timeout: 45000 });
await page.addStyleTag({ content: "header, footer, main, nextjs-portal { display: none !important }" });
await page.evaluate(() => {
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;left:72px;top:0;height:630px;display:flex;flex-direction:column;justify-content:center;z-index:50;width:560px";
  box.innerHTML = `<div class="font-display" style="font-size:66px;line-height:1.1">ZYPKRON</div>
    <div style="font-size:31px;line-height:1.35;margin-top:22px;color:#9aa0a8">Lock a message inside your browser. Your password chooses the path.</div>
    <div style="height:3px;width:110px;background:#e0a36a;margin-top:34px"></div>`;
  document.body.append(box);
});
await page.waitForTimeout(1500);
await page.screenshot({ path: process.argv[2] ?? "app/opengraph-image.png", scale: "css" });
await browser.close();
