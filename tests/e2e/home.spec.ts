import { expect, test, type Page } from "@playwright/test";
import vectors from "../vectors.json" with { type: "json" };

const [first, second] = vectors.vectors;

/** Scrolls inside the "How it works" scene. 0 is its beginning and 1 its end. */
const scrollScene = (page: Page, part: number) =>
  page.evaluate((p) => {
    const scene = document.querySelector("#how-title")!.closest("section")!;
    const top = scene.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + (scene.offsetHeight - innerHeight) * p, behavior: "instant" });
  }, part);

test("Home shows the paths of the test vectors", async ({ page }) => {
  await page.goto("/");
  const round = page.getByRole("group", { name: "Round" }).getByRole("button", { name: "Round 1" });
  await expect(round).toContainText(first.paths[0].split("").join(" "), { timeout: 20_000 });
  await page.getByLabel("Try a sample password").fill(second.password);
  await expect(round).toContainText(second.paths[0].split("").join(" "), { timeout: 20_000 });
});

test("the chest opens and the energy visits the nodes in the real order", async ({ page }) => {
  await page.goto("/");
  await scrollScene(page, 0);
  await page.locator("canvas[data-chest][data-ready]").waitFor({ timeout: 30_000 });
  await scrollScene(page, 0.45);
  const chain = page.getByRole("list", { name: "Path in round 1" });
  await expect(chain).toBeVisible();
  // Watches two full walks, so that one complete path is always seen from its beginning.
  const seen = await chain.evaluate(async (list) => {
    const nodes: string[] = [];
    const end = performance.now() + 13_500;
    while (performance.now() < end) {
      const now = list.querySelector("[data-now] b")?.textContent;
      if (now && now !== nodes.at(-1)) nodes.push(now);
      await new Promise(requestAnimationFrame);
    }
    return nodes.join("");
  });
  expect(seen).toContain(first.paths[0]);
});

test("the message on Home is really encrypted, with a new result each time", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Encrypt again" }).scrollIntoViewIfNeeded();
  const cipher = page.getByText("What anyone else sees").locator("xpath=following-sibling::p[1]");
  const done = page.getByText(/^Encrypted text, \d+ characters\.$/);
  await expect(done).toBeAttached({ timeout: 20_000 });
  const before = await cipher.textContent();
  expect(before).toMatch(/^WlBLMQ/);
  await page.getByRole("button", { name: "Encrypt again" }).click();
  await expect(cipher).not.toHaveText(before!, { timeout: 20_000 });
  await expect(done).toBeAttached({ timeout: 20_000 });
  expect(await cipher.textContent()).not.toBe(before);

  // The other page can open it with the sample password.
  const token = await cipher.textContent();
  await page.goto("/app");
  await page.getByText("Decrypt", { exact: true }).first().click();
  await page.getByLabel("Encrypted text").fill(token!);
  await page.getByLabel("Password", { exact: true }).fill(first.password);
  await page.getByRole("button", { name: "Decrypt", exact: true }).click();
  await expect(page.getByTestId("result")).toHaveText("Meet me at the library at five.", { timeout: 20_000 });
});

test("with reduced motion all four steps are on the page at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const name of ["Password", "Graph path", "Four rounds", "Seal"]) {
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  }
  await expect(page.locator("canvas[data-chest]")).toHaveCount(0);
});
