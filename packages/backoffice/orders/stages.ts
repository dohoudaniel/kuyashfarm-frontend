/**
 * How an order reads in the redesigned back office (spec 23 SA-7, built in
 * SA-8c): the list's tabs, the one word each order is shown with, and the
 * step it has reached. Kept apart from the screens so it can be tested alone.
 *
 * The server owns the state machine (`ALLOWED_TRANSITIONS` in
 * orders.models). Nothing here decides what is allowed; it only names what
 * the API reports, and offers the next step, which the API may still refuse.
 */

import type { StaffOrder, StaffOrderFilters } from "@kuyash/api/admin";

export type Tone = "neutral" | "info" | "success" | "warning" | "danger";

type OrderLike = Pick<StaffOrder, "status" | "payment_method" | "payment_status" | "payment_failed">;

/** The one word an order is shown with, and its tone. */
export function stageOf(order: OrderLike): { label: string; tone: Tone } {
  switch (order.status) {
    case "PENDING":
      if (order.payment_failed) return { label: "Payment failed", tone: "danger" };
      if (order.payment_method === "COD") return { label: "To confirm", tone: "warning" };
      return { label: "Awaiting payment", tone: "neutral" };
    case "CONFIRMED":
    case "PROCESSING":
      return { label: "To pack", tone: "warning" };
    case "PACKED":
      return { label: "Packed", tone: "success" };
    case "SHIPPED":
      return { label: "On the road", tone: "info" };
    case "DELIVERED":
      return { label: "Delivered", tone: "neutral" };
    case "CANCELLED":
      return { label: "Cancelled", tone: "danger" };
    case "REFUNDED":
      return { label: "Refunded", tone: "neutral" };
    default:
      return { label: order.status, tone: "neutral" };
  }
}

/** How the customer chose to pay. Paystack covers card, transfer and USSD; the API does not say which. */
export function methodLabel(method: string): string {
  return method === "COD" ? "Cash" : method === "PAYSTACK" ? "Paystack" : method;
}

/** The list's tabs. Each is a filter the API understands, and a count it gives. */
export interface OrderTab {
  key: string;
  label: string;
  filter: Pick<StaffOrderFilters, "status" | "paymentMethod" | "paymentFailed">;
}

export const ORDER_TABS: OrderTab[] = [
  { key: "confirm", label: "To confirm", filter: { status: "PENDING", paymentMethod: "COD" } },
  { key: "pack", label: "To pack", filter: { status: "CONFIRMED,PROCESSING" } },
  { key: "packed", label: "Packed", filter: { status: "PACKED" } },
  { key: "road", label: "On the road", filter: { status: "SHIPPED" } },
  { key: "failed", label: "Payment failed", filter: { paymentFailed: true } },
  { key: "delivered", label: "Delivered", filter: { status: "DELIVERED" } },
  { key: "all", label: "All", filter: {} },
];

/**
 * A tab's count from the two counts calls: one over every order, one over
 * cash orders only (for "To confirm", which is pending *and* cash). Null when
 * the API gives no figure for it, so the tab shows none rather than 0.
 */
export function tabCount(
  tab: OrderTab,
  all: { total: number; by_status: Record<string, number>; payment_failed: number } | null,
  cash: { by_status: Record<string, number> } | null,
): number | null {
  switch (tab.key) {
    case "confirm":
      return cash ? (cash.by_status.PENDING ?? 0) : null;
    case "pack":
      return all ? (all.by_status.CONFIRMED ?? 0) + (all.by_status.PROCESSING ?? 0) : null;
    case "packed":
      return all ? (all.by_status.PACKED ?? 0) : null;
    case "road":
      return all ? (all.by_status.SHIPPED ?? 0) : null;
    case "failed":
      return all ? all.payment_failed : null;
    case "delivered":
      return all ? (all.by_status.DELIVERED ?? 0) : null;
    default:
      return all ? all.total : null;
  }
}

/** The five steps across the top of an order's page. */
export const STEPS = ["Placed", "Confirm", "Pack", "On the road", "Delivered"] as const;

/**
 * The step an order has reached, 0 to 5 (5: all done), or null for an order
 * that left the path (cancelled or refunded).
 */
export function stepOf(status: string): number | null {
  switch (status) {
    case "PENDING":
      return 1;
    case "CONFIRMED":
    case "PROCESSING":
      return 2;
    case "PACKED":
      return 3;
    case "SHIPPED":
      return 4;
    case "DELIVERED":
      return 5;
    default:
      return null;
  }
}

/**
 * The next move for an order, as the button that offers it. A confirmed order
 * is packed in two moves (start packing, then packed); the API refuses a
 * jump. A packed order leaves on a run (Delivery) or with a courier (the
 * shipment dialog), so it has no single next status here.
 */
export function nextStep(order: OrderLike): { status: string; label: string } | null {
  switch (order.status) {
    case "PENDING":
      // A card order confirms itself when Paystack says it is paid.
      return order.payment_method === "COD" ? { status: "CONFIRMED", label: "Confirm order" } : null;
    case "CONFIRMED":
      return { status: "PROCESSING", label: "Start packing" };
    case "PROCESSING":
      return { status: "PACKED", label: "Mark packed" };
    case "SHIPPED":
      return { status: "DELIVERED", label: "Mark delivered" };
    default:
      return null;
  }
}

/** The statuses to send, in order, to bring an order to PACKED; empty if it cannot be. */
export function pathToPacked(status: string): string[] {
  if (status === "CONFIRMED") return ["PROCESSING", "PACKED"];
  if (status === "PROCESSING") return ["PACKED"];
  return [];
}

/** The payment states from which money can still come back (refunds). */
export const REFUNDABLE = new Set(["PAID", "PARTIALLY_REFUNDED"]);

/** Payment states in which the farm holds the customer's money (`MONEY_HELD` in orders.services). */
const MONEY_HELD = new Set(["PAID", "PARTIALLY_REFUNDED", "REFUND_PENDING"]);

/** An unpaid cash order in one of these is owed cash (`CASH_DUE_STATUSES` in orders.services). */
const CASH_DUE_STATUSES = new Set(["CONFIRMED", "PROCESSING", "PACKED", "SHIPPED", "DELIVERED"]);

export function owesCash(order: Pick<StaffOrder, "payment_method" | "payment_status" | "status">): boolean {
  return order.payment_method === "COD" && order.payment_status === "UNPAID" && CASH_DUE_STATUSES.has(order.status);
}

/** Whether a cancel can be a plain status change: the server refuses it while money is held. */
export function cancellable(order: Pick<StaffOrder, "status" | "payment_status">): boolean {
  return ["PENDING", "CONFIRMED", "PROCESSING", "PACKED"].includes(order.status) && !MONEY_HELD.has(order.payment_status);
}
