import { expect, test, type Page } from "@playwright/test";

const PASSWORD = "sequence-test-password";

async function openApp(page: Page) {
  await page.goto("/app");
  // The animation needs the robot. Encryption itself does not.
  await page.locator("canvas[data-robot][data-ready]").waitFor({ timeout: 30_000 });
  await page.getByLabel("Message", { exact: true }).fill("Follow the real path");
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
}

/** Records every step name the page shows while the robot moves. */
const record = (page: Page) =>
  page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { seenSteps: seen });
    new MutationObserver(() => {
      const text = document.querySelector('[data-testid="animation-step"]')?.textContent;
      if (text && seen.at(-1) !== text) seen.push(text);
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
const seenSteps = async (page: Page) =>
  (await page.evaluate(() => (window as unknown as { seenSteps: string[] }).seenSteps))
    .map((s) => /^Round (\d), (\w+):/.exec(s))
    .filter((m) => m !== null)
    .map((m) => `${m[1]}${m[2]}`);

/** The order that the result panel reports: a chain step, then the six nodes, for each round. */
async function reportedOrder(page: Page) {
  const rows = await page.locator("section[aria-labelledby=result-title] li").allInnerTexts();
  expect(rows).toHaveLength(4);
  return rows.flatMap((row, i) => {
    const nodes = row.replace(/Round \d/i, "").match(/[VKPHRO]/g)!;
    expect(nodes).toHaveLength(6);
    return ["VIC", ...nodes].map((n) => `${i + 1}${n}`);
  });
}

/** True if `part` appears in `whole` in the same order. A slow frame may miss a 0.1 s step, but never reorder it. */
function inOrder(part: string[], whole: string[]) {
  let at = 0;
  for (const step of part) {
    at = whole.indexOf(step, at) + 1;
    if (!at) return false;
  }
  return true;
}

/** Watches the whole animation. The result must not be on the page before it ends, and Skip must be there all the time. */
async function waitForEnd(page: Page) {
  const seen = await page.evaluate(
    () =>
      new Promise<{ ms: number; early: boolean; skipMissing: boolean }>((resolve) => {
        const from = performance.now();
        let [early, skipMissing] = [false, false];
        const look = () => {
          if (!document.querySelector('[data-testid="animation-step"]')) return resolve({ ms: performance.now() - from, early, skipMissing });
          if (document.querySelector('[data-testid="result"], [role="alert"].cut')) early = true;
          const skip = [...document.querySelectorAll("button")].find((b) => b.textContent === "Skip animation")?.getBoundingClientRect();
          if (!skip || skip.top < 0 || skip.bottom > innerHeight) skipMissing = true;
          requestAnimationFrame(look);
        };
        look();
      }),
  );
  expect(seen.early, "result before the end").toBe(false);
  expect(seen.skipMissing, "Skip not visible").toBe(false);
  return seen.ms;
}

test("the animation follows the real path forwards and backwards", async ({ page }) => {
  await openApp(page);
  await record(page);
  const bar = page.getByTestId("animation-step");

  await page.getByRole("button", { name: "Encrypt", exact: true }).click();
  await expect(bar).toBeAttached();
  await waitForEnd(page);
  await expect(page.getByTestId("result")).toHaveText(/^WlBLMQ/);
  const order = await reportedOrder(page);
  const forwards = await seenSteps(page);
  expect(forwards.length).toBeGreaterThan(9);
  expect(inOrder(forwards, order), `${forwards} in ${order}`).toBe(true);

  await page.getByRole("button", { name: "Try decrypting it" }).click();
  await record(page);
  await page.getByRole("button", { name: "Decrypt", exact: true }).click();
  await expect(bar).toBeAttached();
  await waitForEnd(page);
  await expect(page.getByTestId("result")).toHaveText("Follow the real path");
  const backwards = await seenSteps(page);
  expect(backwards.length).toBeGreaterThan(9);
  expect(inOrder(backwards, [...order].reverse()), `${backwards}`).toBe(true);
});

test("Skip and instant mode show the same result without the animation", async ({ page }) => {
  await openApp(page);
  const skip = page.getByRole("button", { name: "Skip animation" });
  const result = page.getByTestId("result");
  await page.getByRole("button", { name: "Encrypt", exact: true }).click();
  await skip.click();
  await expect(skip).toBeHidden();
  await expect(result).toHaveText(/^WlBLMQ/);

  await page.getByRole("switch", { name: "Instant mode" }).click();
  await page.getByRole("button", { name: "Try decrypting it" }).click();
  await page.getByRole("button", { name: "Decrypt", exact: true }).click();
  await expect(result).toHaveText("Follow the real path");
  await expect(skip).toBeHidden();
});

test("a wrong password plays only the denied animation, then shows the exact error", async ({ page }) => {
  await openApp(page);
  await page.getByRole("switch", { name: "Instant mode" }).click();
  await page.getByRole("button", { name: "Encrypt", exact: true }).click();
  await page.getByRole("button", { name: "Try decrypting it" }).click();
  await page.getByRole("switch", { name: "Instant mode" }).click();
  await page.getByLabel("Password", { exact: true }).fill("not-the-password");
  await record(page);
  await page.getByRole("button", { name: "Decrypt", exact: true }).click();
  await expect(page.getByTestId("animation-step")).toHaveText("Access denied");
  await expect(page.locator(".sequence-bar")).toContainText("Access denied: wrong password or altered message.");
  await waitForEnd(page);
  const alert = page.getByRole("alert").filter({ hasText: "ACCESS DENIED" });
  await expect(alert).toBeVisible();
  await expect(alert).toContainText("Access denied: wrong password or altered message.");
  await expect(page.getByTestId("result")).toHaveCount(0);
  expect(await seenSteps(page)).toEqual([]);
});

test("encrypt lasts about 6 seconds, and more presses do not start it again", async ({ page }) => {
  await openApp(page);
  const button = page.getByRole("button", { name: /^(Encrypt|Working)$/ });
  await page.evaluate(() => {
    const seen = Object.assign(window, { starts: 0 });
    new MutationObserver((list) => {
      for (const m of list) for (const n of m.addedNodes) if (n instanceof Element && n.matches(".sequence-bar")) seen.starts++;
    }).observe(document.body, { childList: true });
  });
  await button.dblclick();
  const watching = waitForEnd(page);
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(600);
    await button.evaluate((b: HTMLButtonElement) => b.click());
    await page.getByLabel("Password", { exact: true }).press("Enter");
  }
  const ms = await watching;
  expect(ms).toBeGreaterThan(4500);
  expect(ms).toBeLessThan(8000);
  await expect(page.getByTestId("result")).toHaveText(/^WlBLMQ/);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as { starts: number }).starts)).toBe(1);
});

test("on a phone the robot scrolls into view when the animation starts", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openApp(page);
  await page.getByRole("button", { name: "Encrypt", exact: true }).scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(100);
  await page.getByRole("button", { name: "Encrypt", exact: true }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(5);
  await expect(page.locator("canvas[data-robot]")).toBeInViewport({ ratio: 0.9 });
  await page.getByRole("button", { name: "Skip animation" }).click();
  await expect(page.getByTestId("result")).toBeInViewport();
});

test("reduced motion shows the result with no animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openApp(page);
  await page.getByRole("button", { name: "Encrypt", exact: true }).click();
  await expect(page.getByTestId("result")).toHaveText(/^WlBLMQ/);
  await expect(page.getByRole("button", { name: "Skip animation" })).toBeHidden();
});

test("a 3D module in the lab can be chosen with the pointer", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/lab");
  await page.locator(".stage[data-ready]").waitFor({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Caesar" })).toBeVisible();
  // The ring turns, so try places on it until a module other than the first one answers.
  await expect(async () => {
    for (const x of [130, 230, 330, 430, 530]) await page.mouse.click(x, 300);
    await expect(page.getByRole("heading", { level: 2 }).first()).not.toHaveText("Caesar", { timeout: 300 });
  }).toPass({ timeout: 20_000 });
});
