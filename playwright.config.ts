import { defineConfig } from "@playwright/test";

const PORT = 3127;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  workers: 3,
  fullyParallel: true,
  // Uses the installed Google Chrome, so no browser download is needed.
  use: { channel: "chrome", launchOptions: { args: ["--enable-gpu", "--ignore-gpu-blocklist"] }, baseURL: `http://localhost:${PORT}` },
  // The animation tests read the screen many times a second, so they run after the others, one at a time.
  projects: [
    { name: "pages", testIgnore: "sequence.spec.ts" },
    { name: "animation", testMatch: "sequence.spec.ts", dependencies: ["pages"], fullyParallel: false },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
  },
});
