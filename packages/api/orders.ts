/**
 * Orders and payment.
 *
 * Card details never pass through this application. `startPayment` returns a
 * Paystack URL and the customer completes payment there; the server learns the
 * outcome from a signed webhook. The prototype collected full card numbers and
 * CVVs behind an "SSL secured" badge with no processor behind it (audit §3.5).
 */

import { apiClient } from "./client";
import type { Cart, Order, OrderSummary, Paginated } from "./types";

/**
 * The caller's own orders, newest first. `statuses` narrows the list (SH-3):
 * the backend takes a comma-separated `?status=` and refuses unknown values.
 */
export function listOrders(page = 1, statuses?: readonly string[]): Promise<Paginated<OrderSummary>> {
  const query = new URLSearchParams({ page: String(page) });
  if (statuses && statuses.length > 0) query.set("status", statuses.join(","));
  return apiClient.get<Paginated<OrderSummary>>(`/orders/?${query}`);
}

export function getOrder(orderNumber: string): Promise<Order> {
  return apiClient.get<Order>(`/orders/${orderNumber}/`);
}

/** Guest lookup: the email is required because order numbers are guessable. */
export function getGuestOrder(orderNumber: string, email: string): Promise<Order> {
  return apiClient.get<Order>(`/orders/${orderNumber}/?email=${encodeURIComponent(email)}`);
}

export function cancelOrder(orderNumber: string): Promise<Order> {
  return apiClient.post<Order>(`/orders/${orderNumber}/cancel/`);
}

export function reorder(orderNumber: string): Promise<Cart> {
  return apiClient.post<Cart>(`/orders/${orderNumber}/reorder/`);
}

export interface PaymentStart {
  authorization_url: string;
  reference: string;
}

/**
 * Start (or resume) paying for an order.
 *
 * `null` means an earlier attempt turned out to have been paid and has now
 * been recorded: there is nothing to pay. A 409 means the order cannot be paid
 * (cancelled, its stock hold lapsed, already paid); its message says what to do.
 *
 * Guests must pass the email the order was placed with, as for
 * `verifyPayment`: without a session the API checks ownership by email, and
 * without it a guest who chose card at checkout got a 403 instead of Paystack.
 */
export function startPayment(orderNumber: string, email?: string): Promise<PaymentStart | null> {
  const query = email ? `?email=${encodeURIComponent(email)}` : "";
  return apiClient.post<PaymentStart | null>(`/payments/paystack/${orderNumber}/initialize/${query}`);
}

/**
 * "Pay on delivery instead" (16 December 2026): a card order whose payment
 * failed or never started becomes a confirmed cash order. The API refuses
 * (400, with the reason) while a card payment could still complete, where cash
 * on delivery is not offered, or once the order is paid or no longer pending.
 * Guests prove the order is theirs with the email it was placed with.
 */
export function payOnDeliveryInstead(orderNumber: string, email?: string): Promise<Order> {
  const query = email ? `?email=${encodeURIComponent(email)}` : "";
  return apiClient.post<Order>(`/orders/${orderNumber}/pay-on-delivery/${query}`);
}

export type PaymentOutcome = "PAID" | "PENDING" | "DECLINED" | "ABANDONED" | "REFUNDING";

/**
 * Confirm after the redirect. The webhook is authoritative; this is the UX path.
 *
 * Guests must pass the email the order was placed with — the API checks
 * ownership before confirming, because order numbers are guessable. Without it
 * a guest gets a 403 on their own thank-you page.
 */
export function verifyPayment(
  reference: string,
  email?: string,
): Promise<{
  order_number: string;
  status: string;
  payment_status: string;
  /**
   * What became of this attempt. The order's `payment_status` stays UNPAID
   * after a decline, so it cannot say. REFUNDING: the money arrived but the
   * order could not take it.
   */
  outcome: PaymentOutcome;
}> {
  const query = email ? `?email=${encodeURIComponent(email)}` : "";
  return apiClient.get(`/payments/${reference}/verify/${query}`);
}
