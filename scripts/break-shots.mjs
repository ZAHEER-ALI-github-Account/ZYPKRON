/** Pictures of /break. node scripts/break-shots.mjs <width> [base] - needs a running production server. */
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const width = Number(process.argv[2] ?? 1440);
const base = process.argv[3] ?? "http://localhost:3127";
const out = "screenshots/approval-break";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=default"] });
const page = await browser.newPage({ viewport: { width, height: width < 700 ? 844 : 860 } });
page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
const shot = (name, more = {}) => page.screenshot({ path: `${out}/${name}-${width}.png`, ...more });
await page.goto(`${base}/break`);
await page.locator("canvas[data-ready]").waitFor();
await page.waitForTimeout(2500);
await shot("1-start");
await page.getByRole("button", { name: "Break it" }).click();
await page.getByLabel("Recovered text").waitFor();
await page.waitForTimeout(2000);
await shot("2-caesar-broken");
await page.getByRole("button", { name: /Vigenere,/ }).click();
await page.getByRole("button", { name: "Break it" }).click();
await page.getByLabel("Recovered text").waitFor();
await page.getByLabel("Recovered text").evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 260));
await page.waitForTimeout(1500);
await shot("3-vigenere-result");
await page.evaluate(() => scrollTo(0, 0));
await page.getByRole("button", { name: "Break all" }).click();
await page.getByText("These attacks failed.").waitFor({ timeout: 90000 });
await page.getByText("This attack failed.").waitFor({ timeout: 90000 });
await page.waitForTimeout(2000);
await shot("4-graphlock-held");
for (const [name, text] of [["5-graphlock-attacks", "Try all shifts"], ["6-passwords", "The attack that can work"], ["7-bytes", "What an attacker can count"], ["8-table", "All results in one table"]]) {
  await page.getByRole("heading", { name: text }).evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 110));
  await page.waitForTimeout(1200);
  await shot(name);
}
await browser.close();
