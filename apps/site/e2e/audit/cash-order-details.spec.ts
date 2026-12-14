import { expect, test } from "@playwright/test";

import { guestCashOrder } from "./shop";

/**
 * P8-C-4: the order page shows where the order is going and how it is paid.
 *
 * Split from the area C walk (`shopping.spec.ts`), which held C-2, C-3 and
 * C-4 in one test, so each fix flips its own. Places one real guest order.
 */

test("P8-C-4: the order page shows the delivery address and the payment method", async ({ page }) => {
  await guestCashOrder(page, `audit-guest-${Date.now()}-c4@kuyashfarms.test`);
  const details = page.getByRole("region", { name: "Delivery and payment" });
  await expect(details).toContainText("1 Farm Road");
  await expect(details).toContainText(/cash on delivery/i);
  await expect(details).toContainText(/when it arrives/i);
});
