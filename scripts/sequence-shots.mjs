// Phase 6 pictures: animations, 3D graph, Lab ring, exploded view. Usage: node scripts/sequence-shots.mjs [1440|360] [app graph lab about]
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = process.env.BASE_URL ?? "http://localhost:3128";
mkdirSync("screenshots/seq", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const phone = process.argv[2] === "360";
const parts = process.argv.slice(3);
const wants = (part) => !parts.length || parts.includes(part);
const name = phone ? "360" : "1440";
const context = await browser.newContext(
  phone
    ? { viewport: { width: 360, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: 1440, height: 900 } },
);
const open = async (path) => {
  const page = await context.newPage();
  page.on("console", (m) => m.type() === "error" && console.log(name, path, m.text().slice(0, 300)));
  page.on("pageerror", (e) => console.log(name, path, "pageerror", e.message.slice(0, 300)));
  await page.goto(base + path);
  await page.locator(".stage[data-ready]").waitFor({ timeout: 45000 });
  await page.addStyleTag({ content: "nextjs-portal { display: none }" });
  await page.waitForTimeout(1800);
  return page;
};
const shot = (page, n) => page.screenshot({ path: `screenshots/seq/${n}-${name}.png` });
/** Freezes the animation at a moment by moving its start time, so slow screenshots do not matter. */
const at = async (page, seconds, n) => {
  await page.evaluate((s) => {
    clearInterval(window.hold);
    window.hold = setInterval(() => window.zpkLive.sequence && (window.zpkLive.sequence.from = performance.now() - s * 1000), 4);
  }, seconds);
  await page.waitForTimeout(1100);
  await shot(page, n);
};
const keep = (page) =>
  page.evaluate(() => {
    // Keeps the animation from ending while pictures are taken.
    const real = window.setTimeout;
    window.setTimeout = (f, ms, ...a) => real(f, ms > 1500 && ms < 8000 ? 1e8 : ms, ...a);
  });

if (wants("app")) {
  const app = await open("/app");
  await keep(app);
  await app.getByLabel("Message", { exact: true }).fill("Meet me at the old harbour at nine, سلام");
  await app.getByLabel("Password", { exact: true }).fill("harbour-lights-42");
  await app.getByRole("button", { name: "Encrypt", exact: true }).click();
  await app.getByText("Skip animation").waitFor();
  const beats = await app.evaluate(() => window.zpkLive.sequence.data.beats.map((b) => [b.kind, b.start, b.duration, b.index]));
  const mid = (kind, k = 0.5) => {
    const b = beats.find((x) => x[0] === kind);
    return b[1] + b[2] * k;
  };
  const step = (i, k = 0.6) => {
    const b = beats.find((x) => x[3] === i);
    return b[1] + b[2] * k;
  };
  await at(app, mid("lift", 0.45), "enc1");
  await at(app, mid("open", 0.6), "enc2");
  await at(app, step(7), "enc3");
  await at(app, step(17), "enc4");
  await at(app, step(28, 0.5), "enc5");
  await at(app, mid("shell", 0.75), "enc6");
  await app.getByText("Skip animation").click();
  await app.waitForTimeout(1200);
  await shot(app, "enc7");
  await app.getByRole("button", { name: "Try decrypting it" }).click();
  await app.getByRole("button", { name: "Decrypt", exact: true }).click();
  await app.getByText("Skip animation").waitFor();
  const dbeats = await app.evaluate(() => window.zpkLive.sequence.data.beats.map((b) => [b.kind, b.start, b.duration]));
  const emerge = dbeats.find((b) => b[0] === "emerge");
  await at(app, emerge[1] - 0.25, "dec1");
  await at(app, emerge[1] + 0.65, "dec2");
  await app.getByText("Skip animation").click();
  await app.getByLabel("Password", { exact: true }).fill("wrong");
  await app.getByRole("button", { name: "Decrypt", exact: true }).click();
  await app.getByText("Skip animation").waitFor();
  await at(app, 0.8, "den1");
  await at(app, 1.6, "den2");
  await app.close();
}

if (wants("graph")) {
  const graph = await open("/visualize");
  await graph.getByRole("button", { name: "Show the path" }).click();
  await graph.getByText("Step 1 of 29").waitFor();
  for (let i = 0; i < 4; i++) await graph.getByRole("button", { name: "Next" }).click();
  await graph.waitForTimeout(1300);
  await shot(graph, "graph1");
  await graph.getByText("Compare passwords").click();
  await graph.getByRole("button", { name: "Compare paths" }).click();
  await graph.getByRole("heading", { name: "karachi124" }).waitFor();
  await graph.waitForTimeout(900);
  await shot(graph, "graph2");
  await graph.close();
}

if (wants("lab")) {
  const lab = await open("/lab");
  await lab.waitForTimeout(2500);
  const ids = [
    "caesar",
    "rot13",
    "monoalphabetic",
    "monoalphabetic-keyword",
    "homophonic",
    "playfair",
    "hill",
    "vigenere",
    "vernam",
    "vic",
    "rail-fence",
    "route",
  ];
  await shot(lab, "lab0");
  for (const id of phone ? ["hill"] : ids) {
    await lab.evaluate((c) => window.zpkStage.setState({ cipher: c }), id);
    await lab.waitForTimeout(1900);
    if (phone) await shot(lab, `lab-${id}`);
    else await lab.screenshot({ path: `screenshots/seq/lab-${id}.png`, clip: { x: 0, y: 64, width: 640, height: 836 } });
  }
  await lab.close();
}

if (wants("about")) {
  const about = await open("/about");
  await shot(about, "about0");
  for (let i = 0; i < 6; i++) {
    await about.evaluate(
      ([n, p]) => {
        const r = document.querySelector(`[data-part="${n}"] h2`).getBoundingClientRect();
        scrollTo(0, scrollY + r.top - innerHeight * (p ? 0.68 : 0.42));
      },
      [i, phone],
    );
    await about.waitForTimeout(1800);
    await shot(about, `about${i + 1}`);
  }
}
await browser.close();
