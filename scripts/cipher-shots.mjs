// Pictures of every step of the Encrypt page animation. Needs the dev server on 3128.
// Usage: node scripts/cipher-shots.mjs [1440|390|1366|360] [encrypt decrypt denied]
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = process.env.BASE_URL ?? "http://localhost:3128";
const SIZES = { 1440: [1440, 860], 1366: [1366, 700], 390: [390, 844], 360: [360, 640] };
const name = process.argv[2] ?? "1440";
const [width, height] = SIZES[name];
const wants = process.argv.slice(3);
const out = "screenshots/approval-app";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const phone = width < 600;
const context = await browser.newContext({ viewport: { width, height }, ...(phone && { deviceScaleFactor: 2, isMobile: true, hasTouch: true }) });
const page = await context.newPage();
page.on("console", (m) => m.type() === "error" && console.log(name, m.text().slice(0, 300)));
page.on("pageerror", (e) => console.log(name, "pageerror", e.message.slice(0, 300)));
await page.goto(`${base}/app`);
await page.locator("canvas[data-robot][data-ready]").waitFor({ timeout: 60000 });
await page.addStyleTag({ content: "nextjs-portal { display: none }" });
await page.waitForTimeout(3000);

const hold = (s) => page.evaluate((s) => void (window.zpkLive.hold = s), s);
const press = async (button) => {
  await hold(0.02);
  await page.getByRole("button", { name: button, exact: true }).click();
  await page.waitForFunction(() => Number.isFinite(window.zpkLive.sequence?.data.duration), null, { timeout: 20000 });
  await page.waitForTimeout(phone ? 900 : 200);
};
const shots = async (scene, list) => {
  const beats = await page.evaluate(() => window.zpkLive.sequence.data.beats);
  let n = 0;
  for (const [label, kind, k, index] of list) {
    const b = beats.find((x) => x.kind === kind && (index === undefined || x.index === index));
    await hold(b.start + b.duration * k);
    await page.waitForTimeout(1000);
    if (!wants.length || wants.includes(scene)) await page.screenshot({ path: `${out}/${scene}-${name}-${++n}-${label}.png` });
  }
  return n;
};
const end = async (scene, n, label) => {
  await hold(null);
  await page.evaluate(() => window.zpkLive.sequence && (window.zpkLive.sequence.from = -1e9));
  await page.getByRole("button", { name: "Skip animation" }).waitFor({ state: "hidden" });
  await page.waitForTimeout(2600);
  if (!wants.length || wants.includes(scene)) await page.screenshot({ path: `${out}/${scene}-${name}-${n + 1}-${label}.png` });
};

await page.getByLabel("Message", { exact: true }).fill("Meet me at the old harbour at nine, سلام. Bring the blue map and the small key.");
await page.getByLabel("Password", { exact: true }).fill("harbour-lights-42");
await press("Encrypt");
let n = await shots("encrypt", [
  ["letters", "lift", 0.45],
  ["plates-opening", "open", 0.5],
  ["round-1", "step", 0.6, 3],
  ["round-3", "step", 0.6, 17],
  ["aes-shell", "shell", 0.8],
  ["impact", "return", 0.12],
  ["eyes-flash", "return", 0.85],
]);
await end("encrypt", n, "result");
await page.getByRole("button", { name: "Try decrypting it" }).click();
await press("Decrypt");
n = await shots("decrypt", [
  ["letters", "lift", 0.45],
  ["plates-opening", "open", 0.5],
  ["round-4", "step", 0.6, 3],
  ["round-1", "step", 0.6, 25],
  ["message-out", "emerge", 0.55],
]);
await end("decrypt", n, "result");
await page.getByLabel("Password", { exact: true }).fill("wrong-password-1");
await press("Decrypt");
n = await shots("denied", [
  ["checking", "probe", 0.9],
  ["shut", "slam", 0.8],
  ["red", "hold", 0.25],
  ["camera-back", "hold", 0.8],
]);
await end("denied", n, "message");
await browser.close();
