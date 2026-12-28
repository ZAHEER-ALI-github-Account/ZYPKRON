import { expect, test, type Page } from "@playwright/test";
import { CIPHERS } from "../../lib/ciphers";

const NAMES: Record<string, string> = { V: "Vigenere", K: "Keyword", P: "Playfair", H: "Hill", R: "Rail Fence", O: "Route" };
const named = (path: string) => [...path].map((n) => NAMES[n]).join(", ");
const WIDTHS = [
  [1440, 860],
  [1366, 700],
  [390, 844],
  [360, 640],
] as const;

const withoutWebGL = (page: Page) =>
  page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith("webgl") ? null : (original as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });

test("the graph opens with a real path and walks along it in order", async ({ page }) => {
  await page.goto("/visualize");
  const player = page.getByRole("region", { name: "Path player" });
  await expect(player.getByText("Step 1 of 29, round 1")).toBeVisible();
  await expect(page.getByText("Do not type a real password here.")).toBeVisible();
  // The path of karachi123 in tests/vectors.json.
  await expect(player.getByRole("list")).toHaveAccessibleName(`Path: ${named("KRHPOV")}`);
  let walked = "";
  for (let i = 0; i < 6; i++) {
    await player.getByRole("button", { name: "Next" }).click();
    walked += await player.locator("li[data-now]").innerText();
  }
  expect(walked).toBe("KRHPOV");
  await player.getByRole("button", { name: "Previous" }).click();
  await expect(player.getByText("Step 6 of 29, round 1")).toBeVisible();
  await expect(player.locator("li[data-now]")).toHaveText("O");
});

test("the graph player plays, pauses, changes speed and jumps to a round", async ({ page }) => {
  await page.goto("/visualize");
  const player = page.getByRole("region", { name: "Path player" });
  const slider = player.getByRole("slider", { name: "Step" });
  await expect(slider).toHaveValue("1");
  await player.getByText("2x", { exact: true }).click();
  await player.getByRole("button", { name: "Play" }).click();
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(2);
  await player.getByRole("button", { name: "Pause" }).click();
  const stopped = await slider.inputValue();
  await page.waitForTimeout(1600);
  await expect(slider).toHaveValue(stopped);
  await player.getByRole("group", { name: "Round" }).getByText("3", { exact: true }).click();
  await expect(player.getByText("Step 15 of 29, round 3")).toBeVisible();
  await slider.fill("29");
  await expect(player.getByText("Step 29 of 29, after the last round")).toBeVisible();
  await expect(player.getByRole("button", { name: "Next" })).toBeDisabled();
});

test("the graph compares two passwords with the same demo salt", async ({ page }) => {
  await page.goto("/visualize");
  await page.getByText("Compare passwords").click();
  const comparison = page.getByRole("region", { name: "Comparison" });
  await expect(comparison.getByRole("img", { name: "Path for karachi123 in round 1: K, R, H, P, O, V" })).toBeVisible({ timeout: 20_000 });
  await expect(comparison.getByRole("img", { name: "Path for karachi124 in round 1: O, K, R, V, P, H" })).toBeVisible();
  await page.getByLabel("Second demo password").fill("karachi123");
  await page.getByRole("button", { name: "Compare paths" }).click();
  await expect(comparison.getByRole("heading", { name: "The same password gives the same path" })).toBeVisible();
});

test("a row of the byte map opens that step", async ({ page }) => {
  await page.goto("/visualize");
  const rows = page.getByRole("region", { name: "What 29 steps do to the bytes" }).getByRole("button");
  await expect(rows).toHaveCount(29);
  await rows.nth(20).click();
  await expect(page.getByText("Step 21 of 29, round 3")).toBeVisible();
});

test("all twelve ciphers encrypt and decrypt in the lab", async ({ page }) => {
  await page.goto("/lab");
  const list = page.locator("button[aria-pressed]");
  await expect(list).toHaveCount(12);
  for (const [i, cipher] of CIPHERS.entries()) {
    await list.nth(i).click();
    const tool = page.getByRole("article", { name: cipher.name });
    await expect(tool).toBeVisible();
    await tool.getByRole("button", { name: "Encrypt", exact: true }).click();
    const output = await tool.getByTestId("lab-result").innerText();
    await tool.getByRole("button", { name: "Decrypt this" }).click();
    await expect(tool.getByTestId("lab-result")).toHaveText(cipher.decrypt(output, cipher.sample.keys).output);
    for (const part of ["Step by step", "Known weakness", "Part used in GraphLock", "What the module shows"]) {
      await expect(tool.getByText(part, { exact: true })).toBeVisible();
    }
  }
});

test("the lab search narrows the list and VIC is marked as simplified", async ({ page }) => {
  await page.goto("/lab");
  const search = page.getByLabel("Search ciphers");
  await search.fill("vic");
  await expect(page.locator("button[aria-pressed]")).toHaveCount(1);
  await page.locator("button[aria-pressed]").click();
  await expect(page.getByRole("heading", { name: "VIC (simplified teaching version)" })).toBeVisible();
  await expect(page.getByText("This is a simplified teaching version.")).toBeVisible();
  await search.fill("no such cipher");
  await expect(page.getByText("No cipher matches this search.")).toBeVisible();
});

test("how it works explains every step, the real format and the team", async ({ page }) => {
  await page.goto("/about");
  for (const part of ["1. Eyes", "2. Neck cables", "3. Core rings", "4. Core nodes", "5. Chest armour", "6. Shoulder armour"]) {
    await expect(page.getByText(part, { exact: true })).toBeAttached();
  }
  await page.getByLabel("Type something and watch its bytes").fill("é");
  await expect(page.getByText("1 characters, 2 bytes, and 14 filler bytes in orange.")).toBeVisible();
  await page.getByRole("heading", { name: "Inside one encrypted message" }).scrollIntoViewIfNeeded();
  // 4 + 1 + 16 + 12 + (32 padded + 16 for the AES check) + 32
  await expect(page.getByRole("img", { name: /^113 bytes in hex\. salt takes 16 of them\.$/ })).toBeVisible();
  // Nine sources and the heading row.
  await expect(page.getByRole("row")).toHaveCount(10);
  for (const name of ["Zaheer Ali", "Pawan", "Karan"]) await expect(page.locator("main").getByText(name).last()).toBeVisible();
});

test("the avalanche test runs by itself and is honest about its meaning", async ({ page }) => {
  await page.goto("/about");
  await page.getByRole("heading", { name: "Avalanche" }).scrollIntoViewIfNeeded();
  await expect(page.getByText("Near 50% is a sign of good mixing. It is not proof of security.")).toBeVisible({ timeout: 20_000 });
});

for (const mode of ["reduced motion", "no WebGL"] as const) {
  test(`graph, lab and how it works are complete with ${mode}`, async ({ page }) => {
    if (mode === "no WebGL") await withoutWebGL(page);
    else await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/visualize");
    await expect(page.getByText("Step 1 of 29")).toBeVisible();
    if (mode === "no WebGL") {
      await expect(page.getByRole("img", { name: `Round 1 path: ${named("KRHPOV")}` })).toBeVisible();
      await expect(page.locator(".stage canvas")).toHaveCount(0);
    } else {
      await expect(page.locator(".stage[data-ready] canvas")).toBeVisible({ timeout: 40_000 });
    }
    await page.goto("/lab");
    await expect(page.getByTestId("lab-result")).toHaveText("KHOOR");
    await page.goto("/about");
    // Every step has its own still picture, and the page has no moving robot.
    const pictures = page.getByRole("region", { name: "The six steps" }).getByRole("img");
    await expect(pictures).toHaveCount(7);
    await expect(page.locator("canvas[data-robot]")).toHaveCount(0);
  });
}

test("a phone without WebGL shows the flat drawings with nothing over them", async ({ page }) => {
  await withoutWebGL(page);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [path, name] of [["/visualize", /^Round 1 path/], ["/lab", /^Twelve cipher modules/]] as const) {
    await page.goto(path);
    await expect(page.getByRole("img", { name })).toBeVisible();
    await expect(page.locator(".stage")).toBeHidden();
  }
});

for (const [width, height] of WIDTHS) {
  test(`the three pages fit at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const path of ["/visualize", "/lab", "/about"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      if (path === "/visualize") await expect(page.getByText("Step 1 of 29")).toBeVisible();
      const spill = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(spill, path).toBeLessThanOrEqual(0);
    }
  });
}
