import { defineConfig, devices } from "@playwright/test";

// Not 3000 or near it, where dev servers run.
const url = "http://localhost:3199";

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: { baseURL: url, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
  // Serves the last `pnpm build`.
  webServer: { command: "pnpm start --port 3199", url },
});
