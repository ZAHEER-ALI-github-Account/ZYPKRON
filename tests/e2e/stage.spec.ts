import { expect, test, type Page } from "./test";

/** 3D starts after the text. A development server also has to compile the page first. */
const START = { timeout: 45_000 };

/**
 * The share of pixels, in percent, that differ clearly from a near neighbour. It is measured on the screen, not in the code.
 * The empty backdrop gives almost 0, the flat drawings 4 to 7, and the 3D diagrams 11 to 15.
 */
async function detail(page: Page, clip = { x: 40, y: 120, width: 680, height: 660 }) {
  const png = (await page.screenshot({ clip })).toString("base64");
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: "image/png" }));
    const g = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
    g.drawImage(image, 0, 0);
    const p = g.getImageData(0, 0, image.width, image.height).data;
    let edges = 0;
    for (let i = 0; i < p.length - 12; i += 4) if (Math.abs(p[i] - p[i + 8]) + Math.abs(p[i + 1] - p[i + 9]) > 24) edges++;
    return (edges / (p.length / 4)) * 100;
  }, png);
}
const SOMETHING = 3;
const DIAGRAM_3D = 9;

const live = (page: Page) => page.locator(".stage[data-ready]:not([data-flat]) canvas");

async function sees3D(page: Page) {
  await expect(live(page)).toBeVisible(START);
  await expect.poll(() => detail(page), START).toBeGreaterThan(DIAGRAM_3D);
}

/** Takes the WebGL context away, as a driver restart does. */
const loseContext = (page: Page, canvas: string) =>
  page.locator(canvas).evaluate((c: HTMLCanvasElement) => {
    (c.getContext("webgl2") ?? c.getContext("webgl"))!.getExtension("WEBGL_lose_context")!.loseContext();
  });

test.use({ viewport: { width: 1440, height: 860 } });

for (const path of ["/lab", "/visualize"]) {
  test(`the 3D diagram of ${path} is still there after 30 seconds`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto(path);
    await sees3D(page);
    for (let second = 0; second < 30; second += 3) {
      await page.waitForTimeout(3000);
      expect(await detail(page), `after ${second + 3} seconds`).toBeGreaterThan(DIAGRAM_3D);
    }
  });

  test(`the 3D diagram of ${path} comes back after a lost WebGL context`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto(path);
    await sees3D(page);
    await loseContext(page, ".stage canvas");
    // The flat drawing takes its place at once.
    await expect(page.locator(".stage[data-ready]")).toHaveCount(0);
    await expect.poll(() => detail(page)).toBeGreaterThan(SOMETHING);
    await sees3D(page);
  });
}

test("moving between all pages twice always shows the diagrams and frees the 3D of the page that was left", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/");
  for (let round = 0; round < 2; round++) {
    for (const path of ["/app", "/visualize", "/lab", "/about", "/"]) {
      await page.locator(`header a[href="${path}"]`).first().click();
      await expect(page).toHaveURL((url) => url.pathname === path, START);
      if (path === "/visualize" || path === "/lab") await sees3D(page);
      else await expect(page.locator(".stage canvas")).toHaveCount(0);
    }
  }
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/\/lab$/);
  await sees3D(page);
});

test("the diagram survives another tab, new window sizes, scrolling and a search", async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.goto("/lab");
  await sees3D(page);
  const other = await context.newPage();
  await other.bringToFront();
  await other.waitForTimeout(1500);
  await other.close();
  await page.bringToFront();
  await sees3D(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await page.waitForTimeout(800);
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await expect.poll(() => detail(page, { x: 0, y: 100, width: 390, height: 360 })).toBeGreaterThan(SOMETHING);
  await page.setViewportSize({ width: 1440, height: 860 });
  await sees3D(page);
  await page.getByLabel("Search ciphers").fill("playfair");
  await page.locator("button[aria-pressed]").click();
  await page.waitForTimeout(1000);
  await sees3D(page);
});

test("when 3D keeps failing, the flat drawing stays", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/visualize");
  for (let i = 0; i < 4; i++) {
    await sees3D(page);
    await loseContext(page, ".stage canvas");
    await expect(page.locator(".stage canvas")).toHaveCount(0);
  }
  await expect(page.locator(".stage[data-flat]")).toBeAttached();
  await expect(page.getByRole("img", { name: /^Round 1 path/ })).toBeVisible();
  await expect.poll(() => detail(page)).toBeGreaterThan(SOMETHING);
});

for (const [path, clip] of [
  ["/", { x: 720, y: 100, width: 700, height: 700 }],
  ["/app", { x: 760, y: 100, width: 660, height: 700 }],
  ["/about", { x: 720, y: 100, width: 700, height: 700 }],
] as const) {
  test(`the robot on ${path} is there, and comes back after a lost WebGL context`, async ({ page }) => {
    test.setTimeout(120_000);
    const robot = page.locator("canvas[data-robot][data-ready]");
    await page.goto(path);
    await expect(robot).toBeVisible(START);
    await expect.poll(() => detail(page, clip), START).toBeGreaterThan(SOMETHING);
    await page.waitForTimeout(5000);
    const before = await detail(page, clip);
    await loseContext(page, "canvas[data-robot]");
    await expect(page.locator("img[data-robot=still]")).toBeVisible();
    expect(await detail(page, clip)).toBeGreaterThan(SOMETHING);
    await expect(robot).toBeVisible(START);
    // The lamps need a moment to be as bright as before.
    await expect.poll(() => detail(page, clip), START).toBeGreaterThan(before * 0.8);
  });
}
