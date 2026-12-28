import { defineConfig } from "@playwright/test";

/** `E2E_DEV=1` runs the tests against `next dev`, where React's Strict Mode starts everything twice. */
const DEV = !!process.env.E2E_DEV;
const PORT = DEV ? 3128 : 3127;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  workers: 3,
  fullyParallel: true,
  // Uses the installed Google Chrome, so no browser download is needed.
  use: { channel: "chrome", launchOptions: { args: ["--enable-gpu", "--ignore-gpu-blocklist"] }, baseURL: `http://localhost:${PORT}` },
  // The animation and 3D tests read the screen many times a second, so they run after the others, one at a time.
  projects: [
    { name: "pages", testIgnore: ["sequence.spec.ts", "stage.spec.ts"] },
    { name: "animation", testMatch: ["sequence.spec.ts", "stage.spec.ts"], dependencies: DEV ? [] : ["pages"], fullyParallel: false },
  ],
  webServer: {
    command: `npx next ${DEV ? "dev" : "start"} -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
  },
});
