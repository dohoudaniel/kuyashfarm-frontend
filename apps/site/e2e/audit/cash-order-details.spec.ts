import { expect, test } from "@playwright/test";

import { customerCashOrder } from "./shop";

/**
 * P8-C-4: the order page shows where the order is going and how it is paid.
 *
 * Split from the area C walk (`shopping.spec.ts`), which held C-2, C-3 and
 * C-4 in one test, so each fix flips its own. Places one real order.
 */

test("P8-C-4: the order page shows the delivery address and the payment method", async ({ page }) => {
  await customerCashOrder(page, `audit-guest-${Date.now()}-c4@kuyashfarms.test`);
  await expect(page.getByRole("region", { name: "Delivering to" })).toContainText("1 Farm Road");
  const payment = page.getByRole("region", { name: "Payment" });
  await expect(payment).toContainText(/cash on delivery/i);
  await expect(payment).toContainText(/ready in cash for the driver/i);
});
