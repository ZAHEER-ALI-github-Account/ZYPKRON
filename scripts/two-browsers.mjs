// Encrypts in one browser and decrypts in another, and looks for leaks and console errors on the way.
// Usage: node scripts/two-browsers.mjs [base]  Needs Google Chrome and Microsoft Edge.
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3129";
const PASSWORD = "two-Browsers-دروازہ-7";
const WRONG = "two-Browsers-دروازہ-8";
const TEXTS = {
  English: "Meet me at the old harbour at nine.",
  Urdu: "کل صبح نو بجے پرانی لائبریری کے باہر ملنا۔",
  emoji: "👋🏽 🔐 👨‍👩‍👧‍👦 🇵🇰 done",
};
const DENIED = "Access denied: wrong password or altered message.";
const args = ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"];
let failed = 0;
const check = (ok, what) => {
  if (!ok) failed++;
  console.log(ok ? "ok  " : "FAIL", what);
};
const secrets = new Set([PASSWORD, WRONG, ...Object.values(TEXTS)]);
/** A leak may be hidden in URL or base64 form. */
const forms = (s) => [s, encodeURIComponent(s), JSON.stringify(s).slice(1, -1), Buffer.from(s).toString("base64").replace(/=+$/, ""), Buffer.from(s).toString("base64url"), Buffer.from(s).toString("hex")];

async function open(channel) {
  const browser = await chromium.launch({ channel, args });
  const context = await browser.newContext({ viewport: { width: 1440, height: 860 } });
  const page = await context.newPage();
  const log = { requests: [], console: [], errors: [], urls: new Set(), reached: 0 };
  context.on("request", (r) => {
    log.requests.push(`${r.method()} ${r.url()} ${JSON.stringify(r.headers())} ${r.postData() ?? ""}`);
    if (r.method() !== "GET") log.errors.push(`not a GET request: ${r.method()} ${r.url()}`);
    if (!/^(blob:|data:)/.test(r.url()) && new URL(r.url()).origin !== new URL(base).origin) log.errors.push(`other server: ${r.url()}`);
  });
  page.on("console", (m) => {
    log.console.push(m.text());
    if (m.type() === "error") log.errors.push(`console: ${m.text()}`);
  });
  page.on("pageerror", (e) => log.errors.push(`page: ${e.message}`));
  page.on("framenavigated", (f) => log.urls.add(f.url()));
  return { browser, context, page, log, version: `${channel} ${browser.version()}` };
}

/** Everything that a browser can keep for a site. */
const kept = async ({ page, context }) =>
  JSON.stringify([
    await page.evaluate(async () => ({
      local: { ...localStorage },
      session: { ...sessionStorage },
      databases: await indexedDB.databases(),
      caches: await caches.keys(),
      workers: (await navigator.serviceWorker.getRegistrations()).length,
      history: history.state,
      url: location.href,
      title: document.title,
    })),
    await context.cookies(),
  ]);

const field = (page, name) => page.getByLabel(name, { exact: true });
async function instant(page) {
  await page.goto(`${base}/app`);
  await page.getByRole("switch", { name: "Instant mode" }).click();
}

async function encrypt({ page }, text, aes) {
  await instant(page);
  const box = page.getByRole("switch", { name: "Add AES-256-GCM" });
  if (((await box.getAttribute("aria-checked")) === "true") !== aes) await box.click();
  await field(page, "Message").fill(text);
  await field(page, "Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Encrypt", exact: true }).click();
  await page.getByTestId("result").waitFor({ timeout: 20000 });
  const token = await page.getByTestId("result").innerText();
  secrets.add(token);
  return token;
}

async function decrypt({ page }, token, password) {
  await instant(page);
  await page.getByText("Decrypt", { exact: true }).first().click();
  await field(page, "Encrypted text").fill(token);
  await field(page, "Password").fill(password);
  await page.getByRole("button", { name: "Decrypt", exact: true }).click();
  const alert = page.getByRole("alert").filter({ hasText: /\S/ });
  await page.getByTestId("result").or(alert).first().waitFor({ timeout: 20000 });
  return (await page.getByTestId("result").count()) ? page.getByTestId("result").innerText() : `ERROR ${await alert.first().innerText()}`;
}

const [chrome, edge] = await Promise.all([open("chrome"), open("msedge")]);
console.log(chrome.version, "and", edge.version);
let sample = "";
for (const aes of [true, false]) {
  for (const [name, text] of Object.entries(TEXTS)) {
    for (const [from, to] of name === "Urdu" ? [[edge, chrome]] : [[chrome, edge]]) {
      const token = await encrypt(from, text, aes);
      if (aes && name === "English") sample = token;
      const flags = Buffer.from(token, "base64url")[4];
      check(flags === Number(aes) && (await decrypt(to, token, PASSWORD)) === text, `${name}, AES ${aes ? "on" : "off"}: ${from.version.split(" ")[0]} to ${to.version.split(" ")[0]}`);
    }
  }
}
const wrong = await decrypt(edge, sample, WRONG);
check(wrong.startsWith("ERROR") && wrong.includes(DENIED), "wrong password is refused with the exact text");
for (const [place, at] of [["salt", 12], ["body", Math.floor(sample.length / 2)], ["seal", sample.length - 12]]) {
  const altered = sample.slice(0, at) + (sample[at] === "A" ? "B" : "A") + sample.slice(at + 1);
  const answer = await decrypt(edge, altered, PASSWORD);
  check(answer.startsWith("ERROR") && answer.includes(DENIED), `one changed character in the ${place} is refused`);
}

await Promise.all(
  [chrome, edge].map(async (b) => {
    const name = b.version.split(" ")[0];
    const store = await kept(b);
    // Every page, from top to bottom, with its 3D parts and tests running.
    for (const path of ["/", "/app", "/visualize", "/lab", "/about"]) {
      await b.page.goto(base + path);
      await b.page.waitForTimeout(2500);
      for (let y = 0; y < (await b.page.evaluate(() => document.documentElement.scrollHeight)); y += 1200) {
        await b.page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
        await b.page.waitForTimeout(150);
      }
      b.log.reached++;
    }
    const places = { requests: b.log.requests.join("\n"), "console messages": b.log.console.join("\n"), URLs: [...b.log.urls].join("\n"), "browser storage": store + (await kept(b)) };
    for (const [place, text] of Object.entries(places)) {
      const found = [...secrets].filter((s) => forms(s).some((f) => text.includes(f)));
      check(found.length === 0, `${name}: no message, password or result in ${place}`);
    }
    check(b.log.requests.length > 20 && b.log.reached === 5, `${name}: ${b.log.requests.length} requests seen on all five pages`);
    check(b.log.errors.length === 0, `${name}: no console errors and no other servers ${b.log.errors.slice(0, 3).join(" | ")}`);
    console.log("     kept by", name, store);
    await b.browser.close();
  }),
);
console.log(failed ? `${failed} FAILED` : "ALL PASSED");
process.exit(failed ? 1 : 0);
