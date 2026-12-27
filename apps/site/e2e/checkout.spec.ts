import { expect, test, type Page, type Route } from "@playwright/test";

import { freshPhone, signedInCustomer } from "./customer";
import { hydrated } from "./hydrated";
import { paystackLeadsBack } from "./paystack";

/**
 * Guest checkout, end to end, against a real API.
 *
 * This is the flow the whole system exists to serve, and until now nothing
 * verified it. The Vitest suite proves the HTTP client unwraps an envelope; it
 * cannot prove that somebody can put a tomato in a basket and end up with an
 * order.
 *
 * Deliberately unmocked. Every expensive bug in this project has been the two
 * sides disagreeing about a contract, and a mock agrees with whatever you tell
 * it to. Writing this found two: `X-Cart-Session` and `Idempotency-Key` were
 * missing from the API's CORS allowlist, so on any cross-origin deployment —
 * which is every real one — no guest could add to a basket, and the header that
 * prevents a double-tapped Pay button placing two orders was silently stripped.
 * Neither was visible locally, because same-origin requests skip CORS and curl
 * ignores it entirely.
 */

const GUEST = {
  email: "e2e-guest@example.com",
  recipientName: "Adaeze Okonkwo",
  street: "14 Ikorodu Road",
  city: "Lagos",
  state: "Lagos",
  phone: "08031234567",
};

test.describe("guest checkout", () => {
  // Cash on delivery is for signed-in customers since 27 December 2026 (A4
  // BIZ-5), so a guest pays online.
  test("browse, add to basket, and place an order to pay online", async ({ page }) => {
    await paystackLeadsBack(page);
    // ── Browse ────────────────────────────────────────────────────────────
    await page.goto("/shop/vegetables");

    const addButtons = page.getByRole("button", { name: /^Add .+ to cart$/ });
    await expect(addButtons.first()).toBeVisible();

    // The listing must actually render products. An empty grid here was the
    // original SSR bug: the page shipped zero products and nobody noticed.
    expect(await addButtons.count()).toBeGreaterThan(0);

    // Remember what we are buying, so the confirmation can be checked against
    // it rather than against the mere fact that a page loaded.
    const firstCard = page.locator("article").filter({ has: addButtons.first() }).first();
    const productName = (await firstCard.getByRole("heading").first().innerText()).trim();
    expect(productName.length).toBeGreaterThan(0);

    // ── Add to basket ─────────────────────────────────────────────────────
    await (await hydrated(addButtons.first())).click();
    // The badge reads from the server cart, so this proves the whole round
    // trip — including the X-Cart-Session header that identifies a guest.
    await expect(page.getByRole("button", { name: /^Cart, [1-9]/ })).toBeVisible();

    // ── Checkout ──────────────────────────────────────────────────────────
    await page.goto("/checkout");

    await page.getByLabel("Recipient name *").fill(GUEST.recipientName);
    await page.getByLabel("Email *").fill(GUEST.email);
    await page.getByLabel("Street address *").fill(GUEST.street);
    await page.getByLabel("City *").fill(GUEST.city);
    await page.getByLabel("State *").selectOption(GUEST.state);
    await page.getByLabel("Phone *").fill(GUEST.phone);

    // The summary is server-computed. The client never adds up a cart, so the
    // submit button stays disabled until POST /checkout/quote/ has answered.
    await expect(page.getByRole("heading", { name: "Your order" })).toBeVisible();

    // Cash is refused before they press anything, with the way to get it.
    await expect(page.getByRole("radio", { name: /Cash on delivery/ })).toBeDisabled();
    await expect(page.getByText(/^Sign in to pay cash on delivery/)).toBeVisible();

    await page.getByLabel(/I accept the/).check();
    const placeOrder = page.getByRole("button", { name: /^Pay ₦.+ with Paystack$/ });
    await expect(placeOrder).toBeEnabled({ timeout: 15_000 });
    await placeOrder.click();

    // ── Confirmation ──────────────────────────────────────────────────────
    // A guest has no session, so landing on their own order proves the
    // sessionStorage ownership hand-off works. Without it this is a 403 —
    // which is exactly what happened before it was built.
    await page.waitForURL(/\/orders\/[^/]+/, { timeout: 25_000 });

    await expect(page.getByRole("heading", { name: "What is in it" })).toBeVisible({ timeout: 15_000 });
    // The thing on the order is the thing that went into the basket.
    await expect(page.getByText(productName).first()).toBeVisible();
    // And it was booked as they chose, waiting for its payment.
    const payment = page.getByRole("region", { name: "Payment" });
    await expect(payment).toContainText("Online with Paystack");
    await expect(payment.getByRole("button", { name: /^Pay ₦.+ now$/ })).toBeVisible();
  });

  test("an empty basket cannot be checked out", async ({ page }) => {
    // Reaching checkout with nothing in the basket must not offer to charge
    // anybody. The server would refuse, but the customer should never get that
    // far.
    await page.goto("/checkout");

    await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Place order" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /with Paystack$/ })).toHaveCount(0);
  });
});

/**
 * The total and the details on the screen are what is ordered (A4 FE-9 to
 * FE-12). The answers are the real API's; a test only delays, drops or
 * alters one of them on the way.
 */
test.describe("the total and the address at checkout", () => {
  const QUOTE = "**/checkout/quote/";
  const pay = (page: Page) => page.getByRole("button", { name: /Place order|with Paystack/ });
  const summary = (page: Page) => page.locator("aside").filter({ has: page.getByRole("heading", { name: "Your order" }) });
  const stateAsked = (route: Route) => (route.request().postDataJSON() as { state: string }).state;

  async function checkout(page: Page) {
    await page.goto("/shop/vegetables");
    await (await hydrated(page.getByRole("button", { name: /^Add .+ to cart$/ }).first())).click();
    await expect(page.getByRole("button", { name: /^Cart, [1-9]/ })).toBeVisible();
    await page.goto("/checkout");
    await hydrated(page.getByLabel("Recipient name *"));
  }

  async function fillDetails(page: Page) {
    await page.getByLabel("Recipient name *").fill(GUEST.recipientName);
    await page.getByLabel("Street address *").fill(GUEST.street);
    await page.getByLabel("City *").fill(GUEST.city);
    await page.getByLabel("State *").selectOption(GUEST.state);
    await page.getByLabel("Phone *").fill(freshPhone());
    await page.getByLabel(/I accept the/).check();
    await expect(pay(page)).toBeEnabled({ timeout: 15_000 });
  }

  test("a slow answer for the first state never replaces the second's (FE-9)", async ({ page }) => {
    await checkout(page);
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(QUOTE, async (route) => {
      if (stateAsked(route) !== "Lagos") return route.continue();
      const response = await route.fetch();
      const body = await response.json();
      await held;
      // Unmistakable if it ever reaches the page.
      body.data.grand_total = "1.00";
      await route.fulfill({ response, json: body });
    });

    const lagosAsked = page.waitForRequest((r) => r.url().includes("/checkout/quote/") && (r.postData() ?? "").includes("Lagos"));
    await page.getByLabel("State *").selectOption("Lagos");
    await lagosAsked;
    await page.getByLabel("State *").selectOption("Nasarawa");
    await expect(pay(page)).toBeEnabled({ timeout: 15_000 });
    const right = await pay(page).innerText();

    const late = page.waitForResponse((r) => r.url().includes("/checkout/quote/"));
    release();
    await late;
    await page.waitForTimeout(300);
    await expect(pay(page)).toHaveText(right);
    await expect(pay(page)).toBeEnabled();
  });

  test("a total that fails to load says so and can be tried again (FE-11)", async ({ page }) => {
    await checkout(page);
    await page.route(QUOTE, (route) => route.abort());
    await page.getByLabel("State *").selectOption("Lagos");

    const alert = summary(page).getByRole("alert");
    await expect(alert).toContainText("We could not work out the total.");
    await expect(pay(page)).toBeDisabled();

    await page.unroute(QUOTE);
    await alert.getByRole("button", { name: "Try again" }).click();
    await expect(pay(page)).toBeEnabled({ timeout: 15_000 });
    await expect(alert).toHaveCount(0);
  });

  test("a total that changed is shown before the order is placed (FE-10)", async ({ page, request }) => {
    await signedInCustomer(page, request, "total");
    await checkout(page);
    // The page is shown ₦100 too little, as if the price rose a moment later.
    await page.route(QUOTE, async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      body.data.grand_total = (Number(body.data.grand_total) - 100).toFixed(2);
      await route.fulfill({ response, json: body });
    });
    await fillDetails(page);
    await page.locator("label").filter({ hasText: "Cash on delivery" }).click();
    await page.unroute(QUOTE);
    await pay(page).click();

    await expect(summary(page).getByRole("alert")).toContainText(/The total is now ₦[\d,.]+, not ₦[\d,.]+/);
    await expect(page).toHaveURL(/\/checkout$/);

    await expect(pay(page)).toBeEnabled({ timeout: 15_000 });
    await pay(page).click();
    await page.waitForURL(/\/orders\/[^/]+/, { timeout: 25_000 });
  });

  test("an address corrected after the payment did not start is used (FE-12)", async ({ page, request }) => {
    await signedInCustomer(page, request, "address");
    await checkout(page);
    await fillDetails(page);
    // The order is stored; only the payment start is made to fail.
    await page.route("**/payments/paystack/*/initialize/**", (route) => route.abort());
    await pay(page).click();
    await expect(summary(page).getByRole("alert")).toBeVisible({ timeout: 15_000 });

    await page.getByLabel("Street address *").fill("7 Bourdillon Road");
    await page.getByLabel("State *").selectOption("Nasarawa");
    await expect(pay(page)).toBeEnabled({ timeout: 15_000 });
    await page.locator("label").filter({ hasText: "Cash on delivery" }).click();
    await pay(page).click();

    await page.waitForURL(/\/orders\/[^/]+/, { timeout: 25_000 });
    await expect(page.getByText(/7 Bourdillon Road/).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Nasarawa/).first()).toBeVisible();
    await expect(page.getByText(GUEST.street)).toHaveCount(0);
  });
});
