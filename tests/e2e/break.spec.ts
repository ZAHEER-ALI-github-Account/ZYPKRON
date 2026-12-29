import AxeBuilder from "@axe-core/playwright";
import { CASES } from "../../lib/attacks/cases";
import { expect, test, type Page } from "./test";

const NAMES = ["Caesar", "ROT-13", "Monoalphabetic", "Keyword", "Homophonic", "Playfair", "Hill", "Vigenere", "Vernam", "VIC", "Rail Fence", "Route", "GraphLock"];
const pathOf = (page: Page) => page.getByRole("navigation", { name: "Ciphers on the way" });
/** The names of all hexagons that are not grey. */
const marked = (page: Page) => pathOf(page).locator("button:not([data-mark=open])").evaluateAll((all) => all.map((b) => b.textContent));

test("the break page attacks one cipher, then all of them, and GraphLock only opens with a common password", async ({ page }) => {
  test.setTimeout(330_000);
  await page.goto("/break");
  const path = pathOf(page);
  await expect(path.getByRole("button")).toHaveCount(CASES.length + 1);

  // One cipher with my own text, by keyboard.
  await page.getByLabel("Your message").fill("The old bridge is closed, so take the ferry in the morning.");
  await page.getByRole("button", { name: "Break Caesar" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Recovered text")).toHaveText("THE OLD BRIDGE IS CLOSED, SO TAKE THE FERRY IN THE MORNING.");
  await expect(path.getByRole("button", { name: "Caesar, broken" })).toBeVisible();
  await expect(page.locator("[data-mood]")).toHaveAttribute("data-mood", "attack");

  // An honest failure.
  await path.getByRole("button", { name: /Hill,/ }).click();
  await page.getByRole("button", { name: "Bad known text" }).click();
  await page.getByRole("button", { name: "Break Hill" }).click();
  await expect(page.getByText("The known text gives no inverse.", { exact: false })).toBeVisible();
  await expect(path.getByRole("button", { name: "Hill, not broken" })).toBeVisible();
  await page.getByRole("button", { name: "Sample text" }).click();

  await page.getByRole("button", { name: "Break all" }).click();
  await expect(page.getByText("These attacks failed.", { exact: true })).toBeVisible({ timeout: 150_000 });
  await expect(page.getByText("GraphLock opened.", { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("This attack failed.", { exact: true })).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole("button", { name: "Break all" })).toBeVisible();
  await expect(path.getByRole("button", { name: "GraphLock, not broken" })).toBeVisible();
  await expect(page.locator("[data-mood]")).toHaveAttribute("data-mood", "held");
  for (const name of NAMES.slice(0, -1)) {
    await expect(path.getByRole("button", { name: `${name}, ` })).toHaveAttribute("data-mark", /broken|partial/);
  }
  await expect(page.getByRole("table").last().getByText("Not run yet")).toHaveCount(0);

  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);

  for (const width of [1440, 1024, 390, 360]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width} px`).toBeLessThanOrEqual(0);
  }
});

test("a hexagon breaks only its own cipher, in any order, and ends the attack before it", async ({ page }) => {
  await page.goto("/break");
  const path = pathOf(page);
  const robot = page.locator("[data-mood]");

  await path.getByRole("button", { name: /^11 / }).click();
  await expect(path.getByRole("button", { name: "11 Rail Fence, broken" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Break again" })).toBeInViewport();
  await page.waitForTimeout(2500);
  await expect(page.locator("#stop-title")).toHaveText("Rail Fence");
  await expect(page.locator("#stop-title")).toBeInViewport();
  expect(await marked(page)).toEqual(["11 Rail Fence"]);

  // The test of GraphLock takes seconds, so it is still running here.
  await path.getByRole("button", { name: /^GL / }).click();
  await expect(path.getByRole("button", { name: "GL GraphLock, running" })).toBeVisible();
  await path.getByRole("button", { name: /^5 / }).click();
  await expect(path.getByRole("button", { name: /5 Homophonic, (broken|partly read)/ })).toBeVisible();
  await page.waitForTimeout(6000);
  await expect(page.locator("#stop-title")).toContainText("Homophonic");
  await expect(robot).toHaveAttribute("data-mood", "attack");
  expect(await marked(page)).toEqual(["5 Homophonic", "11 Rail Fence"]);

  // "Break all" clears, begins with 1, and also ends at once.
  await page.getByRole("button", { name: "Break all" }).click();
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  // Two ciphers with their steps and one pause take about six seconds.
  await expect(path.getByRole("button", { name: "2 ROT-13, broken" })).toBeVisible({ timeout: 15_000 });
  await path.getByRole("button", { name: /^8 / }).click();
  await expect(path.getByRole("button", { name: "8 Vigenere, broken" })).toBeVisible();
  await page.waitForTimeout(3000);
  expect(await marked(page)).toEqual(["1 Caesar", "2 ROT-13", "8 Vigenere"]);
  await page.getByRole("button", { name: "Reset" }).click();
  expect(await marked(page)).toEqual([]);
  await expect(robot).toHaveAttribute("data-mood", "calm");

  await path.getByRole("button", { name: /^9 / }).focus();
  await expect(path.getByText("Vernam: Useless if the key is used twice")).toBeVisible();
  for (const [width, height] of [[1440, 860], [1366, 700], [390, 844], [360, 640]]) {
    await page.setViewportSize({ width, height });
    // Every name is inside the window, in one piece, and clear of its neighbours.
    const problems = await path.locator("[data-name]").evaluateAll((all) => {
      const boxes = all.map((e) => e.getBoundingClientRect());
      return all.filter((e, i) => e.scrollWidth > e.clientWidth + 1 || boxes[i].left < 0 || boxes[i].right > innerWidth || boxes.some((b, k) => k !== i && b.left < boxes[i].right && b.right > boxes[i].left && b.top < boxes[i].bottom && b.bottom > boxes[i].top)).map((e) => e.textContent);
    });
    expect(problems, `${width} px`).toEqual([]);
    // Name and result are both on the screen after a press.
    await path.getByRole("button", { name: /^12 / }).click();
    await expect(page.getByRole("region", { name: "Result of the attack" }).locator("b").first()).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#stop-title")).toBeInViewport({ ratio: 1 });
    await expect(robot).toBeInViewport();
  }
});

test("every cipher explains itself, shows its steps in order and ends with values of that run", async ({ page }) => {
  await page.goto("/break");
  for (const [i, item] of CASES.entries()) {
    const article = page.getByRole("article");
    if (i) await page.getByRole("button", { name: /^Next: / }).click();
    await expect(article.getByRole("heading", { level: 2 })).toHaveText(item.cipher.name);
    for (const text of [item.works, item.weakness, item.next]) await expect(article.getByText(text, { exact: true })).toBeVisible();
    await expect(article.locator("section li")).toHaveText(item.steps);
  }
  await pathOf(page).getByRole("button", { name: /^1 / }).click();
  for (const step of CASES[0].steps) await expect(page.locator("li[aria-current=step]").filter({ hasNot: page.getByRole("button") })).toHaveText(step);
  const line = await page.getByRole("region", { name: "Result of the attack" }).innerText();
  const shift = /Tried 25 shifts\. Shift (\d+) gave readable English\. Key: (\d+)\./.exec(line)!;
  expect(shift[1]).toBe(shift[2]);
  await expect(page.getByText(`Shift ${shift[1]}`, { exact: true })).toHaveCount(2);
  await expect(page.getByText("It is not the historical order.").first()).toBeVisible();

  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("table")).toHaveCount(1);
  await expect(page.getByRole("banner")).toBeHidden();
  await expect(page.getByRole("columnheader")).toHaveText(["Cipher", "Weakness", "How it broke", "What we needed next", "Time"]);
});
