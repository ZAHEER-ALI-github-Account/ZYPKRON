import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./test";

/** The result appears at the end of the animation, about 6 seconds after the press. */
const AFTER_ANIMATION = { timeout: 20_000 };

const PATHS = ["/", "/app", "/visualize", "/lab", "/break", "/about"];

async function violations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

for (const width of [360, 1440]) {
  test(`every page meets the automatic WCAG AA checks at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of PATHS) {
      await page.goto(path);
      // The text of the hero fades in first. Its contrast counts once it is fully there.
      if (path === "/") await expect(page.locator("#hero-title").locator("..")).toHaveCSS("opacity", "1", { timeout: 15_000 });
      expect(await violations(page), path).toEqual([]);
    }
  });
}

test("results and errors meet the automatic WCAG AA checks", async ({ page }) => {
  await page.goto("/app");
  await page.getByRole("switch", { name: "Instant mode" }).click();
  await page.getByLabel("Message", { exact: true }).fill("hello");
  await page.getByLabel("Password", { exact: true }).fill("quality-password");
  await page.getByRole("button", { name: "Encrypt", exact: true }).click();
  await expect(page.getByTestId("result")).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.getByRole("button", { name: "Try decrypting it" }).click();
  await page.getByLabel("Password", { exact: true }).fill("wrong");
  await page.getByRole("button", { name: "Decrypt", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "ACCESS DENIED" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.goto("/visualize");
  await page.getByRole("button", { name: "Show the path" }).click();
  await expect(page.getByText("Step 1 of 29")).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("a message can be encrypted with the keyboard only", async ({ page }) => {
  await page.goto("/app");
  await page.getByLabel("Message", { exact: true }).focus();
  await page.keyboard.type("keyboard only");
  const password = page.getByLabel("Password", { exact: true });
  for (let i = 0; i < 6 && !(await password.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await page.keyboard.type("keyboard-password");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("result")).toHaveText(/^WlBLMQ/, AFTER_ANIMATION);
  await expect(page.getByRole("status").filter({ hasText: "Message encrypted." })).toBeAttached();
});

test("security headers and page metadata are present", async ({ page }) => {
  for (const path of PATHS) {
    const headers = (await page.goto(path))!.headers();
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("no-referrer");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-powered-by"]).toBeUndefined();
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{30,}/);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /opengraph-image/);
  }
  const titles = new Set<string>();
  for (const path of PATHS) {
    await page.goto(path);
    titles.add(await page.title());
  }
  expect(titles.size).toBe(PATHS.length);
});
