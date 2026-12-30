import { defineConfig } from "@playwright/test";

/** Uses the Chrome that is installed, so nothing has to be downloaded.
 *    pnpm test:e2e                                    against the local server (pnpm dev)
 *    BASE_URL=https://… pnpm test:e2e                 against the deployed site */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  reporter: [["list"]],
  workers: 4,
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:5173",
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    screenshot: "only-on-failure",
    // A recording makes the film tests take more than twice as long (24 s became 55 s). Ask for it: --trace retain-on-failure
    trace: "off",
  },
  // The golden path moves the shared demo clock, so it runs after the read-only checks and alone.
  projects: [
    { name: "people", testMatch: "people.setup.ts" },
    { name: "pages", testMatch: "pages.spec.ts", fullyParallel: true, dependencies: ["people"] },
    { name: "calls", testMatch: "call.spec.ts", fullyParallel: true, dependencies: ["people"] },
    { name: "keyboard", testMatch: "keyboard.spec.ts", dependencies: ["people"] },
    { name: "golden", testMatch: "golden.spec.ts", dependencies: ["pages", "calls", "keyboard"], workers: 1 },
  ],
});
