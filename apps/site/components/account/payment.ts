import type { Tone } from "@kuyash/ui";
import { formatPrice } from "@kuyash/ui/utils";
import type { Order, OrderSummary } from "@kuyash/api/types";

/**
 * What an order says about paying, in the customer's words (design: Orders
 * and "An order on a phone"). The order page leads with it: a customer's
 * first question about an order is usually whether they owe anything.
 *
 * Every payment status the API has is covered, so a refund in progress or a
 * payment Paystack approved but we have not confirmed never reads as unpaid.
 */

export interface PaymentFacts {
  pill: string;
  tone: Tone;
  /** How the customer chose to pay. */
  method: string;
  sentence: string;
  /** An online payment that did not finish: "Pay ₦X now" is offered. */
  canPay: boolean;
}

type Paying = Pick<Order, "status" | "payment_status" | "payment_method" | "grand_total">;

export function paymentFacts(order: Paying): PaymentFacts {
  const cash = order.payment_method === "COD";
  const total = formatPrice(order.grand_total);
  const method = cash ? "Cash on delivery" : "Online with Paystack";
  const stopped = order.status === "CANCELLED" || order.status === "REFUNDED";

  switch (order.payment_status) {
    case "PAID":
      return {
        pill: "Paid",
        tone: "success",
        method,
        sentence: cash ? "Paid in cash to our driver on delivery." : "Paid online. Thank you.",
        canPay: false,
      };
    case "REFUNDED":
      return { pill: "Refunded", tone: "neutral", method, sentence: "Refunded in full to the way you paid.", canPay: false };
    case "REFUND_PENDING":
      return {
        pill: "Refund on its way",
        tone: "warning",
        method,
        sentence: "We have started your refund. It goes back the way you paid, usually within a few working days.",
        canPay: false,
      };
    case "PARTIALLY_REFUNDED":
      return {
        pill: "Partly refunded",
        tone: "info",
        method,
        sentence: "Part of this order was refunded to the way you paid.",
        canPay: false,
      };
    case "AUTHORIZED":
      return {
        pill: "Being confirmed",
        tone: "info",
        method,
        sentence: "Paystack approved the payment and we are confirming it. You do not need to pay again.",
        canPay: false,
      };
    default:
      break;
  }

  // Unpaid from here on.
  if (stopped) {
    return { pill: "Not charged", tone: "neutral", method, sentence: "Nothing was charged for this order.", canPay: false };
  }
  if (cash) {
    return {
      pill: "Pay on delivery",
      tone: "info",
      method,
      sentence: `Have ${total} ready in cash for the driver.`,
      canPay: false,
    };
  }
  if (order.status === "PENDING") {
    return {
      pill: "Waiting for payment",
      tone: "warning",
      method,
      sentence:
        "Your online payment did not finish, so nothing was taken. We hold the stock for a while; pay now to confirm the order.",
      canPay: true,
    };
  }
  return { pill: "Not paid", tone: "warning", method, sentence: "This order has not been paid yet.", canPay: false };
}

/** The few words a row in the order list gives the payment. */
export function paymentShort(order: Pick<OrderSummary, "status" | "payment_status" | "payment_method">): string {
  switch (order.payment_status) {
    case "PAID":
      return "paid";
    case "REFUNDED":
      return "refunded";
    case "REFUND_PENDING":
      return "refund on its way";
    case "PARTIALLY_REFUNDED":
      return "partly refunded";
    case "AUTHORIZED":
      return "payment being confirmed";
    default:
      break;
  }
  if (order.status === "CANCELLED" || order.status === "REFUNDED") return "not charged";
  if (order.payment_method === "COD") return "pay on delivery";
  return order.status === "PENDING" ? "payment not finished" : "not paid";
}
