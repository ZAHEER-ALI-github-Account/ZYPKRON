// Full-page screenshots of every page at phone, tablet and laptop width, saved in screenshots/.
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = process.env.BASE_URL ?? "http://localhost:3127";
mkdirSync("screenshots", { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });

async function fillPage(page, path) {
  if (path === "/app") {
    await page.getByLabel("Message", { exact: true }).fill("Meet me at the old library at nine. سلام 👋");
    await page.getByLabel("Password", { exact: true }).fill("copper-lantern-92");
    await page.getByRole("button", { name: "Encrypt", exact: true }).click();
    await page.getByTestId("result").waitFor();
  } else if (path === "/visualize") {
    await page.getByRole("button", { name: "Show the path" }).click();
    await page.getByText("Step 1 of 29").waitFor();
    for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Next" }).click();
  } else if (path === "/lab") {
    await page.getByRole("button", { name: "Encrypt", exact: true }).click();
    await page.getByTestId("lab-result").waitFor();
  }
}

await Promise.all(
  [360, 768, 1440].map(async (width) => {
    const page = await browser.newPage({ viewport: { width, height: width === 1440 ? 900 : 780 } });
    for (const [name, path] of Object.entries({ home: "/", app: "/app", visualize: "/visualize", lab: "/lab", about: "/about" })) {
      await page.goto(base + path);
      await fillPage(page, path);
      await page.screenshot({ path: `screenshots/${name}-${width}.png`, fullPage: true });
    }
  }),
);
await browser.close();
