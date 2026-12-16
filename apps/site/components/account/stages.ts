import type { Tone } from "@kuyash/ui";
import type { OrderStatus } from "@kuyash/api/types";

/**
 * An order's stage in the customer's words (design: Orders and Home boards).
 * The back office has its own wording in `@kuyash/backoffice/orders/stages`;
 * a customer is told where their food is, not what the warehouse does next.
 */

export const ON_THE_WAY: OrderStatus[] = ["CONFIRMED", "PROCESSING", "PACKED", "SHIPPED"];

const STAGES: Record<OrderStatus, { label: string; tone: Tone; note: string }> = {
  PENDING: { label: "Not confirmed", tone: "warning", note: "We confirm it once it is paid or checked." },
  CONFIRMED: { label: "Confirmed", tone: "info", note: "We have your order and start on it soon." },
  PROCESSING: { label: "Being prepared", tone: "info", note: "We are getting it ready at the farm." },
  PACKED: { label: "Packed", tone: "warning", note: "Packed. We send it out next." },
  SHIPPED: { label: "On the way", tone: "info", note: "Out for delivery with our driver." },
  DELIVERED: { label: "Delivered", tone: "success", note: "Delivered." },
  CANCELLED: { label: "Cancelled", tone: "neutral", note: "Cancelled." },
  REFUNDED: { label: "Refunded", tone: "neutral", note: "Refunded." },
};

export function customerStage(status: OrderStatus) {
  return STAGES[status];
}

/** How far along the four steps after confirming (1 to 4), for the bar on Home. */
export function stepsDone(status: OrderStatus): number {
  const at = ON_THE_WAY.indexOf(status);
  return at < 0 ? 0 : at + 1;
}
