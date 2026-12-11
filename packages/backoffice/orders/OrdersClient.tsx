"use client";

/**
 * The order queue.
 *
 * Status changes go through `/staff/orders/{n}/status/`, which refuses
 * anything the state machine forbids. The client deliberately does not know
 * that machine: duplicating it here means two definitions that drift, and the
 * one in the browser is the one that can be edited. A refused transition is a
 * 400 with a message, which is shown as-is.
 */

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { RefreshCw, Search } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import { listStaffOrders, recordCash, setOrderStatus, type StaffOrder } from "@kuyash/api/admin";
import type { OrderStatus, PaymentStatus } from "@kuyash/api/types";
import { AdminTable } from "../parts/AdminTable";
import { DataScreen } from "../parts/DataScreen";
import { Button } from "@kuyash/ui/Button";
import { ConfirmDialog } from "@kuyash/ui/ConfirmDialog";
import { Input, Select } from "@kuyash/ui/Field";
import { Price } from "@kuyash/ui/Price";
import { StatusPill } from "@kuyash/ui/StatusPill";
import { statusLabel } from "@kuyash/ui/status";
import { useAuth } from "@kuyash/auth/AuthContext";
import { holds } from "@kuyash/auth/abilities";
import { formatPrice } from "@kuyash/ui/utils";
import { RefundDialog } from "./RefundDialog";
import { ShipmentDialog } from "./ShipmentDialog";
import { useBackofficeRouting } from "../routing";

/**
 * `OrderStatus`, copied from the server.
 *
 * The first version of this list was invented rather than checked, and had
 * `PENDING_PAYMENT` and `PAID` in it — those are *payment* statuses, a
 * separate field, kept separate because a despatched order can still be
 * refunded. It also omitted `CONFIRMED` and `PACKED`, which meant staff could
 * not pack an order at all: the transition an order must pass through before
 * it can go on a van was simply not offered.
 *
 * Nothing failed. The dropdown rendered, the options looked plausible, and
 * choosing one returned a 400 the screen displayed as the server's refusal.
 * The end-to-end run is what found it.
 */
/**
 * The payment states from which money can still come back.
 *
 * `PaymentStatus` in `orders.models`, minus the three that never took money
 * (`UNPAID`, `AUTHORIZED`, `FAILED`) and minus `REFUNDED`, which has already
 * given all of it back. `PARTIALLY_REFUNDED` stays: there is a balance left.
 */
const REFUNDABLE = new Set(["PAID", "PARTIALLY_REFUNDED"]);

/**
 * An unpaid cash order in one of these is owed cash, and the server accepts
 * cash recorded against it (`CASH_DUE_STATUSES` in `orders.services`).
 */
const CASH_DUE_STATUSES = new Set(["CONFIRMED", "PROCESSING", "PACKED", "SHIPPED", "DELIVERED"]);

function owesCash(order: StaffOrder): boolean {
  return (
    order.payment_method === "COD" &&
    order.payment_status === "UNPAID" &&
    CASH_DUE_STATUSES.has(order.status)
  );
}

/** The payment filter. "Cash due" is its own server filter, not a status. */
const PAYMENT_FILTERS = [
  { value: "", label: "All payments" },
  { value: "UNPAID", label: "Unpaid" },
  { value: "PAID", label: "Paid" },
  { value: "CASH_DUE", label: "Cash due" },
];

const STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
];

export default function OrdersClient() {
  const routing = useBackofficeRouting();
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [status, setStatus] = useState("");
  const [payment, setPayment] = useState("");
  const [collecting, setCollecting] = useState<StaffOrder | null>(null);
  const [collectBusy, setCollectBusy] = useState(false);
  // The top bar's search links here with `?search=` (SA-8b).
  const initialSearch = useSearchParams()?.get("search") ?? "";
  const [search, setSearch] = useState(initialSearch);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [refunding, setRefunding] = useState<StaffOrder | null>(null);
  const [shipping, setShipping] = useState<StaffOrder | null>(null);

  /**
   * Refunds are administrator-only.
   *
   * `StaffRefundView` uses `IsAdmin` while the rest of this screen is
   * `IsStaff`, so a warehouse hand can move an order along but cannot pay
   * anybody. Hiding the button matches what the API would answer; it is not
   * the control, and is not relied on as one — the server refuses regardless
   * of what this renders.
   */
  const { user } = useAuth();
  const canRefund = holds(user, "orders.refund");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await listStaffOrders({
        status: status || undefined,
        paymentStatus: payment && payment !== "CASH_DUE" ? payment : undefined,
        cashDue: payment === "CASH_DUE" || undefined,
        search: search.trim() || undefined,
      });
      setOrders(page.results);
      setError("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load orders.");
    } finally {
      setLoading(false);
    }
  }, [status, payment, search]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 300);
    return () => clearTimeout(timer);
  }, [load]);

  async function advance(order: StaffOrder, next: string) {
    setMessage("");
    try {
      await setOrderStatus(order.order_number, next);
      setMessage(`${order.order_number} is now ${next.replace(/_/g, " ").toLowerCase()}.`);
      void load();
    } catch (caught) {
      // The server owns the state machine, so its refusal is the explanation.
      setError(caught instanceof ApiError ? caught.message : "Could not update that order.");
    }
  }

  async function collect(order: StaffOrder) {
    setCollectBusy(true);
    setMessage("");
    try {
      await recordCash(order.order_number, order.grand_total);
      setMessage(`${order.order_number} is paid: ${formatPrice(order.grand_total)} cash recorded.`);
      void load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not record that cash.");
    } finally {
      setCollectBusy(false);
      setCollecting(null);
    }
  }

  return (
    <DataScreen
      title="Orders"
      description="Everything customers have placed, newest first."
      loading={loading}
      error={error}
      message={message}
      empty={orders.length === 0}
      emptyMessage="No orders match that."
      toolbar={
        <>
          <div className="w-72 max-w-full">
            <Input
              type="search"
              icon={Search}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Order number, e.g. KF-20260915-00042"
              aria-label="Search orders"
              className="text-small"
            />
          </div>
          <div className="min-w-44">
            <Select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              aria-label="Filter by status"
              className="text-small"
            >
              <option value="">All statuses</option>
              {STATUSES.map((value) => (
                <option key={value} value={value}>
                  {statusLabel(value)}
                </option>
              ))}
            </Select>
          </div>
          <div className="min-w-40">
            <Select
              value={payment}
              onChange={(event) => setPayment(event.target.value)}
              aria-label="Filter by payment"
              className="text-small"
            >
              {PAYMENT_FILTERS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void load()}>
            <RefreshCw aria-hidden className="h-4 w-4" /> Refresh
          </Button>
        </>
      }
    >
      <AdminTable
        label="Orders"
        rows={orders}
        rowKey={(order) => order.id}
        columns={[
          {
            key: "order",
            header: "Order",
            cell: (order) => (
              <>
                <Link
                  href={routing.site(`/orders/${order.order_number}`)}
                  className="inline-flex min-h-11 items-center font-code font-medium text-action hover:underline"
                >
                  {order.order_number}
                </Link>
                <div className="text-caption text-body">
                  {new Date(order.placed_at).toLocaleDateString("en-NG")}
                </div>
              </>
            ),
          },
          {
            // The list endpoint does not return the customer's email, and it
            // should not: this table is a queue, not a mailing list. Open the
            // order to see who placed it.
            key: "items",
            header: "Items",
            className: "text-body",
            cell: (order) => `${order.item_count} item${order.item_count === 1 ? "" : "s"}`,
          },
          {
            // Money is a decimal string from the API and is never turned into
            // a Number — Price takes the string as it came.
            key: "total",
            header: "Total",
            cell: (order) => <Price amount={order.grand_total} size="sm" />,
          },
          {
            key: "payment",
            header: "Payment",
            cell: (order) => (
              <>
                <StatusPill kind="payment" status={order.payment_status as PaymentStatus} />
                {order.payment_method === "COD" && (
                  <div className="mt-1 text-caption text-body">Cash on delivery</div>
                )}
              </>
            ),
          },
          {
            key: "status",
            header: "Status",
            cell: (order) => <StatusPill kind="order" status={order.status as OrderStatus} />,
          },
          {
            key: "move",
            header: "Move to",
            cell: (order) => (
              <div className="flex flex-wrap items-center justify-end gap-2 md:justify-start">
                <div className="min-w-36">
                  <Select
                    value=""
                    onChange={(event) => event.target.value && void advance(order, event.target.value)}
                    aria-label={`Change status of ${order.order_number}`}
                    className="text-small"
                  >
                    <option value="">Change…</option>
                    {STATUSES.filter((value) => value !== order.status).map((value) => (
                      <option key={value} value={value}>
                        {statusLabel(value)}
                      </option>
                    ))}
                  </Select>
                </div>
                {/* A packed order goes to a courier through this, or onto a
                    van through Delivery. The API refuses SHIPPED until a
                    shipment with a tracking number exists. */}
                {/* Cash that reached the farm some other way: paid at the
                    gate, or a driver who could not tick it (CD-5). */}
                {owesCash(order) && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setCollecting(order)}
                    aria-label={`Record cash received for ${order.order_number}`}
                  >
                    Record cash…
                  </Button>
                )}
                {order.status === "PACKED" && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setShipping(order)}
                    aria-label={`Ship ${order.order_number} by courier`}
                  >
                    Ship…
                  </Button>
                )}
              </div>
            ),
          },
          ...(canRefund
            ? [
                {
                  key: "refund",
                  header: "Refund",
                  align: "end" as const,
                  // Only for an order that has actually taken money. Offering
                  // it on an unpaid one invites a refusal that reads as a bug
                  // rather than as the obvious truth it is.
                  //
                  // Exact membership, not a pattern. This was written as
                  // `/paid|part/i.test(...)` and offered a refund on every
                  // order in the queue, because **"UNPAID" contains "paid"**.
                  // A substring test against a status enum is a trap wherever
                  // one value is a negation of another, and it fails in the
                  // expensive direction: the button appeared on seventeen
                  // orders that had never taken a naira.
                  cell: (order: StaffOrder) =>
                    REFUNDABLE.has(order.payment_status) ? (
                      <button
                        type="button"
                        onClick={() => setRefunding(order)}
                        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill px-4 text-small font-semibold text-tone-danger hover:bg-tone-danger-bg"
                      >
                        Refund…
                      </button>
                    ) : (
                      <span className="text-body">—</span>
                    ),
                },
              ]
            : []),
        ]}
      />

      <ConfirmDialog
        open={collecting !== null}
        title="Record cash received?"
        description={
          collecting &&
          `Record ${formatPrice(collecting.grand_total)} in cash for ${collecting.order_number}? The order becomes paid and its stock is taken. Only do this once the cash is in hand.`
        }
        confirmLabel={collecting ? `Record ${formatPrice(collecting.grand_total)}` : "Record"}
        busy={collectBusy}
        onConfirm={() => collecting && void collect(collecting)}
        onCancel={() => setCollecting(null)}
      />

      {shipping && (
        <ShipmentDialog
          order={shipping}
          onCancel={() => setShipping(null)}
          onDone={(text) => {
            setShipping(null);
            setMessage(text);
            void load();
          }}
        />
      )}

      {refunding && (
        <RefundDialog
          order={refunding}
          onCancel={() => setRefunding(null)}
          onDone={(text) => {
            setRefunding(null);
            setMessage(text);
            void load();
          }}
        />
      )}
    </DataScreen>
  );
}
