import { expect, test, type Page } from "@playwright/test";

import { hydrated } from "../hydrated";
import { auditPassword, auditTotpSecret, freshTotp, persona, signIn, submitPassword } from "./personas";
import { AUDIT_ADMIN_URL, AUDIT_DRIVER_URL, AUDIT_SITE_URL, AUDIT_STAFF_URL } from "./stack";

/**
 * Area E, sign-in routing (spec 25 §5; walked 11 December 2026).
 *
 * Needs the site and the three apps running, each built with ADMIN_APP_URL,
 * STAFF_APP_URL and DRIVER_APP_URL pointing at the others (guide section 8).
 * Every test starts in a fresh context, so each sign-in is its own. Nothing
 * here changes data: only the two-factor personas use up a code window.
 *
 * Open findings are `test.fail`: P8-E-1 and P8-E-2 in FINDINGS.md.
 */

test.describe.configure({ timeout: 120_000 });

const ORDERS_PENDING = `${AUDIT_ADMIN_URL}/orders?status=PENDING`;
const escape = (url: string) => url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Password, then the authenticator code, for the personas with two-factor on. */
async function signInWithCode(page: Page, name: string, next?: string) {
  await submitPassword(page, persona(name), auditPassword(), next);
  const code = await hydrated(page.locator("#code"));
  await code.fill(await freshTotp(page, auditTotpSecret()));
  await code.press("Enter");
}

test("old back-office addresses on the site redirect to the apps", async ({ page }) => {
  const moves: Array<[string, string]> = [
    ["/admin", `${AUDIT_ADMIN_URL}/`],
    ["/admin/orders?status=PENDING", ORDERS_PENDING],
    ["/admin/wholesale-applications", `${AUDIT_ADMIN_URL}/applications`],
    ["/driver", `${AUDIT_DRIVER_URL}/`],
    ["/driver/stops", `${AUDIT_DRIVER_URL}/stops`],
  ];
  for (const [from, to] of moves) {
    const response = await page.request.get(`${AUDIT_SITE_URL}${from}`, { maxRedirects: 0 });
    expect(response.status(), from).toBe(308);
    expect(response.headers().location, from).toBe(to);
  }
  const lookalike = await page.request.get(`${AUDIT_SITE_URL}/adminx`, { maxRedirects: 0 });
  expect(lookalike.status()).toBe(404);
});

test("signed out, an app sends you to the site's sign-in and back", async ({ page }) => {
  await page.goto(ORDERS_PENDING);
  await expect(page).toHaveURL(`${AUDIT_SITE_URL}/login?next=${encodeURIComponent(ORDERS_PENDING)}`);
});

test("admin: the hand-off card, then the exact screen asked for", async ({ page }) => {
  await signInWithCode(page, "admin", ORDERS_PENDING);
  await expect(page.getByRole("heading", { name: "Welcome back, Amaka" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Taking you to the back office." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Go now" })).toBeFocused();
  await expect(page.getByRole("list", { name: "Somewhere else instead" }).getByRole("link", { name: /the shop/i })).toBeVisible();
  await expect(page).toHaveURL(ORDERS_PENDING, { timeout: 15_000 });
  await expect(page.getByRole("heading", { level: 1, name: "Orders" })).toBeVisible();
});

test("the hand-off card fits a 375 px phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await signInWithCode(page, "admin", ORDERS_PENDING);
  await page.getByRole("heading", { name: /welcome back/i }).waitFor();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("staff asking for the admin app land in the staff app", async ({ page }) => {
  await signInWithCode(page, "staff", ORDERS_PENDING);
  await expect(page).toHaveURL(`${AUDIT_STAFF_URL}/`, { timeout: 15_000 });
});

test("staff at the admin app are refused, with a link to the same screen in theirs", async ({ page }) => {
  await signInWithCode(page, "staff");
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
  await page.goto(ORDERS_PENDING);
  await expect(page.getByRole("heading", { name: "This back office is for administrators" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open the staff back office" })).toHaveAttribute(
    "href",
    `${AUDIT_STAFF_URL}/orders?status=PENDING`,
  );
  await expect(page.getByRole("link", { name: "Back to the shop" })).toBeVisible();
});

test("staff at the driver app are told it is for drivers", async ({ page }) => {
  await signInWithCode(page, "staff");
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
  await page.goto(`${AUDIT_DRIVER_URL}/`);
  await expect(page.getByRole("heading", { name: "This app is for drivers" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to the shop" })).toBeVisible();
});

test("a driver given an outside address still goes to their round", async ({ page }) => {
  await submitPassword(page, persona("driver"), auditPassword(), "https://evil.example/steal");
  await expect(page.getByRole("status").filter({ hasText: "Taking you to today's run." })).toBeVisible();
  await expect(page).toHaveURL(`${AUDIT_DRIVER_URL}/`, { timeout: 15_000 });
});

test("a driver at the admin app is refused, with a link to their round", async ({ page }) => {
  await signIn(page, persona("driver"), auditPassword());
  await page.goto(`${AUDIT_ADMIN_URL}/`);
  await expect(page.getByRole("heading", { name: "This area is for staff" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open today's round" })).toHaveAttribute("href", `${AUDIT_DRIVER_URL}/`);
});

test("a customer asking for an app stays on the site, with no card", async ({ page }) => {
  await submitPassword(page, persona("customer"), auditPassword(), `${AUDIT_DRIVER_URL}/`);
  await expect(page).toHaveURL(`${AUDIT_SITE_URL}/`, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: /welcome back/i })).toHaveCount(0);
});

test("a customer goes back to the site page they asked for", async ({ page }) => {
  await signIn(page, persona("customer"), auditPassword(), "/orders");
  await expect(page).toHaveURL(`${AUDIT_SITE_URL}/orders`);
});

test("a customer at the admin app is refused, with only the shop", async ({ page }) => {
  await signIn(page, persona("customer"), auditPassword());
  await page.goto(`${AUDIT_ADMIN_URL}/`);
  await expect(page.getByRole("heading", { name: "This area is for staff" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to the shop" })).toBeVisible();
  await expect(page.getByRole("link", { name: /open /i })).toHaveCount(0);
});

test("an admin who drives, asking for /driver, gets the round and the back office as an option", async ({ page }) => {
  await signInWithCode(page, "admin-driver", "/driver");
  await expect(page.getByRole("status").filter({ hasText: "Taking you to today's run." })).toBeVisible();
  const others = page.getByRole("list", { name: "Somewhere else instead" });
  await expect(others.getByRole("link", { name: /back office/i })).toHaveAttribute("href", `${AUDIT_ADMIN_URL}/`);
  await expect(others.getByRole("link", { name: /the shop/i })).toBeVisible();
  await expect(page).toHaveURL(`${AUDIT_DRIVER_URL}/`, { timeout: 15_000 });
});

test("signing out of an app lands on the site's sign-in, pointed back at it", async ({ page }) => {
  await signIn(page, persona("driver"), auditPassword(), `${AUDIT_DRIVER_URL}/`);
  await expect(page).toHaveURL(`${AUDIT_DRIVER_URL}/`, { timeout: 15_000 });
  await page.getByRole("button", { name: /^sign out$/i }).click();
  await expect(page).toHaveURL(new RegExp(`^${escape(AUDIT_SITE_URL)}/login\\?next=`), { timeout: 15_000 });
  expect(new URL(page.url()).searchParams.get("next")).toContain(AUDIT_DRIVER_URL);
});

test.fail("P8-E-1: the driver's site menu links to the driver app", async ({ page }) => {
  await signIn(page, persona("driver"), auditPassword());
  // With no `next`, a driver is handed to the round; come back to the shop.
  await expect(page).toHaveURL(`${AUDIT_DRIVER_URL}/`, { timeout: 15_000 });
  await page.goto(`${AUDIT_SITE_URL}/`);
  await page.locator('button[aria-haspopup="menu"]:visible').click();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("link", { name: "My orders" })).toBeVisible();
  await expect(menu.locator(`a[href^="${AUDIT_DRIVER_URL}"]`)).toHaveCount(1, { timeout: 5_000 });
});

test.fail("P8-E-2: the driver app's refusal offers staff their own back office", async ({ page }) => {
  await signInWithCode(page, "staff");
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
  await page.goto(`${AUDIT_DRIVER_URL}/`);
  await expect(page.getByRole("heading", { name: "This app is for drivers" })).toBeVisible();
  await expect(page.getByRole("link", { name: /back office/i })).toHaveAttribute("href", new RegExp(`^${escape(AUDIT_STAFF_URL)}`), {
    timeout: 5_000,
  });
});
