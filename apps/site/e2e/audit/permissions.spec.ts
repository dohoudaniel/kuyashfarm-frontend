import { randomUUID } from "node:crypto";

import { expect, test, type Browser, type Page } from "@playwright/test";

import { call } from "./api";
import { auditPassword, persona, signIn, signInWithCode } from "./personas";
import { customerCashOrder } from "./shop";
import {
  AUDIT_ADMIN_URL,
  AUDIT_API_URL,
  AUDIT_DRIVER_URL,
  AUDIT_SITE_URL,
  AUDIT_STAFF_URL,
} from "./stack";

/**
 * Area I, permissions (spec 25 §5): forbidden API calls made straight from a
 * signed-in browser are refused, beside the backend's own matrix test (spec 24
 * RB-2), and the back-office apps send noindex and the security headers.
 *
 * Calls that would change something name an order, application or user that
 * does not exist, or send a value unchanged: the permission is checked before
 * the record is looked up, so a refusal is 403, and a call wrongly let through
 * answers 404 or 400 without changing anything.
 */

const nobody = randomUUID();

async function signedIn(browser: Browser, name: string, twoFactor: boolean, next?: string): Promise<Page> {
  const context = await browser.newContext({ baseURL: AUDIT_SITE_URL, storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  if (twoFactor) {
    await signInWithCode(page, name, next);
    await expect(page).toHaveURL(new RegExp(`^${next}`), { timeout: 20_000 });
  } else {
    await signIn(page, persona(name), auditPassword(), next);
  }
  return page;
}

type Check = [method: "GET" | "POST" | "PATCH", path: string, data?: object];

/** What staff may not do (spec 24 §4), each with a body that would change nothing. */
const STAFF_REFUSED: Check[] = [
  ["POST", "/staff/orders/KF-00000000-00000/refund/", { amount: "1.00", reason: "audit" }],
  ["GET", "/staff/payments/reconciliation/"],
  ["PATCH", "/staff/catalogue/products/bananas/", { base_price: "1.00" }],
  ["POST", "/staff/catalogue/products/bananas/tiers/", { min_quantity: 1000, price: "1.00" }],
  ["POST", `/staff/applications/${nobody}/approve/`],
  ["POST", `/staff/applications/${nobody}/reject/`, { reason: "audit" }],
  ["PATCH", "/staff/tiers/" + nobody + "/", { name: "audit" }],
  ["GET", "/staff/users/"],
  ["GET", "/staff/newsletter/"],
  ["POST", `/staff/users/${nobody}/deactivate/`, { reason: "audit" }],
  ["GET", "/staff/invitations/"],
  ["GET", "/staff/analytics/overview/"],
  ["GET", "/staff/analytics/sales/"],
  ["PATCH", "/staff/settings/", {}],
  ["GET", "/staff/health/"],
  ["POST", "/staff/drivers/", { name: "audit" }],
];

/** What staff may do: the same session is allowed these, so the refusals above are about the ability. */
const STAFF_ALLOWED: Check[] = [
  ["GET", "/staff/orders/"],
  ["GET", "/staff/analytics/"],
  ["GET", "/staff/inventory/"],
  ["GET", "/staff/applications/"],
  ["GET", "/staff/drivers/"],
  ["GET", "/staff/delivery-runs/"],
];

/** Back-office reads no customer or driver may make. */
const BACK_OFFICE: Check[] = [
  ["GET", "/staff/orders/"],
  ["GET", "/staff/users/"],
  ["GET", "/staff/analytics/"],
  ["GET", "/staff/inventory/"],
  ["GET", "/staff/drivers/"],
  ["POST", "/staff/delivery-runs/", {}],
];

async function statuses(page: Page, checks: Check[]): Promise<Record<string, number>> {
  const result: Record<string, number> = {};
  for (const [method, path, data] of checks) result[`${method} ${path}`] = (await call(page, method, path, data)).status();
  return result;
}

const all = (checks: Check[], status: number) => Object.fromEntries(checks.map(([m, p]) => [`${m} ${p}`, status]));

test.describe.configure({ timeout: 150_000 });

test("a guest is refused every back-office and driver call", async ({ request }) => {
  for (const [method, path, data] of [...BACK_OFFICE, ["GET", "/delivery/my-runs/"], ["GET", "/auth/me/"]] as Check[]) {
    const response = await request.fetch(`${AUDIT_API_URL}${path}`, { method, data });
    expect(response.status(), `${method} ${path}`).toBe(401);
  }
});

test("a customer is refused the back office and the driver's runs, and another customer's order", async ({ browser }) => {
  const guest = await browser.newContext({ baseURL: AUDIT_SITE_URL, storageState: { cookies: [], origins: [] } });
  const theirs = await customerCashOrder(await guest.newPage(), `audit-guest-${Date.now()}-perm@kuyashfarms.test`);
  await guest.close();

  const page = await signedIn(browser, "customer", false);
  expect(await statuses(page, BACK_OFFICE)).toEqual(all(BACK_OFFICE, 403));
  expect((await call(page, "GET", "/delivery/my-runs/")).status()).toBe(403);
  expect((await call(page, "POST", `/delivery/stops/${nobody}/delivered/`, {})).status()).toBe(403);
  // Refused outright (`_assert_may_view`), with nothing of the order in the answer.
  const read = await call(page, "GET", `/orders/${theirs}/`);
  expect(read.status()).toBe(403);
  expect(await read.text()).not.toContain("audit-guest-");
  expect((await call(page, "POST", `/orders/${theirs}/cancel/`, {})).status()).toBe(403);
  await page.context().close();
});

test("a driver reads their own runs and nothing of the back office", async ({ browser }) => {
  const page = await signedIn(browser, "driver", false);
  expect((await call(page, "GET", "/delivery/my-runs/")).status()).toBe(200);
  expect(await statuses(page, BACK_OFFICE)).toEqual(all(BACK_OFFICE, 403));
  await page.context().close();
});

test("staff are refused what spec 24 keeps for an administrator", async ({ browser }) => {
  const page = await signedIn(browser, "staff", true, `${AUDIT_STAFF_URL}/`);
  expect(await statuses(page, STAFF_ALLOWED)).toEqual(all(STAFF_ALLOWED, 200));
  expect(await statuses(page, STAFF_REFUSED)).toEqual(all(STAFF_REFUSED, 403));
  await page.context().close();
});

test("an administrator is let through the same calls", async ({ browser }) => {
  const page = await signedIn(browser, "admin", true, `${AUDIT_ADMIN_URL}/`);
  const reads = STAFF_REFUSED.filter(([method]) => method === "GET");
  expect(await statuses(page, reads)).toEqual(all(reads, 200));
  // Through the permission to the lookup: the records named do not exist.
  expect((await call(page, "POST", `/staff/applications/${nobody}/approve/`)).status()).toBe(404);
  await page.context().close();
});

test("the back-office apps send noindex and the security headers", async ({ request }) => {
  for (const app of [AUDIT_ADMIN_URL, AUDIT_STAFF_URL, AUDIT_DRIVER_URL]) {
    const response = await request.get(`${app}/`, { maxRedirects: 0 });
    const headers = response.headers();
    expect(headers["x-robots-tag"], app).toMatch(/noindex/);
    expect(headers["content-security-policy"], app).toContain("frame-ancestors 'none'");
    expect(headers["x-frame-options"], app).toBe("DENY");
    expect(headers["x-content-type-options"], app).toBe("nosniff");
    expect(headers["strict-transport-security"], app).toMatch(/max-age=\d+/);
    expect(await (await request.get(`${app}/robots.txt`)).text(), app).toMatch(/Disallow: \/\s*$/m);
  }
});
