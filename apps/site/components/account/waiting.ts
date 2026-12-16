import type { OrderSummary } from "@kuyash/api/types";

/**
 * An order whose online payment never finished: placed for Paystack, still
 * pending and unpaid. Nothing was taken, and paying confirms it.
 *
 * A cash-on-delivery order also starts pending and unpaid, and it is not
 * waiting for anything from the customer, so the payment method decides.
 */
export function isWaitingForPayment(order: Pick<OrderSummary, "status" | "payment_status" | "payment_method">): boolean {
  return order.status === "PENDING" && order.payment_status === "UNPAID" && order.payment_method === "PAYSTACK";
}
