import { expect, test, type Locator, type Page } from "@playwright/test";

import { freshPhone, signedInCustomer } from "./customer";
import { hydrated } from "./hydrated";

/**
 * A customer can buy with the keyboard alone (launch checklist B, WCAG 2.1.1).
 *
 * No click, fill or check: every step is Tab (or Shift+Tab) to the control,
 * then typing, Space or Enter, the way someone who cannot use a mouse does
 * it. Reaching a control by Tab also proves it is in the focus order and
 * that nothing on the way traps focus. Locators are used only to ask where
 * focus is and to read the result. Signing in first is only the setting: cash
 * on delivery is for signed-in customers (A4 BIZ-5).
 */

const MAX_TABS = 200;

async function isFocused(target: Locator): Promise<boolean> {
  return target.evaluate((el) => el === document.activeElement || el.contains(document.activeElement));
}

/** Press Tab until `target` has focus; fail if it never does. */
async function tabTo(page: Page, target: Locator, description: string) {
  await expect(target, `${description} is on the page`).toBeVisible({ timeout: 15_000 });
  for (let i = 0; i < MAX_TABS; i++) {
    if (await isFocused(target)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Tab never reached ${description} in ${MAX_TABS} presses`);
}

async function typeInto(page: Page, field: Locator, description: string, text: string) {
  await tabTo(page, field, description);
  await page.keyboard.type(text);
}

test.describe("keyboard only", () => {
  test.describe.configure({ timeout: 120_000 });

  test("a customer puts something in the basket and places an order", async ({ page, request }) => {
    await signedInCustomer(page, request, "keyboard");
    await page.goto("/shop/vegetables");

    const add = page.getByRole("button", { name: /^Add .+ to cart$/ }).first();
    const card = page.locator("article").filter({ has: add }).first();
    const product = (await card.getByRole("heading").first().innerText()).trim();

    await tabTo(page, add, "the first Add button");
    await page.keyboard.press("Enter");
    const cart = page.getByRole("button", { name: /^Cart, [1-9]/ });
    await expect(cart).toBeVisible({ timeout: 15_000 });

    // The basket opens from its button and leads on to checkout.
    await page.keyboard.press("Shift+Tab"); // the cart button sits before the products
    await tabTo(page, cart, "the cart button");
    await page.keyboard.press("Enter");
    const toCheckout = page.getByRole("link", { name: /checkout/i }).filter({ visible: true }).first();
    await tabTo(page, toCheckout, "the checkout link in the basket");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/checkout$/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Your order" })).toBeVisible({ timeout: 15_000 });

    await typeInto(page, page.getByLabel("Recipient name *"), "recipient name", "Ngozi Bello");
    await typeInto(page, page.getByLabel("Street address *"), "street", "9 Keffi Road");
    await typeInto(page, page.getByLabel("City *"), "city", "Karu");
    // A focused <select> picks the option whose label is typed.
    await typeInto(page, page.getByLabel("State *"), "state", "Nasarawa");
    await expect(page.getByLabel("State *")).toHaveValue(/nasarawa/i);
    await typeInto(page, page.getByLabel("Phone *"), "phone", freshPhone());

    // Tab reaches the chosen payment method; the arrow keys move between them.
    await tabTo(page, page.getByRole("radio", { name: /Pay online now/ }), "the payment methods");
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("radio", { name: /Cash on delivery/ })).toBeChecked();

    const terms = page.getByLabel(/I accept the/);
    await tabTo(page, terms, "the terms checkbox");
    await page.keyboard.press("Space");
    await expect(terms).toBeChecked();

    const placeOrder = page.getByRole("button", { name: "Place order" });
    await expect(placeOrder).toBeEnabled({ timeout: 15_000 });
    await tabTo(page, placeOrder, "Place order");
    await page.keyboard.press("Enter");

    await page.waitForURL(/\/orders\/[^/]+/, { timeout: 25_000 });
    await expect(page.getByRole("heading", { name: "What is in it" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(product).first()).toBeVisible();
    await expect(page.getByText(/cash on delivery/i).first()).toBeVisible();
  });

  test("a guest reaches the email field, which only a guest is asked for", async ({ page }) => {
    await page.goto("/shop/vegetables");
    await (await hydrated(page.getByRole("button", { name: /^Add .+ to cart$/ }).first())).press("Enter");
    await expect(page.getByRole("button", { name: /^Cart, [1-9]/ })).toBeVisible({ timeout: 15_000 });
    await page.goto("/checkout");

    const email = await hydrated(page.getByLabel("Email *"));
    await typeInto(page, email, "email", "e2e-keyboard@example.com");
    await expect(email).toHaveValue("e2e-keyboard@example.com");
  });
});
