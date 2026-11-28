import { clerkSetup } from "@clerk/testing/playwright";

/** Fetches a Clerk testing token once, before any browser starts. */
export default async function globalSetup() {
  for (const name of ["CLERK_PUBLISHABLE_KEY", "CLERK_SECRET_KEY", "VITE_CONVEX_URL"]) {
    if (!process.env[name]) throw new Error(`${name} is missing: copy .env.local (Clerk dev + Convex dev) into the worktree`);
  }
  if (!process.env.CLERK_PUBLISHABLE_KEY!.startsWith("pk_test_")) {
    throw new Error("e2e must use the Clerk development instance (pk_test_…)");
  }
  if (!process.env.CLAUDE_TEST_ACCOUNT_EMAIL) {
    throw new Error("CLAUDE_TEST_ACCOUNT_EMAIL is missing: set -a; source ~/.claude/test-accounts.env; set +a");
  }
  await clerkSetup();
}
