// Close-up studio shots of ZPK-12. Needs the development server: npx next dev -p 3128
// Usage: node scripts/robot-shots.mjs [front side ...]
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const VIEWS = {
  front: { position: [0, -0.75, 6.4], target: [0, -0.95, 0] },
  side: { position: [6.4, -0.75, 0.2], target: [0, -0.95, 0] },
  threequarter: { position: [3.6, -0.2, 5], target: [0, -0.95, 0] },
  back: { position: [-3.4, 0, -5.2], target: [0, -0.95, 0] },
  closeup: { position: [0.95, 0.12, 2.5], target: [0, -0.02, 0] },
  profile: { position: [-2.3, 0.2, 1.35], target: [0, -0.05, 0] },
  chest: { position: [0.5, -1.2, 3], target: [0, -1.4, 0] },
  decrypting: { position: [1.3, -0.2, 4.6], target: [0, -0.7, 0], state: "decrypting", open: 0 },
  denied: { position: [1.3, -0.2, 4.6], target: [0, -0.7, 0], state: "denied" },
  core: { position: [0.45, -1.35, 2.6], target: [0, -1.48, 0.1], open: 1 },
};
const wanted = process.argv.slice(2);
mkdirSync("screenshots/robot", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 1100 }, deviceScaleFactor: 1.75 });
page.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.type(), m.text().slice(0, 200)));
page.on("pageerror", (e) => console.log("pageerror", e.message.slice(0, 400)));
// Fix the view first, so the quality stays at its highest level.
await page.addInitScript(() => { const t = setInterval(() => { if (window.zpkStudio) { window.zpkStudio.view = { position: [0, -0.75, 6.4], target: [0, -0.95, 0] }; clearInterval(t); } }, 5); });
await page.goto((process.env.BASE_URL ?? "http://localhost:3128") + "/");
await page.locator(".stage[data-ready]").waitFor({ timeout: 45000 });
await page.addStyleTag({ content: "main, header, footer, nextjs-portal { visibility: hidden !important } .stage::after { display: none }" });
console.log("GPU", await page.evaluate(() => {
  const gl = document.createElement("canvas").getContext("webgl2");
  return gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
}));
for (const [name, { open, state = "idle", ...view }] of Object.entries(VIEWS)) {
  if (wanted.length && !wanted.includes(name)) continue;
  await page.evaluate(([v, o, s]) => { window.zpkStudio.view = v; window.zpkStudio.open = o; window.zpkStage.getState().setRobot(s); }, [view, open, state]);
  await page.waitForTimeout(open || state !== "idle" ? 1500 : 500);
  await page.screenshot({ path: `screenshots/robot/${name}.png` });
}
await browser.close();
