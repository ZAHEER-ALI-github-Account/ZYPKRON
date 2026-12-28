// Watches the 3D area of a page by its pixels, through everything a visitor may do.
// Usage: node scripts/stage-watch.mjs <base> <scenario...>
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
const [base, ...only] = process.argv.slice(2);
const tag = base.split(":").pop();
const out = `screenshots/stage-watch`;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });

/** Share of pixels in the 3D area that differ clearly from their neighbours. An empty backdrop gives almost 0. */
async function detail(page, name) {
  const clip = { x: 40, y: 120, width: 680, height: 660 };
  const shot = await page.screenshot({ clip, path: `${out}/${tag}-${name}.png` });
  return page.evaluate(async (b64) => {
    const img = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "image/png" }));
    const c = new OffscreenCanvas(img.width, img.height), g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data;
    let n = 0;
    for (let i = 0; i < d.length - 12; i += 4) if (Math.abs(d[i] - d[i + 8]) + Math.abs(d[i + 1] - d[i + 9]) > 24) n++;
    return +((n / (d.length / 4)) * 100).toFixed(2);
  }, shot.toString("base64"));
}
const state = (page) => page.evaluate(() => {
  const s = document.querySelector(".stage"), c = document.querySelectorAll(".stage canvas");
  return { ready: s?.hasAttribute("data-ready"), flat: s?.hasAttribute("data-flat"), canvases: c.length, all: document.querySelectorAll("canvas").length, svg: getComputedStyle(document.querySelector("[class*=slot] > *") ?? document.body).opacity, lost: window.__lost ?? [] };
});
async function open(path) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 860 } });
  const page = await context.newPage();
  page.problems = [];
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && page.problems.push(m.text().slice(0, 260)));
  page.on("pageerror", (e) => page.problems.push(`PAGEERROR ${e.message.slice(0, 260)}`));
  await page.addInitScript(() => {
    window.__lost = [];
    for (const k of ["webglcontextlost", "webglcontextrestored"]) document.addEventListener(k, (e) => window.__lost.push(`${e.target.closest('.stage') ? 'stage' : 'robot'} ${k.slice(12)}@${Math.round(performance.now())}`), true);
  });
  await page.goto(base + path);
  return page;
}
const report = async (page, name) => console.log(tag, name.padEnd(26), "detail", String(await detail(page, name)).padStart(6), JSON.stringify(await state(page)));
const finish = async (page) => { const p = [...new Set(page.problems)]; if (p.length) console.log("   console:", p.join("\n            ")); await page.context().close(); };

const SCENES = {
  async stay(seconds = 62) {
    for (const path of ["/visualize", "/lab"]) {
      const page = await open(path);
      let t = 0;
      for (const at of [1, 2.5, 4, 6, 10, 20, 35, seconds]) { await page.waitForTimeout((at - t) * 1000); t = at; await report(page, `stay${path.slice(1)}-${at}s`); }
      await finish(page);
    }
  },
  async tour() {
    const page = await open("/");
    await page.waitForTimeout(2500);
    const links = await page.locator("header a").allInnerTexts();
    console.log("links", links);
    for (let k = 1; k <= 2; k++) for (const href of ["/app", "/visualize", "/lab", "/about", "/", "/lab", "/visualize"]) {
      await page.locator(`header a[href="${href}"]`).first().click();
      await page.waitForTimeout(4500);
      await report(page, `tour${k}-${href.slice(1) || "home"}`);
    }
    await page.goBack(); await page.waitForTimeout(3000); await report(page, "back-1-lab");
    await page.goBack(); await page.goBack(); await page.waitForTimeout(3000); await report(page, "back-3-about");
    await finish(page);
  },
  async poke() {
    for (const path of ["/lab", "/visualize"]) {
      const n = path.slice(1);
      const page = await open(path);
      await page.waitForTimeout(5000); await report(page, `poke-${n}-start`);
      const other = await page.context().newPage(); await other.goto("about:blank"); await other.bringToFront(); await other.waitForTimeout(2500); await page.bringToFront(); await other.close();
      await page.waitForTimeout(1000); await report(page, `poke-${n}-tab`);
      for (const [w, h] of [[390, 844], [1000, 700], [1440, 860]]) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(500); }
      await page.waitForTimeout(800); await report(page, `poke-${n}-resize`);
      await page.evaluate(() => scrollTo({ top: 99999, behavior: "instant" })); await page.waitForTimeout(1500); await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await page.waitForTimeout(800); await report(page, `poke-${n}-scroll`);
      if (n === "lab") {
        const s = page.getByLabel("Search ciphers");
        await s.pressSequentially("playfair", { delay: 60 }); await page.locator("button[aria-pressed]").first().click(); await page.waitForTimeout(1500); await report(page, "poke-lab-search");
      }
      await finish(page);
    }
  },
};
for (const name of only.length ? only : Object.keys(SCENES)) await SCENES[name]();
await browser.close();
