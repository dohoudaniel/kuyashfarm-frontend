import { describe, expect, it } from "vitest";

import { forgetPendingPayment, pendingPayment, rememberPendingPayment } from "@kuyash/api/pending-payment";

/** A4 FE-6: an order left at Paystack is not forgotten when the basket is empty. */
describe("the order left at Paystack", () => {
  it("is remembered in the tab until it is settled", () => {
    expect(pendingPayment()).toBeNull();
    rememberPendingPayment("KF-1");
    expect(pendingPayment()).toBe("KF-1");
    forgetPendingPayment("KF-2");
    expect(pendingPayment()).toBe("KF-1");
    forgetPendingPayment("KF-1");
    expect(pendingPayment()).toBeNull();
  });
});
