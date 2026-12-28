// First visit: when the text is visible, and how long the page is blocked after it.
// Usage: node scripts/freeze.mjs [base] [names...]  A new browser profile for every page, so nothing is cached.
import { chromium } from "@playwright/test";

const [base = "http://localhost:3129", ...only] = process.argv.slice(2);
for (const name of only.length ? only : ["home", "app", "visualize", "lab", "about"]) {
  const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  await page.addInitScript(() => {
    window.TASKS = [];
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.TASKS.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: "longtask", buffered: true });
    // The longest gap between two pictures also shows work that is not counted as a task.
    window.GAPS = [];
    let last = performance.now();
    const tick = (t) => {
      if (t - last > 100) window.GAPS.push([Math.round(last), Math.round(t - last)]);
      last = t;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.goto(`${base}/${name === "home" ? "" : name}`);
  await page.waitForTimeout(7000);
  const r = await page.evaluate(() => ({
    text: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? -1),
    tasks: window.TASKS.filter((t) => t[1] > 80),
    gaps: window.GAPS,
  }));
  console.log(name.padEnd(10), "text", r.text, "ms | tasks", JSON.stringify(r.tasks), "| gaps", JSON.stringify(r.gaps));
  await browser.close();
}
