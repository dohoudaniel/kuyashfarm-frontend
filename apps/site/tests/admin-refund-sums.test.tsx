/**
 * What staff are told when they send money back (A4 UX-5, UX-6).
 *
 * After an earlier part refund, leaving the amount empty refunded the rest
 * and announced the whole order total. And refunding an order that never left
 * the farm kept its goods out of stock, because the only box offered said
 * they "came back".
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { apiClient } from "@kuyash/api/client";
import { RefundDialog } from "@kuyash/backoffice/orders/RefundDialog";
import { refundSums } from "@kuyash/backoffice/orders/refunds";

const row = (amount: string, status: string, extra = {}) => ({
  provider: "PAYSTACK", provider_reference: `ref${amount}`, amount, status, unapplied_reason: "", refund_of_reference: null,
  created_at: "2026-12-20T10:00:00Z", ...extra,
});
const ORDER = {
  order_number: "KF-20261225-00001", grand_total: "10000.00", status: "PROCESSING", payment_method: "PAYSTACK",
  payments: [row("10000.00", "PAID"), row("-4000.00", "REFUNDED"), row("-500.10", "FAILED")],
};

describe("what is left to refund", () => {
  it("counts refunds done and on their way, not failed ones", () => {
    expect(refundSums(ORDER)).toEqual({ refunded: "4000.00", waiting: "0.00", remaining: "6000.00" });
    const waiting = { ...ORDER, payments: [...ORDER.payments, row("-0.10", "REFUND_PENDING"), row("-0.20", "AUTHORIZED")] };
    expect(refundSums(waiting)).toEqual({ refunded: "4000.30", waiting: "0.30", remaining: "5999.70" });
  });

  it("leaves out money the order never accepted, as the server does", () => {
    const twice = row("10000.00", "PAID", { provider_reference: "second", unapplied_reason: "ALREADY_PAID" });
    const back = row("-10000.00", "REFUNDED", { refund_of_reference: "second" });
    expect(refundSums({ ...ORDER, payments: [...ORDER.payments, twice, back] }).remaining).toBe("6000.00");
  });

  it("is said in the dialog and on the button", async () => {
    render(<RefundDialog order={ORDER} onDone={vi.fn()} onCancel={vi.fn()} />);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(/₦10,000\.00.*₦4,000\.00.*₦6,000\.00/);
    expect(screen.getByRole("button", { name: "Refund ₦6,000.00" })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/amount/i), "1500");
    expect(screen.getByRole("button", { name: "Refund ₦1,500.00" })).toBeInTheDocument();
  });
});
