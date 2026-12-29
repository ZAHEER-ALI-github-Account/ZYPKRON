import AxeBuilder from "@axe-core/playwright";
import { CASES } from "../../lib/attacks/cases";
import { expect, test } from "./test";

test("the break page attacks one cipher, then all of them, and GraphLock only opens with a common password", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/break");
  const path = page.getByRole("navigation", { name: "Ciphers on the way" });
  await expect(path.getByRole("button")).toHaveCount(CASES.length + 1);

  // One cipher with my own text, by keyboard.
  await page.getByLabel("Your message").fill("The old bridge is closed, so take the ferry in the morning.");
  await page.getByRole("button", { name: "Break it" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Recovered text")).toHaveText("THE OLD BRIDGE IS CLOSED, SO TAKE THE FERRY IN THE MORNING.");
  await expect(path.getByRole("button", { name: "Caesar, broken" })).toBeVisible();
  await expect(page.locator("[data-mood]")).toHaveAttribute("data-mood", "attack");

  // An honest failure.
  await path.getByRole("button", { name: /Hill,/ }).click();
  await page.getByRole("button", { name: "Bad known text" }).click();
  await page.getByRole("button", { name: "Break it" }).click();
  await expect(page.getByText("The known text gives no inverse.", { exact: false })).toBeVisible();
  await expect(path.getByRole("button", { name: "Hill, not broken" })).toBeVisible();
  await page.getByRole("button", { name: "Sample text" }).click();

  await page.getByRole("button", { name: "Break all" }).click();
  await expect(page.getByText("These attacks failed.", { exact: true })).toBeVisible({ timeout: 90_000 });
  await expect(page.getByText("GraphLock opened.", { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("This attack failed.", { exact: true })).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole("button", { name: "Break all" })).toBeVisible();
  await expect(path.getByRole("button", { name: "GraphLock, not broken" })).toBeVisible();
  await expect(page.locator("[data-mood]")).toHaveAttribute("data-mood", "held");
  for (const { cipher } of CASES) {
    await expect(path.getByRole("button", { name: `${cipher.name}, ` })).toHaveAttribute("data-mark", /broken|partial/);
  }
  await expect(page.getByRole("table").getByText("Not run yet")).toHaveCount(0);

  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);

  for (const width of [1440, 1024, 390, 360]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width} px`).toBeLessThanOrEqual(0);
  }
});
