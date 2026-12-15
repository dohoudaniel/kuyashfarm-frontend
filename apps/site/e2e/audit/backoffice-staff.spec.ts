import { test as base, expect, type Page } from "@playwright/test";

import { api } from "./api";
import { signInWithCode } from "./personas";
import { AUDIT_SITE_URL, AUDIT_STAFF_URL as STAFF } from "./stack";

/**
 * Area G, the back office as staff (spec 25 §5, spec 24 §4; walked 11 December 2026).
 *
 * Needs the site and the staff app (guide section 8) and `seed_audit`. The
 * staff persona signs in once, through two-factor, and every test reuses that
 * page (see backoffice-admin.spec.ts for why a saved session will not do).
 *
 * Reads only, except one claim on an application a test sign-up made
 * (skipped when there is none). The staff persona is left as it was.
 *
 * Open findings are `test.fail`: P8-G-1 in FINDINGS.md. P8-G-2 is fixed (BE and FE,
 * "Take … off the run" and "Cancel run") and its test is an ordinary one.
 */

const test = base.extend<object, { staffPage: Page }>({
  staffPage: [
    async ({ browser }, use) => {
      const context = await browser.newContext({ baseURL: AUDIT_SITE_URL });
      const page = await context.newPage();
      await signInWithCode(page, "staff", `${STAFF}/`);
      await expect(page).toHaveURL(`${STAFF}/`, { timeout: 20_000 });
      await use(page);
      await context.close();
    },
    { scope: "worker", timeout: 90_000 },
  ],
});

test.describe.configure({ timeout: 120_000 });

test.afterEach(async ({ staffPage }) => {
  await staffPage.setViewportSize({ width: 1280, height: 720 });
});

/** The screens the staff app offers (spec 24 §4; the Admin group and customer lists are out). */
const STAFF_SCREENS = ["/", "/orders", "/delivery", "/products", "/categories", "/inventory", "/applications",
  "/academy", "/showcase", "/photos", "/blog"];
const ADMIN_ONLY = ["/analytics", "/users", "/subscribers", "/staff", "/distribution", "/settings", "/system"];

test("the menu holds the staff screens and nothing an administrator alone may use", async ({ staffPage: page }) => {
  await page.goto(`${STAFF}/`);
  const menu = page.getByRole("navigation").first();
  await expect(menu.getByRole("link", { name: /^Overview/ })).toBeVisible();
  const links = await menu.getByRole("link").evaluateAll((all) => all.map((a) => a.getAttribute("href")));
  for (const screen of STAFF_SCREENS) expect(links, screen).toContain(screen);
  for (const screen of ADMIN_ONLY) expect(links, screen).not.toContain(screen);
});

for (const screen of ADMIN_ONLY) {
  test(`${screen} by its address says it is not for staff`, async ({ staffPage: page }) => {
    await page.goto(`${STAFF}${screen}`);
    await expect(page.getByRole("heading", { name: /isn.t part of your role/ })).toBeVisible();
    await expect(page.getByText("An administrator can do this.", { exact: false })).toBeVisible();
  });
}

test("the overview carries no money figures", async ({ staffPage: page }) => {
  await page.goto(`${STAFF}/`);
  await expect(page.getByText(/orders to pack/i).first()).toBeVisible();
  await expect(page.getByText(/taken so far/i)).toHaveCount(0);
  const dashboard = await api<Record<string, unknown>>(page, "/staff/analytics/");
  for (const field of Object.keys(dashboard)) expect(field).not.toMatch(/revenue|takings|gross|net_/);
});

test("a paid order offers no refund", async ({ staffPage: page }) => {
  const paid = await api<{ results: { order_number: string }[] }>(page, "/staff/orders/?payment_status=PAID");
  test.skip(paid.results.length === 0, "No paid order on this stack.");
  await page.goto(`${STAFF}/orders/${paid.results[0]!.order_number}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Refund/ })).toHaveCount(0);
});

test("products: the price is shown, not editable, and bulk prices cannot be added", async ({ staffPage: page }) => {
  await page.goto(`${STAFF}/products`);
  await page.getByRole("button", { name: /^Bananas/ }).click();
  await expect(page.getByText("Only an administrator can change prices.")).toBeVisible();
  await expect(page.getByRole("textbox", { name: /^Price( \*)?$/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add tier" })).toHaveCount(0);
});

test("applications: staff claim one, and only an administrator decides", async ({ staffPage: page }) => {
  await page.goto(`${STAFF}/applications`);
  await expect(page.getByRole("button", { name: /^Details for/ }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /^(Approve|Reject)\b/ })).toHaveCount(0);
  await expect(page.getByText("An administrator approves or rejects").first()).toBeVisible();

  // Claim one a test sign-up made, never a shared persona's.
  const row = page.getByRole("row").filter({ hasText: /audit-new-/ }).filter({ has: page.getByRole("button", { name: /^Claim / }) }).first();
  test.skip((await row.count()) === 0, "No unclaimed test application.");
  await row.getByRole("button", { name: /^Claim / }).click();
  await expect(page.getByText("Application claimed.")).toBeVisible();
});

test("delivery: staff plan runs but cannot add a driver", async ({ staffPage: page }) => {
  await page.goto(`${STAFF}/delivery`);
  await expect(page.getByRole("button", { name: "Plan run" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add driver" })).toHaveCount(0);
});

test("inventory: staff can restock and adjust", async ({ staffPage: page }) => {
  await page.goto(`${STAFF}/inventory`);
  const row = page.getByRole("row", { name: /Bananas/ });
  await expect(row.getByRole("button", { name: "Adjust" })).toBeVisible();
  await expect(row.getByRole("button", { name: "History" })).toBeVisible();
});

test("every staff screen fits a 375 px phone", async ({ staffPage: page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const screen of STAFF_SCREENS) {
    await page.goto(`${STAFF}${screen}`);
    await page.getByRole("heading", { level: 1 }).first().waitFor();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, screen).toBeLessThanOrEqual(0);
  }
});

test.fail("P8-G-1: staff can read the delivery fees and tiers their role may view", async ({ staffPage: page }) => {
  // Spec 24 gives staff settings.view and distribution.view, and the API answers them.
  await api(page, "/staff/settings/");
  await api(page, "/staff/tiers/");
  await page.goto(`${STAFF}/settings`);
  await expect(page.getByRole("heading", { level: 1, name: /settings/i })).toBeVisible({ timeout: 5_000 });
});

test("P8-G-2: an order can be taken off a planned run", async ({ staffPage: page }) => {
  await page.goto(`${STAFF}/delivery`);
  await expect(page.getByRole("button", { name: /^Move KF-.* later$/ }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /^(Remove|Take) KF-/ }).first()).toBeVisible({ timeout: 5_000 });
});
