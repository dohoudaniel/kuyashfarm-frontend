import { defineConfig } from "@playwright/test";

import base from "./playwright.config";
import { AUDIT_SITE_URL } from "./e2e/audit/stack";

/**
 * The default suite's back-office tests against the real admin app, the one
 * staff use, instead of the site's own copy at `/admin`.
 *
 * It starts nothing. The site must be built with `ADMIN_APP_URL`, so that
 * `/admin/…` hands over to the app as it does in production, and the API
 * seeded with `seed_e2e` (`product-docs/guides/AUDIT_LOCAL_STACK.md`).
 *
 *   npx playwright test --config playwright.admin.config.ts --project=chromium
 */
export default defineConfig({
  ...base,
  webServer: undefined,
  use: { ...base.use, baseURL: AUDIT_SITE_URL },
  testMatch: ["back-office", "blog-editor", "walk-findings", "accessibility", "probe"].map((name) => `**/${name}.spec.ts`),
  grep: /back office|back-office|blog|paying for a class|reviewing an application|administrator/i,
  // These two expect the site's copy: its own sign-in address, and a driver's
  // screen. `audit/sign-in-routing.spec.ts` checks the app's hand-over.
  grepInvert: /a signed-out visitor is sent to sign in|the driver's screen has none|the rest of the site/,
});
