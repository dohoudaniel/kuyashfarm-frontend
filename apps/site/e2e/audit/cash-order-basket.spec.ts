import { expect, test } from "@playwright/test";

import { guestCashOrder } from "./shop";

/**
 * P8-C-2: after a cash-on-delivery order the header's basket is empty.
 *
 * Split from the area C walk (`shopping.spec.ts`), which held C-2, C-3 and
 * C-4 in one test, so each fix flips its own. Places one real guest order.
 */

test("P8-C-2: after a cash order the basket is empty", async ({ page }) => {
  await guestCashOrder(page, `audit-guest-${Date.now()}-c2@kuyashfarms.test`);
  await expect(page.getByRole("button", { name: /^Cart, / }).first()).toHaveAccessibleName("Cart, empty");
});
