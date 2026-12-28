// Full pictures of the Graph, Lab and How it works pages, joined from screens.
// Usage: node scripts/pages-full.mjs <1440|1366|390|360> [base] [visualize lab about] [--reduced|--flat]
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const JOIN = `
import sys
from PIL import Image
k = int(sys.argv[2])
parts = [(int(a.split("=", 1)[0]) * k, Image.open(a.split("=", 1)[1]).convert("RGB")) for a in sys.argv[3:]]
sheet = Image.new("RGB", (parts[0][1].width, max(y + i.height for y, i in parts)))
for y, i in parts[::-1]: sheet.paste(i, (0, y))
sheet.save(sys.argv[1])`;

const flags = process.argv.slice(2).filter((a) => a.startsWith("--"));
const [name = "1440", base = "http://localhost:3128", ...only] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const [width, height] = { 1440: [1440, 860], 1366: [1366, 700], 390: [390, 844], 360: [360, 640] }[name];
const phone = width < 900;
const kind = flags.includes("--flat") ? "-no-webgl" : flags.includes("--reduced") ? "-reduced" : "";
const out = "screenshots/approval-pages";
mkdirSync(`${out}/parts`, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
await Promise.all(
  (only.length ? only : ["visualize", "lab", "about"]).map(async (path) => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone, reducedMotion: flags.includes("--reduced") ? "reduce" : "no-preference" });
    page.on("console", (m) => m.type() === "error" && console.log(name, path, m.text().slice(0, 300)));
    page.on("pageerror", (e) => console.log(name, path, "pageerror", e.message.slice(0, 300)));
    if (flags.includes("--flat")) await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        return type.startsWith("webgl") ? null : real.call(this, type, ...rest);
      };
    });
    await page.goto(`${base}/${path}`);
    if (!kind && !(phone && path === "about")) await page.locator(path === "about" ? "canvas[data-robot][data-ready]" : ".stage[data-ready]").waitFor({ timeout: 60000 });
    await page.addStyleTag({ content: "nextjs-portal { display: none }" });
    await page.waitForTimeout(2500);
    if (path === "visualize") {
      await page.getByText("Step 1 of 29").waitFor({ timeout: 30000 });
      await page.getByLabel("Step", { exact: true }).fill("12");
      await page.evaluate(() => document.activeElement.blur());
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    }
    if (path === "about") {
      // The tests run first, because their results change the height of the page.
      await page.locator("#tests").evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
      await page.waitForTimeout(400);
      await page.evaluate(() => [...document.querySelectorAll("button")].filter((b) => /^Run test/.test(b.textContent)).forEach((b) => b.click()));
      await page.getByRole("button", { name: /^Run again/ }).nth(2).waitFor({ timeout: 30000 });
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await page.waitForTimeout(1500);
    }
    await page.waitForTimeout(1500);
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth);
    if (wide > width) console.log(name, path, "SIDEWAYS SCROLL", wide);
    let n = 0;
    const at = [];
    for (let y = 0; y < total; y += height) {
      await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
      await page.waitForTimeout(path === "about" ? 1500 : 500);
      // The menu bar only belongs to the first screen of the joined picture.
      if (n === 1) await page.addStyleTag({ content: "header { visibility: hidden }" });
      at.push(await page.evaluate(() => Math.round(scrollY)));
      await page.screenshot({ path: `${out}/parts/${path}-${name}${kind}-${String(n++).padStart(2, "0")}.png` });
    }
    console.log(name, path, total, "px,", n, "screens");
    execFileSync("python", ["-c", JOIN, `${out}/${path}-${name}${kind}.png`, String(phone ? 2 : 1), ...at.map((y, i) => `${y}=${out}/parts/${path}-${name}${kind}-${String(i).padStart(2, "0")}.png`)]);
    await page.close();
  }),
);
await browser.close();
