import { expect, test, type Page } from "./test";

/** The result appears at the end of the animation, about 6 seconds after the press. */
const AFTER_ANIMATION = { timeout: 20_000 };

const MESSAGE = "سلام 👋 ZYPKRON smoke test";
const PASSWORD = "smoke-test-password";

function watchConsole(page: Page) {
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  return problems;
}

test("encrypts, decrypts and rejects a wrong password", async ({ page }) => {
  const problems = watchConsole(page);
  const requests: string[] = [];
  page.on("request", (r) => requests.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));

  await page.goto("/app");
  await page.getByLabel("Message", { exact: true }).fill(MESSAGE);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Encrypt", exact: true }).click();
  const result = page.getByTestId("result");
  await expect(result).toHaveText(/^WlBLMQ[\w-]+$/, AFTER_ANIMATION);
  const token = await result.innerText();

  await page.getByRole("button", { name: "Try decrypting it" }).click();
  await expect(page.getByLabel("Encrypted text")).toHaveValue(token);
  await page.getByRole("button", { name: "Decrypt", exact: true }).click();
  await expect(result).toHaveText(MESSAGE, AFTER_ANIMATION);

  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Decrypt", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "ACCESS DENIED" })).toContainText(
    "Access denied: wrong password or altered message.",
    AFTER_ANIMATION,
  );

  expect(requests.filter((r) => r.includes(PASSWORD) || r.includes(token) || r.startsWith("POST"))).toEqual([]);
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toMatch(
    /smoke-test|wrong-password|WlBLMQ/,
  );
  expect(page.url()).toMatch(/\/app$/);
  expect(problems).toEqual([]);
});

test("the graph view steps through and compares passwords", async ({ page }) => {
  await page.goto("/visualize");
  await page.getByRole("button", { name: "Show the path" }).click();
  await expect(page.getByText("Step 1 of 29")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Step 2 of 29")).toBeVisible();
  await page.getByText("Compare passwords").click();
  await page.getByRole("button", { name: "Compare paths" }).click();
  await expect(page.getByRole("heading", { name: "karachi124" })).toBeVisible();
});

test("the lab finds and runs a cipher", async ({ page }) => {
  await page.goto("/lab");
  await page.getByLabel("Search ciphers").fill("hill");
  await page.getByRole("button", { name: /Hill/ }).click();
  await page.getByRole("button", { name: "Encrypt", exact: true }).click();
  await expect(page.getByTestId("lab-result")).toHaveText("POH");
});

test("the live tests report honest results", async ({ page }) => {
  await page.goto("/about");
  await page.getByRole("button", { name: /Tamper check/ }).click();
  await expect(page.getByText("Access denied: wrong password or altered message.")).toBeVisible();
  await page.getByRole("button", { name: /Randomness/ }).click();
  await expect(page.getByText("The two outputs are different.")).toBeVisible();
});

for (const width of [360, 768, 1440]) {
  test(`no page scrolls sideways at ${width} px`, async ({ page }) => {
    const problems = watchConsole(page);
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/", "/app", "/visualize", "/lab", "/about"]) {
      await page.goto(path);
      const [scroll, client] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ]);
      expect(scroll, path).toBeLessThanOrEqual(client);
    }
    expect(problems).toEqual([]);
  });
}
