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
for (const [name, options] of [
  ["laptop 1440x900", { viewport: { width: 1440, height: 900 } }],
  ["laptop 1440x900 at 1.75x", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.75 }],
  ["phone 360x760", { viewport: { width: 360, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
].filter(([name]) => name.includes(process.argv[2] ?? ""))) {
  const page = await browser.newPage(options);
  page.on("console", (m) => m.type() === "error" && console.log("CONSOLE ERROR", m.text().slice(0, 300)));
  page.on("pageerror", (e) => console.log("PAGE ERROR", e.message.slice(0, 300)));
  for (const path of ["/", "/app", "/visualize", "/lab", "/about"]) {
    const started = Date.now();
    await page.goto(base + path);
    await page.locator(".stage[data-ready]").waitFor({ timeout: 45000 });
    const ready = Date.now() - started;
    await page.waitForTimeout(1500);
    const still = await fps(page, 2000);
    let busy = "";
    if (path === "/app") {
      await page.getByLabel("Message", { exact: true }).fill("Frame rate while the robot works");
      await page.getByLabel("Password", { exact: true }).fill("frame-rate-check");
      await page.getByRole("button", { name: "Encrypt", exact: true }).click();
      await page.getByText("Skip animation").waitFor();
      busy = `; animation ${await fps(page, 4500)}`;
    }
    const size = await page.locator(".stage canvas").evaluate((c) => `${c.width}x${c.height}`);
    console.log(`${name} ${path}: ready ${ready} ms, ${still}${busy}, canvas ${size}`);
  }
  await page.close();
}
await browser.close();
