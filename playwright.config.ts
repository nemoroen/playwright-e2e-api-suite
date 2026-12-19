import { defineConfig, devices } from "@playwright/test";

const FIXTURE_PORT = Number(process.env.FIXTURE_PORT ?? 4173);
const FIXTURE_URL = `http://127.0.0.1:${FIXTURE_PORT}`;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 30_000,
  expect: {
    timeout: 10_000,
  },
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "playwright-report" }],
    ["junit", { outputFile: "test-results/junit.xml" }],
  ],
  use: {
    baseURL: FIXTURE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
  },
  webServer: {
    command: "node fixture-app/server.mjs",
    url: `${FIXTURE_URL}/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 15_000,
    env: {
      PORT: String(FIXTURE_PORT),
    },
  },
  projects: [
    {
      name: "api",
      testMatch: /tests\/api\/.*\.spec\.ts/,
      use: {
        extraHTTPHeaders: {
          Accept: "application/json, text/html;q=0.9",
        },
      },
    },
    {
      name: "desktop-chromium",
      testMatch: /tests\/e2e\/.*\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "mobile-chromium",
      testMatch: /tests\/e2e\/(portfolio|nemoroen)\.spec\.ts/,
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 390, height: 844 },
      },
    },
  ],
});
