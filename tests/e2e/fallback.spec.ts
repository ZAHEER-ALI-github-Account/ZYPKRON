import { expect, test, type Page } from "@playwright/test";

/** The result appears at the end of the animation, about 6 seconds after the press. */
const AFTER_ANIMATION = { timeout: 20_000 };

async function encryptWorks(page: Page) {
  await page.getByLabel("Message", { exact: true }).fill("no 3D needed");
  await page.getByLabel("Password", { exact: true }).fill("fallback-password");
  await page.getByRole("button", { name: "Encrypt", exact: true }).click();
  await expect(page.getByTestId("result")).toHaveText(/^WlBLMQ/, AFTER_ANIMATION);
}

test("shows a still robot and keeps working without WebGL", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith("webgl") ? null : (original as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  await page.goto("/app");
  const still = page.locator("img[data-robot=still]");
  await expect(still).toBeVisible();
  expect(await still.evaluate((img: HTMLImageElement) => img.decode().then(() => img.naturalWidth))).toBeGreaterThan(1000);
  await expect(page.locator("canvas[data-robot]")).toHaveCount(0);
  await encryptWorks(page);
});

test("switches to the still robot if the 3D view crashes", async ({ page }) => {
  await page.goto("/app");
  await expect(page.locator("canvas[data-robot][data-ready]")).toBeVisible({ timeout: 40_000 });
  await page
    .locator("canvas[data-robot]")
    .evaluate((c: HTMLCanvasElement) => c.getContext("webgl")!.getExtension("WEBGL_lose_context")!.loseContext());
  await expect(page.locator("img[data-robot=still]")).toBeVisible();
  await encryptWorks(page);
});
