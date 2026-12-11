import { describe, expect, it } from "vitest";

import { ORDER_TABS, cancellable, nextStep, owesCash, pathToPacked, stageOf, stepOf, tabCount } from "@kuyash/backoffice/orders/stages";

/** How an order reads in the redesigned back office (SA-8c). The server still decides every move. */

const base = { status: "PENDING", payment_method: "PAYSTACK", payment_status: "UNPAID", payment_failed: false };

describe("an order's stage", () => {
  it("tells a cash order to confirm from a card order awaiting payment, and a failed payment from both", () => {
    expect(stageOf({ ...base, payment_method: "COD" })).toEqual({ label: "To confirm", tone: "warning" });
    expect(stageOf(base)).toEqual({ label: "Awaiting payment", tone: "neutral" });
    expect(stageOf({ ...base, payment_failed: true })).toEqual({ label: "Payment failed", tone: "danger" });
    expect(stageOf({ ...base, status: "PROCESSING" }).label).toBe("To pack");
    expect(stageOf({ ...base, status: "SHIPPED" }).label).toBe("On the road");
  });

  it("follows the server's path one move at a time", () => {
    expect(nextStep({ ...base, payment_method: "COD" })).toEqual({ status: "CONFIRMED", label: "Confirm order" });
    // A card order confirms itself when Paystack says it is paid.
    expect(nextStep(base)).toBeNull();
    expect(nextStep({ ...base, status: "CONFIRMED" })?.status).toBe("PROCESSING");
    expect(nextStep({ ...base, status: "PACKED" })).toBeNull();
    expect(pathToPacked("CONFIRMED")).toEqual(["PROCESSING", "PACKED"]);
    expect(pathToPacked("PACKED")).toEqual([]);
  });

  it("places each status on the five steps, and none for an order that left the path", () => {
    expect(["PENDING", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED"].map(stepOf)).toEqual([1, 2, 3, 4, 5]);
    expect(stepOf("CANCELLED")).toBeNull();
  });

  it("owes cash only on an unpaid cash order past confirmation", () => {
    expect(owesCash({ status: "DELIVERED", payment_method: "COD", payment_status: "UNPAID" })).toBe(true);
    expect(owesCash({ status: "PENDING", payment_method: "COD", payment_status: "UNPAID" })).toBe(false);
    expect(owesCash({ status: "DELIVERED", payment_method: "PAYSTACK", payment_status: "UNPAID" })).toBe(false);
  });

  it("cancels plainly only while no money is held", () => {
    expect(cancellable({ status: "PROCESSING", payment_status: "UNPAID" })).toBe(true);
    expect(cancellable({ status: "PROCESSING", payment_status: "REFUND_PENDING" })).toBe(false);
    expect(cancellable({ status: "SHIPPED", payment_status: "UNPAID" })).toBe(false);
  });
});

describe("the tabs' counts", () => {
  const all = { total: 40, by_status: { CONFIRMED: 8, PROCESSING: 3, PACKED: 7 }, payment_failed: 1 };
  const cash = { by_status: { PENDING: 2 } };
  const count = (key: string) => tabCount(ORDER_TABS.find((tab) => tab.key === key)!, all, cash);

  it("come from the API's counts, with to-confirm from the cash counts", () => {
    expect([count("confirm"), count("pack"), count("packed"), count("failed"), count("all")]).toEqual([2, 11, 7, 1, 40]);
  });

  it("are missing, not zero, when the counts did not load", () => {
    expect(tabCount(ORDER_TABS[1]!, null, null)).toBeNull();
  });
});
