import { defineConfig, devices } from "@playwright/test";

import { AUDIT_API_URL, AUDIT_MAIL_DIR, AUDIT_SITE_URL } from "./e2e/audit/stack";

/**
 * The Phase 8 audit journeys (spec 25), kept as tests.
 *
 * Like the staging config, this starts nothing: it drives the local audit
 * stack described in `product-docs/guides/AUDIT_LOCAL_STACK.md` (API on 8020,
 * site on 3005), seeded with the backend's `seed_audit`. The default suite
 * ignores `e2e/audit/`.
 *
 * A test marked `test.fail` describes the behaviour an open finding
 * (`P8-<area>-<n>`) gets wrong. It passes while the finding is open; when the
 * finding is fixed it fails, and the mark comes off.
 *
 *   AUDIT_PASSWORD=… AUDIT_TOTP_SECRET=… AUDIT_RECOVERY_CODE=… npm run test:e2e:audit
 *
 * The three values are in the backend's `core/management/commands/seed_audit.py`
 * and are never written into this repository. Run `seed_audit` before each run:
 * the journeys use up a recovery code and change the two-factor persona.
 *
 * It refuses any host but this machine: the journeys create and delete
 * accounts and send messages.
 */

const LOCAL_HOSTS = ["127.0.0.1", "localhost", "[::1]"];
for (const url of [AUDIT_SITE_URL, AUDIT_API_URL]) {
  if (!LOCAL_HOSTS.includes(new URL(url).hostname)) {
    throw new Error(`Refusing to run the audit journeys against ${url}: local stack only.`);
  }
}

// `verify-email.ts` reads these two; point them at the audit stack.
process.env.E2E_API_URL ??= AUDIT_API_URL;
process.env.E2E_MAIL_DIR ??= AUDIT_MAIL_DIR;

export default defineConfig({
  testDir: "./e2e/audit",
  // The personas are shared accounts: two tests signing in as the same one at
  // once would fight over its session and its one-time codes.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: AUDIT_SITE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
