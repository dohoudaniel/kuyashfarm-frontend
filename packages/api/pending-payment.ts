/**
 * Remembering, within the tab, the order a customer was sent to Paystack for.
 *
 * Placing an order empties the basket, so pressing Back on Paystack led to
 * "Your cart is empty" with no way to the unpaid order (audit A4, FE-6).
 * Checkout reads this and offers the order instead.
 *
 * Only the order number, and only for the tab: the API still decides whether
 * the order can be paid, and a guest still needs its email (`guest-order.ts`).
 */

const KEY = "kuyash_pending_payment";

export function rememberPendingPayment(orderNumber: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(KEY, orderNumber);
  } catch {
    // Private browsing can refuse writes. The order is still in the account,
    // and Paystack's own Cancel link leads back to it.
  }
}

export function pendingPayment(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(KEY) || null;
  } catch {
    return null;
  }
}

/** Forget this order once it is paid, cancelled or switched to cash; another is left alone. */
export function forgetPendingPayment(orderNumber: string): void {
  if (pendingPayment() !== orderNumber) return;
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* nothing to clean up */
  }
}
