import { defineConfig, devices } from "@playwright/test";

/**
 * The staging smoke test: the browser suite pointed at a deployed site.
 *
 * `playwright.config.ts` builds and serves its own copy of the site on
 * 127.0.0.1 and reads verification emails from a local folder, so it cannot
 * test a deployment. This config starts nothing: it drives the site already
 * running at STAGING_URL, talking to STAGING_API_URL, through the specs in
 * `e2e/staging/`. Those need no seeded staff accounts and no mail folder; the
 * signed-in steps use one customer account created and verified by hand.
 *
 *   STAGING_CUSTOMER_EMAIL=… STAGING_CUSTOMER_PASSWORD=… npm run test:e2e:staging
 *
 * Every run places a real (unpaid, card) order on staging; beat releases its
 * stock after the hold time. It refuses to run against production.
 */

export const STAGING_URL = (process.env.STAGING_URL ?? "https://staging.kuyashfarm.com").replace(/\/$/, "");
export const STAGING_API_URL = (process.env.STAGING_API_URL ?? "https://api.staging.kuyashfarm.com/api/v1").replace(
  /\/$/,
  "",
);

const PRODUCTION_HOSTS = ["kuyashfarm.com", "www.kuyashfarm.com", "api.kuyashfarm.com"];
for (const url of [STAGING_URL, STAGING_API_URL]) {
  if (PRODUCTION_HOSTS.includes(new URL(url).hostname)) {
    throw new Error(`Refusing to run the staging smoke test against production (${url}): it places orders.`);
  }
}

export default defineConfig({
  testDir: "./e2e/staging",
  // One customer account and one basket: tests in parallel would share both.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: STAGING_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
