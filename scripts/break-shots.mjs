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
  const press = (name) => page.getByRole("button", { name }).click();
  await page.goto(`${base}/break`);
  await page.locator("canvas[data-ready]").waitFor();
  await page.waitForTimeout(1500);
  await shot("1-start");
  await press(/^8 /);
  await page.getByText("Step 2 of 3").waitFor();
  await page.waitForTimeout(500);
  await shot("2-step");
  await page.getByRole("button", { name: "Break again" }).waitFor();
  await page.waitForTimeout(700);
  await shot("3-result");
  await press(/^GL /);
  await page.getByText("Attack 5 of 6").waitFor({ timeout: 60000 });
  await shot("4-graphlock-running");
  await page.getByText("These attacks failed.", { exact: true }).waitFor({ timeout: 60000 });
  await page.waitForTimeout(700);
  await shot("5-graphlock");
  if (width === 1440) {
    await press("Break all");
    await page.getByText("This attack failed.", { exact: true }).waitFor({ timeout: 240000 });
  }
  await page.getByRole("heading", { name: "Summary" }).evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 110));
  await page.waitForTimeout(700);
  if (width === 1440) {
    await page.locator("section").filter({ has: page.getByRole("heading", { name: "Summary" }) }).screenshot({ path: `${out}/6-summary-${width}.png` });
    await page.pdf({ path: `${out}/7-print.pdf`, format: "A4" });
    await page.emulateMedia({ media: "print" });
    await page.setViewportSize({ width: 700, height: 990 });
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: `${out}/7-print.png` });
  } else await shot("6-summary");
  await page.close();
}
await browser.close();
