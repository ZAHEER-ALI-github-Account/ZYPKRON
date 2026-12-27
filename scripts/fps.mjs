// Measures real frames per second on the production server. Usage: node scripts/fps.mjs [part of a screen name]
import { chromium } from "@playwright/test";

const base = process.env.BASE_URL ?? "http://localhost:3127";
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
// Says why, if Chrome ever closes the page: "oom" means that the computer ran out of memory.
const session = await browser.newBrowserCDPSession();
session.on("Target.targetCrashed", (e) => console.log("PAGE CRASHED", e.status, e.errorCode));
await session.send("Target.setDiscoverTargets", { discover: true });
const fps = (page, ms) =>
  page.evaluate(
    (ms) =>
      new Promise((resolve) => {
        let frames = 0;
        let last = performance.now();
        let worst = 0;
        const from = last;
        const tick = (now) => {
          worst = Math.max(worst, now - last);
          last = now;
          if (now - from > ms) resolve(`${((frames * 1000) / (now - from)).toFixed(1)} fps, longest frame ${worst.toFixed(0)} ms`);
          else {
            frames++;
            requestAnimationFrame(tick);
          }
        };
        requestAnimationFrame(tick);
      }),
    ms,
  );
const scene = (page, part) =>
  page.evaluate((p) => {
    const box = document.querySelector("#how-title").closest("section");
    scrollTo({ top: box.getBoundingClientRect().top + scrollY + (box.offsetHeight - innerHeight) * p, behavior: "instant" });
  }, part);
for (const [name, options] of [
  ["laptop 1440x860", { viewport: { width: 1440, height: 860 } }],
  ["laptop 1440x860 at 1.5x", { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1.5 }],
  ["phone 390x844", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
].filter(([name]) => name.includes(process.argv[2] ?? ""))) {
  const page = await browser.newPage(options);
  page.on("console", (m) => m.type() === "error" && console.log("CONSOLE ERROR", m.text().slice(0, 300)));
  page.on("pageerror", (e) => console.log("PAGE ERROR", e.message.slice(0, 300)));
  const show = async (what, ms = 2000) => console.log(`${name}, ${what}: ${await fps(page, ms)}`);
  await page.goto("about:blank");
  await show("empty page");
  if (process.argv.includes("--app")) {
    // The whole encrypt animation, the decrypt animation and the denied animation.
    await page.goto(`${base}/app`);
    await page.locator("canvas[data-robot][data-ready]").waitFor({ timeout: 45000 });
    await page.waitForTimeout(3000);
    await show("encrypt page at rest");
    await page.getByLabel("Message", { exact: true }).fill("Meet me at the old harbour at nine. Bring the blue map and the small key.");
    await page.getByLabel("Password", { exact: true }).fill("harbour-lights-42");
    const run = async (button, what, ms) => {
      await page.getByRole("button", { name: button, exact: true }).click();
      await show(what, ms);
      await page.getByTestId("animation-step").waitFor({ state: "detached", timeout: 20000 });
      await page.waitForTimeout(1500);
    };
    await run("Encrypt", "encrypt animation", 5500);
    await page.getByRole("button", { name: "Try decrypting it" }).click();
    await run("Decrypt", "decrypt animation", 5500);
    await page.getByLabel("Password", { exact: true }).fill("wrong-password-1");
    await run("Decrypt", "denied animation", 3000);
    await page.close();
    continue;
  }
  await page.goto(base);
  await page.locator("canvas[data-robot][data-ready]").waitFor({ timeout: 45000 });
  await page.waitForTimeout(5200);
  await show("hero");
  await scene(page, 0);
  await page.locator("canvas[data-chest][data-ready]").waitFor();
  await page.waitForTimeout(1500);
  for (const [what, part] of [["chest closed", 0.1], ["plates half open", 0.31], ["core open", 0.45], ["four rounds", 0.62]]) {
    await scene(page, part);
    await page.waitForTimeout(900);
    await show(what);
  }
  // A slow scroll through the whole scene, as a visitor would do it.
  await scene(page, 0);
  const scroll = page.evaluate(async () => {
    const from = scrollY;
    const room = document.querySelector("#how-title").closest("section").offsetHeight - innerHeight;
    const start = performance.now();
    for (let k = 0; k < 1; ) {
      k = (performance.now() - start) / 6000;
      scrollTo({ top: from + room * k, behavior: "instant" });
      await new Promise(requestAnimationFrame);
    }
  });
  await show("scrolling through the scene", 5800);
  await scroll;
  await page.locator("#ciphers-title").scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await show("cipher cards");
  if (process.argv.includes("--pages")) {
    for (const path of ["/app", "/visualize", "/lab", "/about"]) {
      await page.goto(base + path);
      await page.locator("canvas[data-robot][data-ready], .stage[data-ready]:not([data-away])").first().waitFor({ timeout: 45000 });
      await page.waitForTimeout(1500);
      await show(path);
    }
  }
  await page.close();
}
await browser.close();
