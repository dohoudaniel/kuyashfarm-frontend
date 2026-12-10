/**
 * The order history's status tabs (SH-10), and which order statuses each one
 * asks the API for (`?status=`, SH-3).
 *
 * The mapping, from the backend's `OrderStatus`:
 *
 * | Tab         | Statuses                                              |
 * |-------------|-------------------------------------------------------|
 * | All         | no filter                                             |
 * | In progress | PENDING, CONFIRMED, PROCESSING, PACKED, SHIPPED        |
 * | Delivered   | DELIVERED                                             |
 * | Cancelled   | CANCELLED, REFUNDED                                   |
 *
 * "In progress" is every status that is neither final nor a cancellation:
 * an order waiting for payment (PENDING) is still the customer's to finish.
 * REFUNDED sits with CANCELLED because to the customer both mean the order
 * will not (or did not, in the end) stand; a refund is how a paid order is
 * cancelled (`orders.services.cancel_order`).
 *
 * `satisfies Record<OrderStatus, …>` makes a status added to the API fail tsc
 * until it is placed in a tab, so no order can drop out of the narrowed views.
 */

import type { OrderStatus } from "@kuyash/api/types";

export type OrderTabId = "all" | "in-progress" | "delivered" | "cancelled";

export const ORDER_STATUS_TAB = {
  PENDING: "in-progress",
  CONFIRMED: "in-progress",
  PROCESSING: "in-progress",
  PACKED: "in-progress",
  SHIPPED: "in-progress",
  DELIVERED: "delivered",
  CANCELLED: "cancelled",
  REFUNDED: "cancelled",
} as const satisfies Record<OrderStatus, Exclude<OrderTabId, "all">>;

function statusesFor(tab: OrderTabId): OrderStatus[] {
  return (Object.keys(ORDER_STATUS_TAB) as OrderStatus[]).filter((status) => ORDER_STATUS_TAB[status] === tab);
}

export interface OrderTab {
  id: OrderTabId;
  label: string;
  /** Sent as `?status=`; `undefined` asks for every order. */
  statuses?: OrderStatus[];
  /** What the empty list says on this tab. */
  empty: string;
}

export const ORDER_TABS: readonly OrderTab[] = [
  { id: "all", label: "All", empty: "You haven't placed an order yet." },
  { id: "in-progress", label: "In progress", statuses: statusesFor("in-progress"), empty: "No orders in progress." },
  { id: "delivered", label: "Delivered", statuses: statusesFor("delivered"), empty: "No delivered orders yet." },
  { id: "cancelled", label: "Cancelled", statuses: statusesFor("cancelled"), empty: "No cancelled orders." },
];
