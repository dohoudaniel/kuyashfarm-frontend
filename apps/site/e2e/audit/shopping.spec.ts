import { expect, test, type Page } from "@playwright/test";

import { hydrated } from "../hydrated";
import { emailedSubjects } from "../verify-email";
import { auditPassword, persona, signIn } from "./personas";
import { AUDIT_API_URL, AUDIT_SITE_URL } from "./stack";

/**
 * Area C, shopping (spec 25 §5; walked 11 December 2026).
 *
 * Needs the audit stack as `guides/AUDIT_LOCAL_STACK.md` sets it up, with no
 * Paystack keys: the card path is walked up to the provider's refusal. The
 * delivery-zone test runs only when delivery rules exist (`seed_audit` makes
 * none; the guide shows how to add them).
 *
 * Each run places real cash-on-delivery orders. Guest orders cannot be
 * cancelled from the site, so they hold one unit of bananas each until an
 * admin cancels them; top up through `catalog.services.restock` when needed.
 *
 * Not here: a Paystack payment and its return, Celery Beat's sweep.
 */

test.describe.configure({ mode: "serial" });

const stamp = Date.now();
const guestEmail = `audit-guest-${stamp}@kuyashfarms.test`;

const naira = (value: number | string) =>
  `₦${Number(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const cartButton = (page: Page) => page.getByRole("button", { name: /^Cart, / }).first();

async function apiData<T>(page: Page, path: string): Promise<T> {
  const response = await page.request.get(`${AUDIT_API_URL}${path}`);
  expect(response.ok()).toBe(true);
  return ((await response.json()) as { data: T }).data;
}

/** Put `quantity` of a product in the basket from its page. */
async function addToCart(page: Page, path: string, quantity = 1) {
  await page.goto(path);
  const field = await hydrated(page.getByLabel("Quantity", { exact: true }));
  await field.fill(String(quantity));
  await page.getByRole("button", { name: /^add to cart$/i }).click();
  await expect(page.getByText("Added to cart").first()).toBeVisible();
}

/** Fill the delivery details of an open checkout. */
async function fillDelivery(page: Page, email: string, state: string) {
  await (await hydrated(page.locator("#recipient_name"))).fill("Audit Guest");
  await page.locator("#email").fill(email);
  await page.locator("#street").fill("1 Farm Road");
  await page.locator("#city").fill("Lafia");
  await page.locator("#state").selectOption(state);
  await page.locator("#phone").fill("08030000000");
}

/** The order summary's text, once a quote has arrived. */
async function summary(page: Page): Promise<string> {
  const box = page.getByRole("complementary", { name: "Order summary" });
  await expect(box.getByText("Total", { exact: true })).toBeVisible();
  return box.innerText();
}

/** A guest's cash-on-delivery order for one bunch of bananas. Returns its number. */
async function guestCashOrder(page: Page, email: string): Promise<string> {
  await addToCart(page, "/shop/fruits/bananas");
  await page.goto("/checkout");
  await fillDelivery(page, email, "Nasarawa");
  await page.getByRole("button", { name: /cash on delivery/i }).click();
  await page.locator("#accept_terms").check();
  await page.getByRole("button", { name: /^place order$/i }).click();
  await expect(page).toHaveURL(/\/orders\/KF-[\d-]+\?placed=1/, { timeout: 20_000 });
  return page.url().match(/KF-[\d-]+/)![0];
}

test("stock limits: the quantity is capped at what is left, and a second add is refused", async ({ page }) => {
  const product = await apiData<{ available_stock: number }>(page, "/products/spinach/");
  test.skip(product.available_stock < 2, "Spinach is sold out on this stack; restock it.");

  await page.goto("/shop/vegetables/spinach");
  await expect(page.getByText(`Only ${product.available_stock} left`)).toBeVisible();
  const field = await hydrated(page.getByLabel("Quantity", { exact: true }));
  await field.fill(String(product.available_stock + 5));
  await page.getByRole("button", { name: /^add to cart$/i }).click();
  await expect(page.getByText(`${product.available_stock} × Spinach`)).toBeVisible();
  await expect(field).toHaveValue(String(product.available_stock));

  await page.getByRole("button", { name: /^add to cart$/i }).click();
  await expect(page.getByText(`Only ${product.available_stock} units of Spinach are available.`)).toBeVisible();
});

test("sold out: Add is disabled and 'Notify me' asks a guest to sign in first", async ({ page }) => {
  await page.goto("/shop/grains/organic-wheat");
  await expect(page.getByText("Sold out", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^add to cart$/i })).toBeDisabled();
  // A guest gets a link to sign in, not the button a signed-in person gets.
  await page.getByRole("link", { name: /notify me when it's back: sign in/i }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fshop%2Fgrains%2Forganic-wheat/);
});

test("checkout names every missing field and puts focus on the first", async ({ page }) => {
  await addToCart(page, "/shop/fruits/bananas");
  await page.goto("/checkout");
  await hydrated(page.locator("#recipient_name"));
  await page.locator("#accept_terms").check();
  await page.getByRole("button", { name: /pay with paystack/i }).click();

  await expect(page.getByText("Please correct the highlighted fields.")).toBeVisible();
  for (const id of ["recipient_name", "email", "street", "city", "state", "phone"]) {
    await expect(page.locator(`#${id}`)).toHaveAttribute("aria-invalid", "true");
  }
  await expect(page.locator("#recipient_name")).toBeFocused();
});

test("delivery is priced by state, with VAT on the goods", async ({ page }) => {
  const delivery = await apiData<{
    areas: { state: string; flat_rate: string; free_threshold: string }[];
    everywhere_else: { flat_rate: string } | null;
  }>(page, "/delivery/");
  test.skip(delivery.areas.length === 0, "No delivery rules on this stack (see the guide).");

  await addToCart(page, "/shop/fruits/bananas");
  await page.goto("/checkout");
  await hydrated(page.locator("#state"));
  for (const area of delivery.areas.slice(0, 3)) {
    await page.locator("#state").selectOption(area.state);
    await expect
      .poll(async () => (await summary(page)).includes(`Delivery\n${naira(area.flat_rate)}`))
      .toBe(true);
  }
  if (delivery.everywhere_else) {
    const covered = new Set(delivery.areas.map((area) => area.state));
    const other = ["Kano", "Sokoto", "Borno"].find((state) => !covered.has(state))!;
    await page.locator("#state").selectOption(other);
    await expect
      .poll(async () => (await summary(page)).includes(`Delivery\n${naira(delivery.everywhere_else!.flat_rate)}`))
      .toBe(true);
  }
});

test("a guest pays cash on delivery, is emailed, and can reopen the order only with its email", async ({ page, browser }) => {
  const orderNumber = await guestCashOrder(page, guestEmail);
  await expect(page.getByText("Confirmed", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Unpaid", { exact: true }).first()).toBeVisible();
  await expect.poll(() => emailedSubjects(guestEmail)).toContain(`Order ${orderNumber} confirmed`);

  await page.goto(`/orders/${orderNumber}/receipt`);
  await expect(page.getByText("This order has not been paid, so this is not a receipt.")).toBeVisible();
  await expect(page.getByText("1 Farm Road").first()).toBeVisible();

  const other = await browser.newContext({ baseURL: AUDIT_SITE_URL });
  const stranger = await other.newPage();
  await stranger.goto(`/orders/${orderNumber}`);
  const lookup = await hydrated(stranger.getByLabel("The email you ordered with"));
  await lookup.fill("someone-else@kuyashfarms.test");
  await stranger.getByRole("button", { name: /show my order/i }).click();
  await expect(stranger.getByText(`There is no order ${orderNumber} placed with that email.`, { exact: false })).toBeVisible();
  await lookup.fill(guestEmail.toUpperCase());
  await stranger.getByRole("button", { name: /show my order/i }).click();
  await expect(stranger.getByRole("heading", { name: orderNumber })).toBeVisible();
  await other.close();
});

test("the guest basket joins the customer's at sign-in; the customer orders and cancels", async ({ page }) => {
  await addToCart(page, "/shop/fruits/oranges");
  await signIn(page, persona("customer"), auditPassword(), "/checkout");
  await expect(page).toHaveURL(/\/checkout$/);
  expect(await summary(page)).toContain("Oranges");
  // The saved address fills the form.
  await expect(page.locator("#street")).not.toHaveValue("");

  await page.getByRole("button", { name: /cash on delivery/i }).click();
  await page.locator("#accept_terms").check();
  await page.getByRole("button", { name: /^place order$/i }).click();
  await expect(page).toHaveURL(/\/orders\/KF-[\d-]+/, { timeout: 20_000 });
  const orderNumber = page.url().match(/KF-[\d-]+/)![0];

  await page.getByRole("button", { name: /^cancel order$/i }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Cancel this order?")).toBeVisible();
  await dialog.getByRole("button", { name: /yes, cancel order/i }).click();
  await expect(page.getByText("Cancelled by customer", { exact: false })).toBeVisible();

  await page.goto("/orders");
  await expect(page.getByRole("link", { name: new RegExp(orderNumber) })).toContainText("Cancelled");
});

test("an unpaid card order offers to pay again", async ({ page }) => {
  await signIn(page, persona("customer"), auditPassword(), "/orders");
  const pending = page.getByRole("link").filter({ hasText: "Pending" });
  await expect(pending.first()).toBeVisible();
  const count = await pending.count();
  const numbers: string[] = [];
  for (let i = 0; i < count; i++) numbers.push((await pending.nth(i).innerText()).match(/KF-[\d-]+/)![0]);

  let found = false;
  for (const orderNumber of numbers) {
    await page.goto(`/orders/${orderNumber}`);
    await expect(page.getByRole("heading", { name: orderNumber })).toBeVisible();
    const failed = page.getByText(/your card payment did not go through/i);
    if (await failed.waitFor({ timeout: 5_000 }).then(() => true, () => false)) {
      await expect(page.getByRole("button", { name: /pay online now/i })).toBeVisible();
      found = true;
      break;
    }
  }
  expect(found, "seed_audit makes one card order whose payment failed").toBe(true);
});

test("saved items: save from the product page, remove from the list", async ({ page }) => {
  await signIn(page, persona("customer"), auditPassword(), "/shop/fruits/organic-apples");
  const save = await hydrated(page.getByRole("button", { name: /organic apples for later|remove organic apples from saved/i }));
  if ((await save.getAttribute("aria-label"))?.startsWith("Save")) await save.click();
  await expect(page.getByRole("button", { name: "Remove Organic Apples from saved" })).toBeVisible();

  await page.goto("/saved");
  await expect(page.getByRole("link", { name: "Organic Apples" })).toBeVisible();
  await page.getByRole("button", { name: "Remove Organic Apples from saved" }).click();
  await expect(page.getByRole("link", { name: "Organic Apples" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Saved for later" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Organic Apples" })).toHaveCount(0);
});

test("recently viewed lists the last products seen, newest first", async ({ page }) => {
  await page.goto("/shop/fruits/oranges");
  await expect(page.getByRole("heading", { name: "Oranges", level: 1 })).toBeVisible();
  await page.goto("/shop/vegetables/bell-peppers");
  await expect(page.getByRole("heading", { name: "Bell Peppers", level: 1 })).toBeVisible();
  await page.goto("/market");
  const section = page.locator("section").filter({ has: page.getByRole("heading", { name: "Pick up where you left off" }) });
  await expect(section).toBeVisible();
  const text = await section.innerText();
  expect(text.indexOf("Bell Peppers")).toBeLessThan(text.indexOf("Oranges"));
});

test("business prices: a verified distributor gets the tier, a retail customer does not", async ({ page }) => {
  await signIn(page, persona("distributor"), auditPassword(), "/shop/fruits/bananas");
  await expect(page.getByText("Your bulk pricing")).toBeVisible();
  await (await hydrated(page.getByLabel("Quantity", { exact: true }))).fill("10");
  await expect(page.getByText("10 × ₦3,500.00 = ₦35,000.00")).toBeVisible();

  await page.context().clearCookies();
  await signIn(page, persona("customer"), auditPassword(), "/shop/fruits/bananas");
  await expect(page.getByText("Your bulk pricing")).toHaveCount(0);
  await (await hydrated(page.getByLabel("Quantity", { exact: true }))).fill("10");
  await expect(page.getByText("10 × ₦4,000.00 = ₦40,000.00")).toBeVisible();
});

test("shopping pages fit a 375 px screen", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await signIn(page, persona("customer"), auditPassword(), "/orders");
  for (const path of ["/orders", "/saved", "/shop/fruits/bananas", "/checkout"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

// ── Open findings (FINDINGS.md). Each fails until its fix lands. ─────────────

test.describe("open findings", () => {
  test("P8-C-9: cash on delivery after a failed card start makes a cash order", async ({ page }) => {
    test.fail(true, "P8-C-9: the card order is confirmed as cash but keeps payment_method PAYSTACK");
    const email = `audit-guest-${stamp}-c9@kuyashfarms.test`;
    await addToCart(page, "/shop/fruits/bananas");
    await page.goto("/checkout");
    await fillDelivery(page, email, "Nasarawa");
    await page.locator("#accept_terms").check();
    await page.getByRole("button", { name: /pay with paystack/i }).click();
    // No Paystack keys on the audit stack: the payment start is refused.
    await expect(page.getByRole("alert").filter({ hasText: /payments cannot be taken/i })).toBeVisible();

    await page.getByRole("button", { name: /cash on delivery/i }).click();
    await page.getByRole("button", { name: /^place order$/i }).click();
    await expect(page).toHaveURL(/\/orders\/KF-[\d-]+/, { timeout: 20_000 });
    const orderNumber = page.url().match(/KF-[\d-]+/)![0];
    const order = await apiData<{ payment_method: string }>(
      page,
      `/orders/${orderNumber}/?email=${encodeURIComponent(email)}`,
    );
    expect(order.payment_method).toBe("COD");
  });

  test("P8-C-1: 'Free' delivery is never shown beside 'add more for free delivery'", async ({ page }) => {
    test.fail(true, "P8-C-1: with no matching rule the quote is 0 and both lines show");
    // The API answers this way when no delivery rule matches (orders/services.py
    // `_shipping_for`); the response is shaped here so the test does not depend
    // on which rules this stack has.
    await page.route("**/checkout/quote/**", async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      body.data.shipping_total = "0.00";
      body.data.amount_to_free_shipping = "10000.00";
      await route.fulfill({ response, json: body });
    });
    await addToCart(page, "/shop/fruits/bananas");
    await page.goto("/checkout");
    expect(await summary(page)).toContain("Free");
    await expect(page.getByText(/more for free delivery/)).toHaveCount(0);
  });

  test("P8-C-2, C-3, C-4: after a cash order the basket is empty and the page says what happens next", async ({ page }) => {
    test.fail(true, "P8-C-2/3/4: stale basket count, no confirmation message, no address or payment method");
    await guestCashOrder(page, `audit-guest-${stamp}-c2@kuyashfarms.test`);
    await expect(cartButton(page)).toHaveAccessibleName("Cart, empty");
    await expect(page.getByText(/thank you|order placed/i).first()).toBeVisible();
    await expect(page.getByText("1 Farm Road")).toBeVisible();
    await expect(page.getByText(/cash on delivery/i).first()).toBeVisible();
  });

  test("P8-C-5: checkout never says the basket is empty while it loads", async ({ page }) => {
    test.fail(true, "P8-C-5: 'Your cart is empty' shows until the cart loads");
    await addToCart(page, "/shop/fruits/bananas");
    await page.addInitScript(() => {
      const w = window as unknown as { __sawEmpty: boolean };
      w.__sawEmpty = false;
      setInterval(() => {
        if (document.body?.textContent?.includes("Your cart is empty")) w.__sawEmpty = true;
      }, 10);
    });
    await page.goto("/checkout");
    await expect(page.locator("#recipient_name")).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __sawEmpty: boolean }).__sawEmpty)).toBe(false);
  });

  test("P8-C-6: one item is 'Cart, 1 item'", async ({ page }) => {
    test.fail(true, "P8-C-6: 'Cart, 1 items'");
    await addToCart(page, "/shop/fruits/bananas");
    await expect(cartButton(page)).toHaveAccessibleName("Cart, 1 item");
  });

  test("P8-C-7: the first press on an empty checkout marks the first empty field", async ({ page }) => {
    test.fail(true, "P8-C-7: the browser stops at the terms box first");
    await addToCart(page, "/shop/fruits/bananas");
    await page.goto("/checkout");
    await hydrated(page.locator("#recipient_name"));
    await page.getByRole("button", { name: /pay with paystack/i }).click();
    await expect(page.locator("#recipient_name")).toHaveAttribute("aria-invalid", "true");
  });

  test("P8-C-8: a refused card start is reported in view, without naming a setting", async ({ page }) => {
    test.fail(true, "P8-C-8: the message is at the top of the page and names PAYSTACK_SECRET_KEY");
    await addToCart(page, "/shop/fruits/bananas");
    await page.goto("/checkout");
    await fillDelivery(page, `audit-guest-${stamp}-c8@kuyashfarms.test`, "Nasarawa");
    await page.locator("#accept_terms").check();
    await page.getByRole("button", { name: /pay with paystack/i }).click();
    const message = page.getByRole("alert").filter({ hasText: /payments cannot be taken/i });
    await expect(message).toBeVisible();
    await expect(message).toBeInViewport();
    await expect(message).not.toContainText("PAYSTACK_SECRET_KEY");
  });

  test("P8-C-10: 'Order these again' says what it did", async ({ page }) => {
    test.fail(true, "P8-C-10: no message after reordering");
    await signIn(page, persona("customer"), auditPassword(), "/orders");
    const first = page.getByRole("link").filter({ hasText: /KF-[\d-]+/ }).first();
    await first.click();
    await page.getByRole("button", { name: /^order these again$/i }).click();
    await expect(page.getByRole("status").filter({ hasText: /added|in your cart/i })).toBeVisible();
  });

  test("P8-C-11: focus stays on the page after cancelling an order", async ({ page }) => {
    test.fail(true, "P8-C-11: focus falls to the body");
    await addToCart(page, "/shop/fruits/oranges");
    await signIn(page, persona("customer"), auditPassword(), "/checkout");
    await page.getByRole("button", { name: /cash on delivery/i }).click();
    await page.locator("#accept_terms").check();
    await page.getByRole("button", { name: /^place order$/i }).click();
    await expect(page).toHaveURL(/\/orders\/KF-[\d-]+/, { timeout: 20_000 });
    await page.getByRole("button", { name: /^cancel order$/i }).click();
    await page.getByRole("dialog").getByRole("button", { name: /yes, cancel order/i }).click();
    await expect(page.getByText("Cancelled by customer", { exact: false })).toBeVisible();
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);
  });
});
