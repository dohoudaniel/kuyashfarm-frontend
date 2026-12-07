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

export function listOrders(page = 1): Promise<Paginated<OrderSummary>> {
  return apiClient.get<Paginated<OrderSummary>>(`/orders/?page=${page}`);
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
}> {
  const query = email ? `?email=${encodeURIComponent(email)}` : "";
  return apiClient.get(`/payments/${reference}/verify/${query}`);
}
