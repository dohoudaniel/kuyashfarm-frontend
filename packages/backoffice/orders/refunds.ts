/**
 * What an order's refunds add up to, for the refund dialog (A4 UX-5).
 *
 * For reading only. The server works out what may be refunded again under a
 * lock (`_claim_refund` in the backend's `orders/services.py`) and refuses
 * more; this counts the same rows it does. Sums are in kobo, never floats.
 */

import type { StaffOrderDetail } from "@kuyash/api/admin";

export type RefundPayment = Pick<
  StaffOrderDetail["payments"][number],
  "amount" | "status" | "provider_reference" | "unapplied_reason" | "created_at"
> & {
  /** Null on a charge; the schema leaves that out. */
  refund_of_reference: string | null;
};

/** Asked for, but the money has not gone back yet. */
const WAITING = new Set(["AUTHORIZED", "REFUND_PENDING"]);

function kobo(amount: string): number {
  return Math.round(Number(amount) * 100);
}

function naira(amount: number): string {
  return (amount / 100).toFixed(2);
}

export interface RefundSums {
  /** Gone back, or on its way. */
  refunded: string;
  /** The part of `refunded` still on its way. */
  waiting: string;
  remaining: string;
}

export function refundSums(order: { grand_total: string; payments?: readonly RefundPayment[] }): RefundSums {
  const payments = order.payments ?? [];
  // A second charge the order never accepted is refunded apart from it.
  const refused = new Set(payments.filter((p) => p.unapplied_reason).map((p) => p.provider_reference));
  let refunded = 0;
  let waiting = 0;
  for (const payment of payments) {
    const amount = -kobo(payment.amount);
    const isWaiting = WAITING.has(payment.status ?? "");
    if (amount <= 0 || !(isWaiting || payment.status === "REFUNDED")) continue;
    if (payment.refund_of_reference && refused.has(payment.refund_of_reference)) continue;
    refunded += amount;
    if (isWaiting) waiting += amount;
  }
  return {
    refunded: naira(refunded),
    waiting: naira(waiting),
    remaining: naira(Math.max(0, kobo(order.grand_total) - refunded)),
  };
}

/** The latest refund among an order's payments, as a positive sum: what the server really sent. */
export function newestRefund(payments: readonly RefundPayment[] | undefined): string | null {
  const [newest] = (payments ?? [])
    .filter((payment) => kobo(payment.amount) < 0 && payment.status !== "FAILED")
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  return newest ? naira(-kobo(newest.amount)) : null;
}
