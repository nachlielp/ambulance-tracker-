# Browser e2e suite

The app's one test seam (spec #3): Playwright drives local dev (Vite plus the
**Convex dev deployment** from `.env.local`) signed in as the shared test
account. Never point it at production. It does not reset demo data.

## Run

```sh
cp /Users/nach/ambulance-tracker-/.env.local .env.local   # once per worktree; Clerk dev + Convex dev
set -a; source ~/.claude/test-accounts.env; set +a        # CLAUDE_TEST_ACCOUNT_EMAIL, in this shell only
~/.local/bin/heavy -w 1 --name e2e -- npm run e2e         # one Chrome slot
```

- `E2E_PORT` picks the Vite port (default 5174). Playwright starts Vite there
  and stops it at the end, or reuses a server already on that port.
- `CHROMIUM_PATH` points at a specific browser binary. By default
  `@playwright/test` (pinned 1.65.1) uses the cached Chromium build 1255.
- One spec: `npm run e2e -- e2e/admin-catalog.spec.ts`; one test: add `-g "<title>"`.

## How it signs in

`global.setup.ts` runs `clerkSetup()` (testing token, Clerk **dev** instance
only). The `auth` project signs in with `clerk.signIn({ page, emailAddress })`,
which uses a backend sign-in token. Password sign-in is rejected because Clerk
flags the shared password as breached. It saves the session to
`e2e/.auth/user.json` (gitignored), which the specs load, and which the
layout audit can use too:

```sh
PLAYWRIGHT_MODULE=$PWD/node_modules/playwright/index.mjs \
  ~/.local/bin/heavy -w 1 --name ui-audit -- node ~/.claude/skills/convex-clerk-pwa/scripts/ui-audit.mjs \
  --url http://localhost:5174 --path /admin --storage-state e2e/.auth/user.json --wait-for '[data-ui=row]'
```

(The audit needs a dev server already running on that port.)

## Writing tests

- Import `test`, `expect` from `./fixtures`. `page` already carries the Clerk
  testing token.
- Create fixtures with the `backend` fixture (Convex API calls as the test
  account); it deletes them when the test ends, pass or fail. Add a
  `create*` method there for each new fixture type.
- Name them with `uniqueName("<ticket>")` (`e2e-<ticket>-<random>`): other
  worktrees share the dev database.
- Assert through the UI: roles, labels, visible text, what a reload shows.
  Not class names or component state.
- Viewports: `DESKTOP` (1280) and `PHONE` (375, with `isMobile`/`hasTouch`).
