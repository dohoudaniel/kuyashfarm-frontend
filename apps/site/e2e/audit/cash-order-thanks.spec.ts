import { expect, test } from "@playwright/test";

import { guestCashOrder } from "./shop";

/**
 * P8-C-3: after a cash-on-delivery order the page thanks the customer and
 * says what happens next.
 *
 * Split from the area C walk (`shopping.spec.ts`), which held C-2, C-3 and
 * C-4 in one test, so each fix flips its own. Places one real guest order.
 */

test("P8-C-3: after a cash order the page says it is placed and what happens next", async ({ page }) => {
  const email = `audit-guest-${Date.now()}-c3@kuyashfarms.test`;
  await guestCashOrder(page, email);
  const message = page.getByRole("status").filter({ hasText: /thank you/i });
  await expect(message).toBeVisible();
  await expect(message).toContainText(email);
});
