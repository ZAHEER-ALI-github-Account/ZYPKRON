// Phase 6 pictures: 3D graph, Lab ring, exploded view. Usage: node scripts/sequence-shots.mjs [1440|360] [graph lab about]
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
