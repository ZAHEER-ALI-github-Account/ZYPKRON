import { test as base, expect, type Page } from "@playwright/test";

/** Every browser test uses this one. It fails when a page writes an error to the console. */
export const test = base.extend<{ noConsoleErrors: void }>({
  noConsoleErrors: [
    async ({ context }, use) => {
      const problems: string[] = [];
      context.on("console", (m) => m.type() === "error" && problems.push(m.text()));
      context.on("weberror", (e) => problems.push(e.error().message));
      await use();
      expect(problems, "console errors").toEqual([]);
    },
    { auto: true },
  ],
});
export { expect, type Page };
