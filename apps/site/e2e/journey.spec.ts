import { expect, test, type Page } from "@playwright/test";

import { freshPhone } from "./customer";
import { hydrated } from "./hydrated";
import { emailedSubjects, verificationLink } from "./verify-email";

/**
 * A new customer's whole journey, through the screens only (Phase 4 exit
 * criterion): register → verify → browse → basket → checkout → pay → order,
 * and then change their mind and cancel it (launch checklist B).
 *
 * The other specs create accounts through the API to stay about one thing.
 * This one is the opposite: every step is the page a customer sees, including
 * the registration form and the link in the verification email opened in the
 * browser.
 *
 * Card payment needs a Paystack test key on the API under test. Without one
 * the API cannot start a payment, so the card steps are skipped unless
 * E2E_PAYSTACK=1 (set it only when the API runs with an `sk_test_` key) and
 * the journey is completed with cash on delivery instead.
 */

const PASSWORD = "AnExampleP4ssword!";
const PAYSTACK = process.env.E2E_PAYSTACK === "1";

test.describe.configure({ timeout: 120_000 });

async function registerAndVerify(page: Page, email: string) {
  await page.goto("/register");
  const form = page.locator("form:visible").filter({ has: page.locator("#confirmPassword") });
  await (await hydrated(form.getByLabel("Full name"))).fill("Amaka Eze");
  await form.getByLabel("Email address").fill(email);
  await form.getByLabel("Phone number").fill("08031234567");
  await form.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await form.getByLabel("Confirm password").fill(PASSWORD);
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: /create account/i }).click();

  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible({ timeout: 15_000 });

  // The link from the email, opened the way the customer opens it.
  await page.goto(await verificationLink(email));
  await expect(page.getByRole("heading", { name: /email verified|you're all set/i })).toBeVisible({
    timeout: 15_000,
  });

  // A fresh link signs the customer in; if it did not, they sign in.
  if (await page.getByRole("heading", { name: /email verified/i }).isVisible()) {
    await page.goto("/login");
    const login = page.locator("form:visible").filter({ has: page.locator("#password") });
    await login.locator("#email").fill(email);
    await login.locator("#password").fill(PASSWORD);
    await login.getByRole("button", { name: /sign in/i }).click();
    // A customer lands on their Home in the customer area after signing in
    // (CUSTOMER_HOME, owner, 16 December 2026); it was the shop's home page.
    await expect(page).toHaveURL(/\/account$/, { timeout: 20_000 });
  }
}

/** Home → the shop → a category → a product page → into the basket. */
async function browseAndAdd(page: Page): Promise<string> {
  // Each page is let finish loading, as a customer would. Leaving a page in
  // the middle of its session refresh burns the refresh token on the API
  // and signs the customer out (TRACKER.md, open issue OI-4).
  await page.goto("/", { waitUntil: "networkidle" });
  await page.goto("/shop", { waitUntil: "networkidle" });
  await page.goto("/shop/vegetables");

  const addButtons = page.getByRole("button", { name: /^Add .+ to cart$/ });
  await expect(addButtons.first()).toBeVisible();
  const card = page.locator("article").filter({ has: addButtons.first() }).first();
  const name = (await card.getByRole("heading").first().innerText()).trim();

  await card.getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByRole("button", { name: /^Cart, [1-9]/ })).toBeVisible({ timeout: 15_000 });
  return name;
}

async function fillAddress(page: Page) {
  await page.goto("/checkout");
  await expect(page.getByRole("heading", { name: "Your order" })).toBeVisible({ timeout: 15_000 });
  await page.getByLabel("Recipient name *").fill("Amaka Eze");
  await page.getByLabel("Street address *").fill("4 Karu Road");
  await page.getByLabel("City *").fill("Karu");
  await page.getByLabel("State *").selectOption("Nasarawa");
  await page.getByLabel("Phone *").fill(freshPhone());
  await page.getByLabel(/I accept the/).check();
}

test.describe("a new customer's journey", () => {
  test("register, verify, browse, check out and see the order", async ({ page }) => {
    const email = `e2e-journey-${Date.now()}@example.com`;
    await registerAndVerify(page, email);
    const product = await browseAndAdd(page);
    await fillAddress(page);

    await page.locator("label").filter({ hasText: "Cash on delivery" }).click();
    const placeOrder = page.getByRole("button", { name: "Place order" });
    await expect(placeOrder).toBeEnabled({ timeout: 15_000 });
    await placeOrder.click();

    await page.waitForURL(/\/orders\/[^/]+/, { timeout: 25_000 });
    await expect(page.getByRole("heading", { name: "What is in it" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(product).first()).toBeVisible();
    // Cash on delivery is confirmed at once and paid on handover, so the
    // order is not offered for online payment.
    // The stage sits beside the order number; the timeline names it either way.
    const stage = page.getByRole("heading", { level: 1 }).locator("..");
    await expect(stage).toContainText("Confirmed");
    await expect(page.getByText("Pay on delivery", { exact: true })).toBeVisible();
    await expect(page.getByText(/cash on delivery/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /^Pay ₦.+ now$/ })).toHaveCount(0);

    const orderPath = new URL(page.url()).pathname;
    const orderNumber = decodeURIComponent(orderPath.split("/").pop()!);

    // And it is on the account.
    await page.goto("/orders");
    await expect(page.getByText(orderNumber).first()).toBeVisible({ timeout: 15_000 });

    // They change their mind. A confirmed order not yet shipped can still be
    // cancelled from its page, which asks first in its own dialog (D-18).
    await page.goto(orderPath);
    await page.getByRole("button", { name: "Cancel order" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Yes, cancel order" }).click();

    await expect(stage).toContainText("Cancelled", { timeout: 15_000 });
    await expect(page.getByText("Not charged", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Cancel order" })).toHaveCount(0);
    await expect
      .poll(() => emailedSubjects(email).some((s) => s.includes(orderNumber) && /cancelled/i.test(s)), {
        message: "the cancellation email",
        timeout: 10_000,
      })
      .toBe(true);
  });

  test("pays by card in Paystack test mode", async ({ page }) => {
    test.skip(!PAYSTACK, "needs the API on a Paystack sk_test_ key and E2E_PAYSTACK=1");
    const email = `e2e-card-${Date.now()}@example.com`;
    await registerAndVerify(page, email);
    await browseAndAdd(page);
    await fillAddress(page);

    await page.locator("label").filter({ hasText: "Pay online now" }).click();
    const pay = page.getByRole("button", { name: /with Paystack$/ });
    await expect(pay).toBeEnabled({ timeout: 15_000 });
    await pay.click();

    // Paystack's hosted page. Completing it with a test card, and checking the
    // order turns PAID on return, is written once the key is available
    // (TRACKER.md, TODO).
    await page.waitForURL(/checkout\.paystack\.com/, { timeout: 30_000 });
  });
});

test.describe("a guest paying by card", () => {
  test("reaches Paystack", async ({ page }) => {
    test.skip(!PAYSTACK, "needs the API on a Paystack sk_test_ key and E2E_PAYSTACK=1");
    await browseAndAdd(page);
    await fillAddress(page);
    await page.getByLabel("Email *").fill(`e2e-guest-card-${Date.now()}@example.com`);

    await page.locator("label").filter({ hasText: "Pay online now" }).click();
    const pay = page.getByRole("button", { name: /with Paystack$/ });
    await expect(pay).toBeEnabled({ timeout: 15_000 });
    await pay.click();

    // Before b5c68a0 a guest got "sign in to view this order" here: the
    // payment start did not prove ownership with the order's email.
    await page.waitForURL(/checkout\.paystack\.com/, { timeout: 30_000 });
  });
});
