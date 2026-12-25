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
import { refundSums, type RefundPayment } from "@kuyash/backoffice/orders/refunds";

const row = (amount: string, status: RefundPayment["status"], extra: Partial<RefundPayment> = {}): RefundPayment => ({
  provider_reference: `ref${amount}`, amount, status, unapplied_reason: "", refund_of_reference: null,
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

describe("what is said afterwards", () => {
  let post: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    post = vi.spyOn(apiClient, "post");
  });
  afterEach(() => vi.restoreAllMocks());

  async function refund(order: Parameters<typeof RefundDialog>[0]["order"]) {
    const onDone = vi.fn();
    render(<RefundDialog order={order} onDone={onDone} onCancel={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/reason/i), "Damaged");
    await userEvent.click(screen.getByRole("button", { name: /^refund/i }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    return onDone.mock.calls[0]![0] as string;
  }

  it("is the sum the server refunded, asked of Paystack and not yet done", async () => {
    // Another part refund landed in between, so the server refunded less.
    const newest = row("-5500.00", "REFUND_PENDING", { created_at: "2026-12-25T10:00:00Z" });
    post.mockResolvedValue({ ...ORDER, payments: [newest, ...ORDER.payments] });
    const said = await refund(ORDER);
    expect(said).toMatch(/refund of ₦5,500\.00 requested/i);
    expect(said).toMatch(/when paystack confirms/i);
    expect(said).not.toMatch(/10,000|refunded/i);
  });

  it("is a refund recorded when the order was paid in cash", async () => {
    const cash = { ...ORDER, payment_method: "COD", payments: [row("10000.00", "PAID")] };
    post.mockResolvedValue({ ...cash, payments: [...cash.payments, row("-10000.00", "REFUNDED")] });
    expect(await refund(cash)).toMatch(/₦10,000\.00 recorded as given back in cash/i);
  });
});

describe("the goods of a refunded order", () => {
  let post: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    post = vi.spyOn(apiClient, "post").mockResolvedValue({});
  });
  afterEach(() => vi.restoreAllMocks());

  const stockSent = () => (post.mock.calls[0]![1] as { return_stock: boolean }).return_stock;
  async function send() {
    await userEvent.type(screen.getByLabelText(/reason/i), "Changed their mind");
    await userEvent.click(screen.getByRole("button", { name: /^refund/i }));
    await waitFor(() => expect(post).toHaveBeenCalled());
  }

  it.each(["CONFIRMED", "PROCESSING", "PACKED"])("go back in stock unless unticked when it is %s", async (status) => {
    render(<RefundDialog order={{ ...ORDER, status }} onDone={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole("checkbox", { name: /put the goods back in stock/i })).toBeChecked();
    expect(screen.getByRole("dialog")).toHaveTextContent(/cancels the order/i);
    await send();
    expect(stockSent()).toBe(true);
  });

  it("stay out for part of the money, which the server would refuse", async () => {
    render(<RefundDialog order={ORDER} onDone={vi.fn()} onCancel={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/amount/i), "1500");
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    await send();
    expect(stockSent()).toBe(false);
  });

  it("stay out when they are unticked", async () => {
    render(<RefundDialog order={ORDER} onDone={vi.fn()} onCancel={vi.fn()} />);
    await userEvent.click(screen.getByRole("checkbox"));
    await send();
    expect(stockSent()).toBe(false);
  });

  it.each(["SHIPPED", "DELIVERED"])("must be said to have come back once it is %s", async (status) => {
    render(<RefundDialog order={{ ...ORDER, status }} onDone={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole("checkbox", { name: /physically came back/i })).not.toBeChecked();
    await send();
    expect(stockSent()).toBe(false);
  });
});
