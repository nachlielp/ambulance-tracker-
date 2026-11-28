import { test as setup, expect } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";

/**
 * Signs the shared test account in with a Clerk sign-in token (its password is
 * flagged as breached, so password sign-in is rejected) and saves the session
 * for the specs.
 */
setup("sign in the test account", async ({ page }) => {
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: process.env.CLAUDE_TEST_ACCOUNT_EMAIL! });
  await page.goto("/admin");
  // Only admins reach the admin page; everyone else is sent home.
  await expect(page.getByRole("heading", { name: "ניהול" })).toBeVisible({ timeout: 20_000 });
  await page.context().storageState({ path: "e2e/.auth/user.json" });
});
