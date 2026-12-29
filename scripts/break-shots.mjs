/** Pictures of /break. node scripts/break-shots.mjs [base] - needs a running production server. */
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3127";
const out = "screenshots/approval-break";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=default"] });
for (const [width, height] of [[1440, 860], [1366, 700], [390, 844], [360, 640]]) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
  const shot = (name) => page.screenshot({ path: `${out}/${name}-${width}.png` });
  await page.goto(`${base}/break`);
  await page.locator("canvas[data-ready]").waitFor();
  await page.waitForTimeout(2000);
  await shot("1-start");
  if (width < 700) {
    await page.getByRole("button", { name: /^1 / }).evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - innerHeight * 0.38));
    await page.waitForTimeout(600);
    await shot("2-names");
  }
  for (const [name, button] of [["3-only-11", /^11 /], ["4-then-5", /^5 /]]) {
    await page.getByRole("button", { name: button }).click();
    await page.getByRole("button", { name: "Break again" }).waitFor();
    await page.waitForTimeout(1800);
    await shot(name);
  }
  await page.getByRole("button", { name: /^GL / }).click();
  await page.getByText("These attacks failed.", { exact: true }).waitFor({ timeout: 60000 });
  await page.waitForTimeout(1500);
  await shot("5-graphlock");
  await page.close();
}
await browser.close();
