import { ApiError } from "@kuyash/api/client";

/**
 * Why an order cannot be shown, for the customer to read. Shared by the
 * order's page and its receipt. A number that matches nothing is told apart
 * from an order that exists but did not load: only one is worth trying again.
 */
export function whyNoOrder(err: unknown, orderNumber: string): { missing: boolean; text: string } {
  const status = err instanceof ApiError ? err.status : 0;
  if (status === 404) {
    return { missing: true, text: `There is no order ${orderNumber}. Check the number in your confirmation email.` };
  }
  return {
    missing: false,
    text:
      status === 403
        ? "This order belongs to another account. Sign in with the email it was placed under."
        : "We couldn't load this order just now. Refresh the page to try again.",
  };
}
