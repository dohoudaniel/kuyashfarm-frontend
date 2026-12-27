import { expect, type Page } from "@playwright/test";

import { hydrated } from "../hydrated";

/** Put `quantity` of a product in the basket from its page. */
export async function addToCart(page: Page, path: string, quantity = 1) {
  await page.goto(path);
  const field = await hydrated(page.getByLabel("Quantity", { exact: true }));
  await field.fill(String(quantity));
  await page.getByRole("button", { name: /^add to cart$/i }).click();
  await expect(page.getByText("Added to cart").first()).toBeVisible();
}

/** Fill the delivery details of an open checkout. */
export async function fillDelivery(page: Page, email: string, state: string) {
  await (await hydrated(page.locator("#recipient_name"))).fill("Audit Guest");
  await page.locator("#email").fill(email);
  await page.locator("#street").fill("1 Farm Road");
  await page.locator("#city").fill("Lafia");
  await page.locator("#state").selectOption(state);
  await page.locator("#phone").fill("08030000000");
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

/** A guest's cash-on-delivery order for one bunch of bananas. Returns its number. */
export async function guestCashOrder(page: Page, email: string): Promise<string> {
  await addToCart(page, "/shop/fruits/bananas");
  await page.goto("/checkout");
  await fillDelivery(page, email, "Nasarawa");
  await chooseCash(page);
  await page.locator("#accept_terms").check();
  await placeCashOrder(page).click();
  await expect(page).toHaveURL(/\/orders\/KF-[\d-]+\?placed=1/, { timeout: 20_000 });
  return page.url().match(/KF-[\d-]+/)![0];
}
