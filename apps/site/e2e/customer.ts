import { expect, type APIRequestContext, type Page } from "@playwright/test";

import { hydrated } from "./hydrated";
import { verifyByEmail } from "./verify-email";

/**
 * A fresh, verified customer signed in through the form, and one order
 * placed with cash on delivery. Shared by the accessibility spec and the
 * probe (Phase 7 step 7, VR-1). Test-only accounts on a local API.
 */

const API = process.env.E2E_API_URL ?? "http://127.0.0.1:8000/api/v1";
const PASSWORD = "AnExampleP4ssword!";

/**
 * A phone number nobody else in the run uses: a third unpaid cash order to
 * one number is refused (A4 BIZ-5).
 */
export const freshPhone = () => `0803${Math.floor(Math.random() * 1e7).toString().padStart(7, "0")}`;

export async function signedInCustomer(
  page: Page,
  request: APIRequestContext,
  label: string,
  email = `e2e-axe-${label}-${Date.now()}@example.com`,
) {
  const response = await request.post(`${API}/auth/register/`, {
    data: { email, password: PASSWORD, password_confirm: PASSWORD, full_name: "Chidi Nwosu", accept_terms: true },
  });
  expect(response.status()).toBe(202);
  await verifyByEmail(request, email);

  await page.goto("/login");
  const form = page.locator("form:visible").filter({ has: page.locator("#password") });
  await (await hydrated(form.locator("#email"))).fill(email);
  await form.locator("#password").fill(PASSWORD);
  await form.getByRole("button", { name: /sign in/i }).click();
  // A customer lands on their Home in the customer area after signing in
  // (CUSTOMER_HOME, owner, 16 December 2026); it was the shop's home page.
  await expect(page).toHaveURL(/\/account$/, { timeout: 20_000 });
}

/** Places one order from the vegetables shelf; returns its number. */
export async function placeOrder(page: Page): Promise<string> {
  await page.goto("/shop/vegetables");
  await (await hydrated(page.getByRole("button", { name: /^Add .+ to cart$/ }).first())).click();
  await expect(page.getByRole("button", { name: /^Cart, [1-9]/ })).toBeVisible();

  await page.goto("/checkout");
  await page.getByLabel("Recipient name *").fill("Chidi Nwosu");
  await page.getByLabel("Street address *").fill("22 Awolowo Road");
  await page.getByLabel("City *").fill("Lagos");
  await page.getByLabel("State *").selectOption("Lagos");
  await page.getByLabel("Phone *").fill(freshPhone());
  await page.locator("label").filter({ hasText: "Cash on delivery" }).click();
  await page.getByLabel(/I accept the/).check();
  const place = page.getByRole("button", { name: "Place order" });
  await expect(place).toBeEnabled({ timeout: 15_000 });
  await place.click();
  await page.waitForURL(/\/orders\/[^/]+/, { timeout: 25_000 });
  return decodeURIComponent(new URL(page.url()).pathname.split("/")[2]!);
}
