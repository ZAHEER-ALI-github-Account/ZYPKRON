// Renders app/opengraph-image.png from the Home page and the pictures in docs/images.
// Usage: node scripts/social-image.mjs [base]
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3129";
const temp = mkdtempSync(join(tmpdir(), "zpk-"));
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });

async function open(path, width, height, options = {}) {
  const page = await browser.newPage({ viewport: { width, height }, ...options });
  await page.goto(base + path);
  return page;
}

async function social() {
  const page = await open("/", 1200, 630, { reducedMotion: "reduce", deviceScaleFactor: 2 });
  await page.evaluate(() => {
    document.body.innerHTML = `
      <div style="position:fixed;inset:0;overflow:hidden;background:radial-gradient(60% 90% at 72% 45%,var(--color-hi),var(--color-mid) 50%,var(--color-low))">
        <img src="/robot/robot.webp" style="position:absolute;width:980px;max-width:none;left:392px;top:-22px">
        <div style="position:absolute;inset:0;background:linear-gradient(90deg,var(--color-low) 24%,transparent 56%),linear-gradient(0deg,var(--color-low),transparent 26%)"></div>
        <div style="position:absolute;left:72px;top:0;height:630px;width:560px;display:flex;flex-direction:column;justify-content:center">
          <div class="font-display" style="font-size:98px;font-weight:700;line-height:1;color:var(--color-paper)">ZYPKRON</div>
          <div style="height:4px;width:120px;background:var(--color-hot);margin:28px 0"></div>
          <div style="font-size:33px;line-height:1.35;color:var(--color-soft);max-width:430px">Lock a message inside your browser. Your password chooses the path.</div>
        </div>
      </div>`;
  });
  await page.locator("img").evaluate((i) => i.decode());
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "app/opengraph-image.png", scale: "css" });
}

async function shot(name, path, prepare) {
  const page = await open(path, 1440, 860);
  await prepare(page);
  await page.screenshot({ path: join(temp, `${name}.png`) });
}

await Promise.all([
  social(),
  shot("home", "/", (p) => p.waitForTimeout(8000)),
  shot("graph", "/visualize", async (p) => {
    await p.locator(".stage[data-ready]").waitFor({ timeout: 60000 });
    await p.getByText("Step 1 of 29").waitFor();
    await p.getByRole("slider", { name: "Step" }).fill("12");
    await p.evaluate(() => document.activeElement.blur());
    await p.waitForTimeout(2500);
  }),
  shot("lab", "/lab", async (p) => {
    await p.locator(".stage[data-ready]").waitFor({ timeout: 60000 });
    await p.waitForTimeout(3000);
  }),
]);
// Alone, because its moment depends on the speed.
await shot("encrypt", "/app", async (p) => {
  await p.locator("canvas[data-robot][data-ready]").waitFor({ timeout: 60000 });
  await p.waitForTimeout(2500);
  await p.getByLabel("Message", { exact: true }).fill("Meet me at nine.");
  await p.getByLabel("Password", { exact: true }).fill("demo-only-password");
  await p.getByRole("button", { name: "Encrypt", exact: true }).click();
  await p.getByText(/Round 3/).first().waitFor({ timeout: 20000 });
  await p.waitForTimeout(250);
});
await browser.close();
execFileSync("python", ["-c", "import sys\nfrom PIL import Image\nfor n in ('home','graph','lab','encrypt'):\n    Image.open(sys.argv[1]+'/'+n+'.png').convert('RGB').resize((1200,717),Image.LANCZOS).save('docs/images/'+n+'.webp',quality=86)", temp]);
