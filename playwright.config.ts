/**
 * Browser e2e suite — the app's one test seam (spec #3, Testing Decisions).
 * Runs against local dev: Vite on E2E_PORT plus the Convex dev deployment in
 * .env.local, signed in as the shared test account with a Clerk sign-in token.
 * Never point it at production. See e2e/README.md.
 */
import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
// @clerk/testing reads these names; the app's .env.local uses the VITE_ one.
process.env.CLERK_PUBLISHABLE_KEY ??= process.env.VITE_CLERK_PUBLISHABLE_KEY;

const PORT = Number(process.env.E2E_PORT ?? 5174);
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global.setup.ts",
  // One Chrome at a time: the suite takes a single `heavy -w 1` slot, and the
  // dev database is shared with other worktrees.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
    locale: "he-IL",
    trace: "retain-on-failure",
    ...(process.env.CHROMIUM_PATH ? { launchOptions: { executablePath: process.env.CHROMIUM_PATH } } : {}),
  },
  projects: [
    { name: "auth", testMatch: /auth\.setup\.ts/ },
    {
      name: "app",
      testMatch: /\.spec\.ts/,
      dependencies: ["auth"],
      use: { storageState: "e2e/.auth/user.json" },
    },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
