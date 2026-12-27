import { expect, test, type Page } from "@playwright/test";

const PASSWORD = "sequence-test-password";

async function openApp(page: Page) {
  await page.goto("/app");
  // The animation needs the robot. Encryption itself does not.
  await page.locator(".stage canvas").waitFor({ timeout: 30_000 });
  await page.locator(".stage[data-ready]").waitFor({ timeout: 30_000 });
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

test("the animation follows the real path forwards and backwards", async ({ page }) => {
  await openApp(page);
  await record(page);
  const bar = page.getByTestId("animation-step");

  await page.getByRole("button", { name: "Encrypt", exact: true }).click();
  await expect(bar).toBeVisible();
  // The result is there while the robot is still moving, and it can be copied.
  await expect(page.getByTestId("result")).toHaveText(/^WlBLMQ/);
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(bar).toBeVisible();
  await expect(bar).toBeHidden({ timeout: 12_000 });
  const order = await reportedOrder(page);
  const forwards = await seenSteps(page);
  expect(forwards.length).toBeGreaterThan(9);
  expect(inOrder(forwards, order), `${forwards} in ${order}`).toBe(true);

  await page.getByRole("button", { name: "Try decrypting it" }).click();
  await record(page);
  await page.getByRole("button", { name: "Decrypt", exact: true }).click();
  await expect(bar).toBeVisible();
  await expect(bar).toBeHidden({ timeout: 12_000 });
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

test("a wrong password plays only the denied animation", async ({ page }) => {
  await openApp(page);
  await page.getByRole("switch", { name: "Instant mode" }).click();
  await page.getByRole("button", { name: "Encrypt", exact: true }).click();
  await page.getByRole("button", { name: "Try decrypting it" }).click();
  await page.getByRole("switch", { name: "Instant mode" }).click();
  await page.getByLabel("Password", { exact: true }).fill("not-the-password");
  await record(page);
  await page.getByRole("button", { name: "Decrypt", exact: true }).click();
  await expect(page.getByTestId("animation-step")).toHaveText("Access denied");
  await expect(page.getByRole("alert").filter({ hasText: "ACCESS DENIED" })).toBeVisible();
  expect(await seenSteps(page)).toEqual([]);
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
