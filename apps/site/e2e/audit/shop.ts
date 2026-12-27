import { expect, request, type Page } from "@playwright/test";

import { freshPhone, signedInCustomer } from "../customer";
import { hydrated } from "../hydrated";

/** Put `quantity` of a product in the basket from its page. */
export async function addToCart(page: Page, path: string, quantity = 1) {
  await page.goto(path);
  const field = await hydrated(page.getByLabel("Quantity", { exact: true }));
  await field.fill(String(quantity));
  await page.getByRole("button", { name: /^add to cart$/i }).click();
  await expect(page.getByText("Added to cart").first()).toBeVisible();
}

/** Fill the delivery details of an open checkout. `email` is null for a signed-in customer, who is not asked. */
export async function fillDelivery(page: Page, email: string | null, state: string) {
  await (await hydrated(page.locator("#recipient_name"))).fill("Audit Guest");
  if (email !== null) await page.locator("#email").fill(email);
  await page.locator("#street").fill("1 Farm Road");
  await page.locator("#city").fill("Lafia");
  await page.locator("#state").selectOption(state);
  await page.locator("#phone").fill(freshPhone());
}

/** Choose cash on delivery on an open checkout. The box itself is drawn over by its label. */
export async function chooseCash(page: Page) {
  await page.locator("label").filter({ hasText: "Cash on delivery" }).click();
  await expect(page.getByRole("radio", { name: /^cash on delivery/i })).toBeChecked();
}

/** The button that starts a card payment. It names the total once that is known. */
export const payOnline = (page: Page) => page.getByRole("button", { name: /^pay .*with paystack$/i });

/** The button that places a cash order. */
export const placeCashOrder = (page: Page) => page.getByRole("button", { name: /^place order, pay on delivery$/i });

/**
 * A new customer's cash-on-delivery order for one bunch of bananas. Returns
 * its number. The account is made and signed in on `page` first: cash is for
 * signed-in customers with a confirmed email (A4 BIZ-5).
 */
export async function customerCashOrder(page: Page, email: string): Promise<string> {
  // Not `page.request`: confirming an email signs in whoever does it.
  const outside = await request.newContext();
  await signedInCustomer(page, outside, "audit", email);
  await outside.dispose();
  await addToCart(page, "/shop/fruits/bananas");
  await page.goto("/checkout");
  await fillDelivery(page, null, "Nasarawa");
  await chooseCash(page);
  await page.locator("#accept_terms").check();
  await placeCashOrder(page).click();
  await expect(page).toHaveURL(/\/orders\/KF-[\d-]+\?placed=1/, { timeout: 20_000 });
  return page.url().match(/KF-[\d-]+/)![0];
}
