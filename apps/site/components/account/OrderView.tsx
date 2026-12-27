"use client";

/**
 * One order, as the customer area shows it (owner, 16 December 2026; designs
 * "Orders" and "An order on a phone"). Used by the order's own page and by
 * the panel beside the order list on a wide screen.
 *
 * In the design's order: the payment first (what is owed, what was taken,
 * and "Pay ₦X now" for an online payment that did not finish), then the six
 * steps from placed to delivered, what is in it, where it is going, and what
 * can be done with it. Everything the old order page did is kept: paying
 * again (PAY-1), cancelling behind a dialog that says whether a refund
 * follows (D-18) with focus returned to the heading (P8-C-11), ordering
 * again with what could not be added named (P8-C-10), the receipt and the
 * delivery's tracking link.
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Truck } from "lucide-react";
import { telHref } from "@kuyash/site-kit/lib/contact";

import { Button, ConfirmDialog, PILL_CLASSES, TONE_CLASSES, cx } from "@kuyash/ui";
import { ActionMessage, type Notice } from "@kuyash/ui/ActionMessage";
import { formatPrice } from "@kuyash/ui/utils";
import { ApiError } from "@kuyash/api/client";
import { cancelOrder, reorder, startPayment } from "@kuyash/api/orders";
import { guestEmailFor } from "@kuyash/api/guest-order";
import type { Cart, Order, OrderStatus } from "@kuyash/api/types";
import { useStoreConfig } from "@kuyash/site-kit/contact/StoreConfigContext";
import { useCartStore } from "@kuyash/site-kit/store/useCartStore";

import { BuyAgainButton } from "@/components/orders/BuyAgainButton";

import { useAccountArea } from "./AccountContext";
import { paymentFacts } from "./payment";
import { customerStage } from "./stages";
import { isWaitingForPayment } from "./waiting";

/** A payment the API will refund in full if the order is cancelled (`cancel_order`). */
const REFUNDED_ON_CANCEL = ["PAID", "PARTIALLY_REFUNDED", "REFUND_PENDING"];
const RECEIPT_STATUSES = ["PAID", "PARTIALLY_REFUNDED", "REFUND_PENDING", "REFUNDED"];

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: "PENDING", label: "Placed" },
  { status: "CONFIRMED", label: "Confirmed" },
  { status: "PROCESSING", label: "Being prepared" },
  { status: "PACKED", label: "Packed" },
  { status: "SHIPPED", label: "On the way" },
  { status: "DELIVERED", label: "Delivered" },
];

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" });
const DAY = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Africa/Lagos",
});
const WHEN = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Africa/Lagos",
});

/** How many of each product a basket holds. */
function quantities(cart: Pick<Cart, "items"> | null): Map<string, number> {
  return new Map((cart?.items ?? []).map((item) => [item.product_slug, item.quantity]));
}

/** The stage pill: "Waiting for payment" where that is the whole story. */
export function orderStage(order: Pick<Order, "status" | "payment_status"> & { payment_method?: Order["payment_method"] }) {
  if (isWaitingForPayment(order)) return { label: "Waiting for payment", tone: "warning" as const };
  return customerStage(order.status);
}

interface Props {
  order: Order;
  /** Ask for the order again (after paying turned out done, or a cancel). */
  reload: () => Promise<void>;
  signedIn: boolean;
  /** The order's own page, or the panel beside the list. */
  mode: "page" | "panel";
  /** Opened from checkout just after the order was placed (P8-C-3). */
  placed?: boolean;
  /** Opened from checkout when the order did not take the corrected details (A4 FE-12). */
  detailsKept?: boolean;
}

export function OrderView({ order, reload, signedIn, mode, placed = false, detailsKept = false }: Props) {
  const { refresh: refreshBadge } = useAccountArea();
  const loadCart = useCartStore((state) => state.load);
  const Heading = mode === "page" ? "h1" : "h2";
  const headingId = `order-${order.order_number}`;

  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [reordering, setReordering] = useState(false);
  const [reorderNotice, setReorderNotice] = useState<Notice | null>(null);

  // After a cancel the button that was pressed is gone; the heading takes
  // focus once the cancelled order is shown (P8-C-11).
  const focusHeadingNext = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!focusHeadingNext.current) return;
    focusHeadingNext.current = false;
    headingRef.current?.focus();
  }, [order]);

  const payment = paymentFacts(order);
  // The stage in the customer's words; "Waiting for payment" is the payment
  // block's to say here, not twice (design: "An order on a phone").
  const stage = customerStage(order.status);
  const total = formatPrice(order.grand_total);

  // When it comes: the date staff gave, or the store's usual days until then.
  const deliveryDays = useStoreConfig()?.delivery_days?.trim();
  const stillToCome =
    !["DELIVERED", "CANCELLED", "REFUNDED"].includes(order.status) && !isWaitingForPayment(order);
  const hasDate = order.shipments.some((shipment) => shipment.estimated_delivery);
  const sent = order.status === "SHIPPED" || order.status === "DELIVERED";

  /**
   * Each Paystack attempt has its own reference (PAY-1), so an unfinished
   * payment can be tried again. The API decides whether the order is still
   * payable; its refusal says what to do. `null`: an earlier attempt was paid
   * after all, so the order is asked for again and says so.
   */
  async function handlePay() {
    setPaying(true);
    setPayError("");
    try {
      const started = await startPayment(order.order_number, guestEmailFor(order.order_number));
      if (started) {
        window.location.href = started.authorization_url;
        return;
      }
      await reload();
      refreshBadge();
      setPaying(false);
    } catch (err) {
      setPayError(err instanceof ApiError ? err.message : "We could not start the payment. Please try again.");
      setPaying(false);
    }
  }

  async function handleCancel() {
    setBusy(true);
    setCancelError("");
    try {
      await cancelOrder(order.order_number);
      setConfirmingCancel(false);
      focusHeadingNext.current = true;
      await reload();
      refreshBadge();
    } catch (err) {
      setConfirmingCancel(false);
      setCancelError(err instanceof ApiError ? err.message : "Could not cancel the order. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  /**
   * Refill the basket from this order (P8-C-10). What was added is read from
   * the basket before and after, so a line the server skipped is named.
   */
  async function handleReorder() {
    setBusy(true);
    setReordering(true);
    setReorderNotice(null);
    try {
      await loadCart();
      const before = quantities(useCartStore.getState().cart);
      const after = quantities(await reorder(order.order_number));
      const short = order.items
        .filter((item) => (after.get(item.product_slug) ?? 0) - (before.get(item.product_slug) ?? 0) < item.quantity)
        .map((item) => item.product_name_snapshot);
      await loadCart();
      setReorderNotice({
        at: "reorder",
        tone: "success",
        text: short.length
          ? `Added to your cart, except ${short.join(", ")}: not enough in stock, or no longer sold.`
          : "Added to your cart.",
      });
    } catch (err) {
      setReorderNotice({
        at: "reorder",
        tone: "danger",
        text: err instanceof ApiError ? err.message : "Could not add these to your cart. Please try again.",
      });
    } finally {
      setBusy(false);
      setReordering(false);
    }
  }

  const stopped = order.status === "CANCELLED" || order.status === "REFUNDED";
  const at = STEPS.findIndex((step) => step.status === order.status);
  const reached = (status: OrderStatus) =>
    order.status_events.filter((event) => event.to_status === status).at(-1)?.created_at ??
    (status === "PENDING" ? order.placed_at : undefined);
  const address = order.shipping_address;

  return (
    <section
      aria-labelledby={headingId}
      className={cx(
        "flex flex-col gap-5",
        mode === "panel" && "rounded-card border border-border bg-white p-6",
      )}
    >
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Heading
            id={headingId}
            ref={headingRef}
            tabIndex={-1}
            className={cx(
              "font-code font-semibold text-ink focus:outline-none",
              mode === "page" ? "text-h3" : "text-h4",
            )}
          >
            {order.order_number}
          </Heading>
          <span className={cx(PILL_CLASSES, TONE_CLASSES[stage.tone])}>{stage.label}</span>
        </div>
        <p className="mt-1 text-small text-body">Placed on {DATE.format(new Date(order.placed_at))}.</p>
      </div>

      {/* Straight from checkout (P8-C-3): thank them, name the email, say what comes next. */}
      {placed && (
        <section
          role="status"
          aria-labelledby="order-placed-heading"
          className="flex items-start gap-3 rounded-card bg-tone-success-bg p-5 text-tone-success"
        >
          <CheckCircle2 className="mt-1 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <h2 id="order-placed-heading" className="mb-1 text-base font-semibold text-ink">
              Thank you, your order is placed
            </h2>
            <p className="text-small text-ink">
              We have sent a confirmation to <span className="font-semibold">{order.email}</span>. The farm prepares
              your order next, and we will email you when it leaves the farm.
            </p>
          </div>
        </section>
      )}

      {/* A cancelled order goes nowhere, and says so itself. */}
      {detailsKept && !stopped && (
        <section
          role="status"
          aria-labelledby="order-kept-heading"
          className="flex items-start gap-3 rounded-card bg-tone-warning-bg p-5 text-tone-warning"
        >
          <AlertCircle className="mt-1 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <h2 id="order-kept-heading" className="mb-1 text-base font-semibold text-ink">
              This order was already placed
            </h2>
            <p className="text-small text-ink">
              Your latest changes did not change it. It still goes to{" "}
              <span className="font-semibold">
                {[address.street, address.city, address.state].filter(Boolean).join(", ")}
              </span>
              . If that is wrong,{" "}
              <Link href="/contact" className="font-semibold underline underline-offset-4">
                contact us
              </Link>{" "}
              as soon as you can.
            </p>
          </div>
        </section>
      )}

      <section
        aria-labelledby={`${headingId}-payment`}
        className={cx(
          "flex flex-col gap-2.5 rounded-card border p-4",
          payment.canPay ? "border-tone-warning-bg bg-tone-warning-bg/50" : "border-border bg-canvas",
        )}
      >
        <div className="flex flex-wrap items-center gap-2">
          <h2 id={`${headingId}-payment`} className="text-base font-bold text-ink">
            Payment
          </h2>
          <span className={cx(PILL_CLASSES, TONE_CLASSES[payment.tone])}>{payment.pill}</span>
          <span className="text-small text-body">{payment.method}</span>
        </div>
        <p className="text-small text-ink">{payment.sentence}</p>
        {payment.canPay && (
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <Button onClick={() => void handlePay()} loading={paying} className="max-sm:w-full">
              {paying ? "Opening Paystack" : `Pay ${total} now`}
            </Button>
            <p aria-live="polite" className="text-small text-body">
              {paying ? "Stay on this page; Paystack opens in a moment." : "Card, bank transfer or USSD."}
            </p>
          </div>
        )}
        {payError && (
          <p role="alert" className="rounded-input bg-tone-danger-bg px-3 py-2 text-small text-tone-danger">
            {payError}
          </p>
        )}
      </section>

      {stopped ? (
        <p className="rounded-card bg-canvas px-4 py-3.5 text-small text-body">
          {order.status === "REFUNDED"
            ? "We refunded this order. The money goes back the way you paid."
            : REFUNDED_ON_CANCEL.includes(order.payment_status) || order.payment_status === "REFUNDED"
              ? "This order was cancelled. Your payment goes back the way you paid."
              : "This order was cancelled. Nothing was charged."}
        </p>
      ) : (
        <ol aria-label="Progress" className="flex flex-col">
          {STEPS.map((step, index) => {
            const done = index < at;
            const current = index === at;
            const time = index <= at ? reached(step.status) : undefined;
            return (
              <li key={step.status} aria-current={current ? "step" : undefined} className="flex min-h-11 gap-3.5">
                <span className="flex flex-col items-center" aria-hidden>
                  <span
                    className={cx(
                      "h-3.5 w-3.5 shrink-0 rounded-pill border-2",
                      index <= at ? "border-action" : "border-brand-border",
                      done ? "bg-action" : "bg-white",
                    )}
                  />
                  {index < STEPS.length - 1 && (
                    <span className={cx("w-0.5 flex-1", done ? "bg-action" : "bg-border")} />
                  )}
                </span>
                <span className="-mt-0.5 flex flex-col pb-2">
                  <span className={cx("text-small", current ? "font-bold text-ink" : index < at ? "text-ink" : "text-body")}>
                    {step.label}
                  </span>
                  {time && <span className="text-caption text-body">{WHEN.format(new Date(time))}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {order.shipments.map((shipment, index) => (
        <div key={index} className="flex items-start gap-3 rounded-card bg-tone-info-bg p-4">
          <Truck className="mt-0.5 h-5 w-5 shrink-0 text-tone-info" aria-hidden />
          <div className="text-small">
            <p className="font-medium text-tone-info">
              {shipment.driver_name ? (
                `On our own van, with ${shipment.driver_name}`
              ) : (
                <>
                  {shipment.carrier}, <span className="font-code">{shipment.tracking_number}</span>
                </>
              )}
            </p>
            {stillToCome && shipment.estimated_delivery && (
              <p className="mt-1 text-tone-info">Expected {DAY.format(new Date(shipment.estimated_delivery))}</p>
            )}
            {stillToCome && shipment.driver_phone && (
              <a
                href={telHref(shipment.driver_phone) ?? undefined}
                className="inline-flex min-h-11 items-center text-tone-info underline"
              >
                Call {shipment.driver_phone}
              </a>
            )}
            {shipment.tracking_url && (
              <a
                href={shipment.tracking_url}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex min-h-11 items-center text-tone-info underline"
              >
                Track this delivery
              </a>
            )}
          </div>
        </div>
      ))}

      {stillToCome && !hasDate && deliveryDays && (
        <p className="text-small text-body">Usual delivery days: {deliveryDays}</p>
      )}

      <section aria-labelledby={`${headingId}-items`} className="border-t border-border pt-4">
        <h2 id={`${headingId}-items`} className="mb-2 text-base font-bold text-ink">
          What is in it
        </h2>
        <ul className="flex flex-col gap-2">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4 text-small">
              <span className="min-w-0 text-ink">
                {item.quantity} × {item.product_name_snapshot}
                <span className="block text-caption text-body">
                  {formatPrice(item.unit_price)} {item.unit_snapshot}
                </span>
              </span>
              <span className="shrink-0 font-semibold text-ink">{formatPrice(item.line_total)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 flex flex-col gap-1.5 border-t border-border pt-3 text-small">
          <div className="flex justify-between">
            <dt className="text-body">Subtotal</dt>
            <dd className="text-ink">{formatPrice(order.subtotal)}</dd>
          </div>
          {Number(order.discount_total) > 0 && (
            <div className="flex justify-between">
              <dt className="text-body">Discount</dt>
              <dd className="text-ink">−{formatPrice(order.discount_total)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-body">Delivery</dt>
            {/* "Free", as checkout says it, not "₦0.00" (P8-D-4). */}
            <dd className="text-ink">{Number(order.shipping_total) === 0 ? "Free" : formatPrice(order.shipping_total)}</dd>
          </div>
          {/* A VAT line at 0% is noise in the most important box (D-26). */}
          {Number(order.tax_total) > 0 && (
            <div className="flex justify-between">
              <dt className="text-body">VAT</dt>
              <dd className="text-ink">{formatPrice(order.tax_total)}</dd>
            </div>
          )}
          <div className="flex justify-between text-base font-bold text-ink">
            <dt>Total</dt>
            <dd>{total}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby={`${headingId}-address`}>
        <h2 id={`${headingId}-address`} className="mb-1 text-base font-bold text-ink">
          Delivering to
        </h2>
        <address className="text-small text-body not-italic">
          {[address.recipient_name, address.street, [address.city, address.state].filter(Boolean).join(", "), address.phone]
            .filter(Boolean)
            .map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
        </address>
      </section>

      {cancelError && (
        <p role="alert" className="rounded-input bg-tone-danger-bg px-3 py-2 text-small text-tone-danger">
          {cancelError}
        </p>
      )}

      {/* The terms' own promise, where somebody with a bad delivery will look. */}
      {sent && (
        <p className="text-small text-body">
          Please check your order when it arrives. If something is damaged or wrong, tell us within 24 hours and we
          will replace or refund it.
        </p>
      )}

      <div className="flex flex-wrap gap-2.5">
        {/* One way to fill the cart again (owner, 26 December 2026). Reordering
            needs an account (the API answers a guest 401); a guest's cart is
            filled line by line. */}
        {signedIn ? (
          <Button onClick={() => void handleReorder()} loading={reordering} disabled={busy}>
            Order these again
          </Button>
        ) : (
          <BuyAgainButton
            items={order.items.map((item) => ({
              product_slug: item.product_slug,
              product_name: item.product_name_snapshot,
              quantity: item.quantity,
            }))}
          />
        )}
        <Button variant="secondary" href={`/orders/${order.order_number}/receipt`}>
          {RECEIPT_STATUSES.includes(order.payment_status) ? "Print receipt" : "Print order summary"}
        </Button>
        <Button variant="secondary" href={`/contact?order=${order.order_number}`}>
          {sent ? "Report a problem" : "Get help with this order"}
        </Button>
        {signedIn && order.is_cancellable && (
          <Button variant="quiet" onClick={() => setConfirmingCancel(true)} disabled={busy}>
            Cancel order
          </Button>
        )}
      </div>
      <ActionMessage notice={reorderNotice} at="reorder" />
      {mode === "panel" && (
        <Link href={`/orders/${order.order_number}`} className="inline-flex min-h-11 items-center text-small font-semibold text-label hover:underline">
          Open this order on its own page
        </Link>
      )}

      <ConfirmDialog
        open={confirmingCancel}
        title="Cancel this order?"
        description={
          REFUNDED_ON_CANCEL.includes(order.payment_status)
            ? "Your payment will be refunded in full to the card or account you paid with. Refunds can take a few working days to arrive."
            : "You have not been charged for it. The items go back on sale."
        }
        confirmLabel="Yes, cancel order"
        cancelLabel="Keep order"
        destructive
        busy={busy}
        onConfirm={() => void handleCancel()}
        onCancel={() => setConfirmingCancel(false)}
      />
    </section>
  );
}
