"use client";

/**
 * Order detail and timeline.
 *
 * The timeline is built from `status_events` the server recorded as staff
 * moved the order along. The prototype rendered a four-step timeline where
 * three steps had empty dates and nothing ever advanced them (audit §3.8).
 *
 * Cancelling asks first in the in-app ConfirmDialog (D-18), which says
 * whether the customer will be refunded; it used the browser's `confirm()`.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, Truck } from "lucide-react";

import {
  Breadcrumb,
  Button,
  Card,
  ConfirmDialog,
  Field,
  Input,
  Price,
  StatusPill,
  statusLabel,
} from "@kuyash/ui";

import { ApiError } from "@kuyash/api/client";
import { ActionMessage, type Notice } from "@kuyash/ui/ActionMessage";
import { cancelOrder, getGuestOrder, getOrder, reorder, startPayment } from "@kuyash/api/orders";
import { guestEmailFor, rememberGuestOrder } from "@kuyash/api/guest-order";
import { useAuth } from "@kuyash/auth/AuthContext";
import { useCartStore } from "@kuyash/site-kit/store/useCartStore";
import type { Cart, Order } from "@kuyash/api/types";
import { BuyAgainButton } from "@/components/orders/BuyAgainButton";
import { formatPrice } from "@kuyash/ui/utils";

/** How many of each product a basket holds. */
function quantities(cart: Pick<Cart, "items"> | null): Map<string, number> {
  return new Map((cart?.items ?? []).map((item) => [item.product_slug, item.quantity]));
}

/** A payment the API will refund in full if the order is cancelled (`cancel_order`). */
const REFUNDED_ON_CANCEL = ["PAID", "PARTIALLY_REFUNDED", "REFUND_PENDING"];

export default function OrderDetailClient({
  orderNumber,
  placed = false,
}: {
  orderNumber: string;
  /** Opened from checkout just after the order was placed (P8-C-3). */
  placed?: boolean;
}) {
  const { isLoading: authLoading, isAuthenticated } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // A guest who opens the link from their email in a new tab: no session and
  // no remembered email. They are asked for the email instead of being told to
  // sign in to an account they do not have.
  const [needsEmail, setNeedsEmail] = useState(false);
  const [lookupEmail, setLookupEmail] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelError, setCancelError] = useState("");
  /**
   * Set once a cancel succeeds. "Cancel order" leaves the page with it, so
   * focus would fall to the body and a keyboard or screen-reader user would
   * start again from the top (P8-C-11); the order's heading takes it instead,
   * once the cancelled order is shown. In an effect, so it runs after the
   * dialog has handed focus back.
   */
  const focusHeadingNext = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [reordering, setReordering] = useState(false);
  /** What "Order these again" did, shown beside it (P8-C-10). */
  const [reorderNotice, setReorderNotice] = useState<Notice | null>(null);
  const loadCart = useCartStore((state) => state.load);

  const load = useCallback(async () => {
    try {
      // A guest who just checked out has no session. The API will still show
      // them the order if they supply the email it was placed with, which we
      // held on to at checkout — otherwise they get a 403 for their own
      // receipt, seconds after paying for it.
      const asGuest = guestEmailFor(orderNumber);
      setOrder(asGuest ? await getGuestOrder(orderNumber, asGuest) : await getOrder(orderNumber));
      setError(null);
      setNeedsEmail(false);
    } catch (err) {
      const forbidden = err instanceof ApiError && err.status === 403;
      if (forbidden && !isAuthenticated) {
        setNeedsEmail(true);
        setError(null);
      } else {
        setError(
          forbidden
            ? "This order belongs to another account. Sign in with the email it was placed under."
            : "We couldn't load that order.",
        );
      }
    } finally {
      setLoading(false);
    }
  }, [orderNumber, isAuthenticated]);

  async function handleLookup(event: React.FormEvent) {
    event.preventDefault();
    const email = lookupEmail.trim().toLowerCase();
    if (!email) return;
    setLookingUp(true);
    setLookupError("");
    try {
      setOrder(await getGuestOrder(orderNumber, email));
      // For this tab, so "Pay online now" works from here too.
      rememberGuestOrder(orderNumber, email);
      setNeedsEmail(false);
    } catch (err) {
      setLookupError(
        err instanceof ApiError && (err.status === 403 || err.status === 404)
          ? `There is no order ${orderNumber} placed with that email. Check the address the confirmation was sent to.`
          : "We couldn't look that order up. Please try again.",
      );
    } finally {
      setLookingUp(false);
    }
  }

  useEffect(() => {
    // Wait for the session check. A fresh page load is anonymous until the
    // session is restored, and anonymously the API answers 403 for a
    // signed-in customer's own order.
    if (authLoading) return;
    void load();
  }, [authLoading, load]);

  /**
   * Pay again (Phase 4 task 5). Since PAY-1 each Paystack attempt has its own
   * reference, so a declined or abandoned payment no longer locks the order
   * out of Paystack. The API decides whether the order is still payable; a
   * 409 (stock hold lapsed, cancelled) says what to do, shown beside the
   * button so the order stays on screen. `null` means an earlier attempt was
   * paid after all: reload and let the order say so.
   */
  async function handlePay() {
    setPaying(true);
    setPayError("");
    try {
      const payment = await startPayment(orderNumber, guestEmailFor(orderNumber));
      if (payment) {
        window.location.href = payment.authorization_url;
        return;
      }
      await load();
    } catch (err) {
      setPayError(err instanceof ApiError ? err.message : "We couldn't start the payment. Please try again.");
    } finally {
      setPaying(false);
    }
  }

  useEffect(() => {
    if (!focusHeadingNext.current) return;
    focusHeadingNext.current = false;
    headingRef.current?.focus();
  }, [order]);

  async function handleCancel() {
    setBusy(true);
    setCancelError("");
    try {
      await cancelOrder(orderNumber);
      setConfirmingCancel(false);
      focusHeadingNext.current = true;
      await load();
    } catch (err) {
      // Shown beside the actions, so the order stays on screen.
      setConfirmingCancel(false);
      setCancelError(err instanceof ApiError ? err.message : "Could not cancel the order. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  /**
   * Refill the basket from this order (P8-C-10). It used to say nothing, so a
   * refusal, or a line the server skipped, looked like a button that did
   * nothing. The client keeps only the response's data, not the server's
   * message, so what was added is read from the basket before and after.
   */
  async function handleReorder() {
    if (!order) return;
    setBusy(true);
    setReordering(true);
    setReorderNotice(null);
    try {
      await loadCart();
      const before = quantities(useCartStore.getState().cart);
      const after = quantities(await reorder(orderNumber));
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

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-cream">
        <div role="status">
          <Loader2 className="h-6 w-6 animate-spin text-body" aria-hidden />
          <span className="sr-only">Loading order {orderNumber}</span>
        </div>
      </main>
    );
  }

  if (needsEmail && !order) {
    return (
      <main className="min-h-screen bg-cream pb-section pt-28">
        <div className="mx-auto max-w-md px-4">
          <h1 className="mb-2 font-serif text-h3 font-bold text-ink">Order {orderNumber}</h1>
          <p className="mb-6 text-base text-body">
            To see this order, enter the email address you ordered with. Have an account?{" "}
            <Link
              href={`/login?next=/orders/${orderNumber}`}
              className="font-semibold text-label underline-offset-4 hover:underline"
            >
              Sign in
            </Link>{" "}
            instead.
          </p>
          <form onSubmit={(event) => void handleLookup(event)} className="space-y-4">
            <Field label="The email you ordered with" id="order-email" error={lookupError || undefined}>
              <Input
                type="email"
                required
                autoComplete="email"
                value={lookupEmail}
                onChange={(event) => setLookupEmail(event.target.value)}
              />
            </Field>
            <Button type="submit" loading={lookingUp}>
              Show my order
            </Button>
          </form>
        </div>
      </main>
    );
  }

  if (error || !order) {
    return (
      <main className="min-h-screen bg-cream pb-section pt-28">
        <div className="mx-auto max-w-2xl px-4 text-center">
          <h1 className="mb-4 font-serif text-h3 font-bold text-ink">Order {orderNumber}</h1>
          <p role="alert" className="mb-6 text-base text-body">
            {error}
          </p>
          <Button href="/orders">Back to order history</Button>
        </div>
      </main>
    );
  }

  const paid = REFUNDED_ON_CANCEL.includes(order.payment_status);

  return (
    <main className="min-h-screen bg-cream pb-section pt-28">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        {/* A guest has no order history to go back to. */}
        {isAuthenticated && (
          <Breadcrumb
            className="mb-4"
            items={[{ label: "Order history", href: "/orders" }, { label: `Order ${order.order_number}` }]}
          />
        )}

        {/*
          Straight from checkout (P8-C-3): a cash-on-delivery order lands
          here, and the plain order page thanked no one and said nothing of
          the email or of what comes next. The API emails the confirmation
          when the order is placed.
        */}
        {placed && (
          <section
            role="status"
            aria-labelledby="order-placed-heading"
            className="mb-8 flex items-start gap-3 rounded-card bg-tone-success-bg p-6 text-tone-success"
          >
            <CheckCircle2 className="mt-1 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <h2 id="order-placed-heading" className="mb-1 text-h4 font-semibold text-ink">
                Thank you, your order is placed
              </h2>
              <p className="text-base text-ink">
                We have sent a confirmation to <span className="font-semibold">{order.email}</span>. The farm
                prepares your order next, and we will email you when it leaves the farm.
              </p>
            </div>
          </section>
        )}

        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow mb-2 text-label">Order</p>
            <h1 ref={headingRef} tabIndex={-1} className="font-code text-h3 font-semibold text-ink focus:outline-none">
              {order.order_number}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-small text-body">
              <StatusPill kind="order" status={order.status} /> · <StatusPill kind="payment" status={order.payment_status} />
            </p>
            <p className="mt-2 text-small text-body">Placed {new Date(order.placed_at).toLocaleString("en-NG")}</p>
          </div>
          <Price amount={order.grand_total} size="lg" />
        </div>

        <section className="mb-6">
          <Card className="p-6">
            <h2 className="mb-4 text-h4 font-semibold text-ink">Progress</h2>
            <ol className="space-y-3">
              {order.status_events.map((event, index) => (
                <li key={`${event.to_status}-${index}`} className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-tone-success" aria-hidden />
                  <div>
                    <p className="text-small font-medium text-ink">{statusLabel(event.to_status)}</p>
                    <p className="text-caption text-body">
                      {new Date(event.created_at).toLocaleString("en-NG")}
                      {event.note ? ` · ${event.note}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            {order.shipments.map((shipment, index) => (
              <div key={index} className="mt-4 flex items-start gap-3 rounded-card bg-tone-info-bg p-4">
                <Truck className="mt-0.5 h-5 w-5 shrink-0 text-tone-info" aria-hidden />
                <div className="text-small">
                  <p className="font-medium text-tone-info">
                    {shipment.carrier} · <span className="font-code">{shipment.tracking_number}</span>
                  </p>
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
          </Card>
        </section>

        <section className="mb-6">
          <Card className="p-6">
            <h2 className="mb-4 text-h4 font-semibold text-ink">Items</h2>
            <ul className="divide-y divide-border">
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-4 py-3">
                  <div>
                    <p className="text-base font-medium text-ink">{item.product_name_snapshot}</p>
                    <p className="text-small text-body">
                      {item.quantity} × {formatPrice(item.unit_price)} {item.unit_snapshot}
                    </p>
                  </div>
                  <p className="text-base font-semibold text-ink">{formatPrice(item.line_total)}</p>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2 border-t border-border pt-4 text-small">
              <div className="flex justify-between">
                <dt className="text-body">Subtotal</dt>
                <dd className="text-ink">{formatPrice(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-body">Delivery</dt>
                {/* "Free", as checkout says it, not "₦0.00" (P8-D-4). */}
                <dd className="text-ink">
                  {Number(order.shipping_total) === 0 ? "Free" : formatPrice(order.shipping_total)}
                </dd>
              </div>
              {/* A VAT line at 0% is noise in the most important box (D-26). */}
              {Number(order.tax_total) > 0 && (
                <div className="flex justify-between">
                  <dt className="text-body">VAT</dt>
                  <dd className="text-ink">{formatPrice(order.tax_total)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-border pt-2 text-base font-semibold text-ink">
                <dt>Total</dt>
                <dd>{formatPrice(order.grand_total)}</dd>
              </div>
            </dl>
          </Card>
        </section>

        {/*
          Where it is going and how it is paid (P8-C-4). The API returns both;
          the page showed neither, so a cash customer was never told here what
          is due on arrival.
        */}
        <section aria-labelledby="delivery-payment-heading" className="mb-6">
          <Card className="p-6">
            <h2 id="delivery-payment-heading" className="mb-4 text-h4 font-semibold text-ink">
              Delivery and payment
            </h2>
            <dl className="grid gap-6 text-base sm:grid-cols-2">
              <div>
                <dt className="mb-1 text-small text-body">Delivering to</dt>
                <dd className="text-ink">
                  <address className="not-italic">
                    {order.shipping_address.recipient_name}
                    <br />
                    {order.shipping_address.street}
                    <br />
                    {[order.shipping_address.city, order.shipping_address.state].filter(Boolean).join(", ")}
                    <br />
                    {order.shipping_address.phone}
                  </address>
                </dd>
              </div>
              <div>
                <dt className="mb-1 text-small text-body">Payment</dt>
                <dd className="text-ink">
                  {order.payment_method === "COD" ? "Cash on delivery" : "Card, through Paystack"}
                  {order.payment_method === "COD" && order.payment_status === "UNPAID" && (
                    <p className="mt-1 text-small text-body">
                      Pay <span className="font-semibold text-ink">{formatPrice(order.grand_total)}</span> in cash when it
                      arrives.
                    </p>
                  )}
                </dd>
              </div>
            </dl>
          </Card>
        </section>

        {/*
          Only a card payment that did not complete leaves an order
          pending and unpaid: the API confirms a cash-on-delivery order at
          checkout, and it is paid on handover. Each attempt has its own
          Paystack reference (PAY-1), so this one can be paid again.
        */}
        {order.status === "PENDING" && order.payment_status === "UNPAID" && (
          <section className="mb-6 rounded-card border border-tone-warning bg-tone-warning-bg p-6">
            <h2 className="mb-1 text-h4 font-semibold text-ink">Not paid yet</h2>
            <p className="mb-4 text-base text-ink">
              Your card payment did not go through. You can pay securely with Paystack now.
            </p>
            {payError && (
              <p role="alert" className="mb-4 rounded-card bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
                {payError}
              </p>
            )}
            <Button onClick={() => void handlePay()} loading={paying}>
              Pay online now
            </Button>
          </section>
        )}

        {/*
          The highest-value retention control in the shop. Placed directly
          under the items, which is where somebody looking at a past order is
          already reading — not in the row of secondary actions below.
        */}
        <section className="mb-6">
          <Card surface="cream" className="p-6">
            <h2 className="mb-1 text-h4 font-semibold text-ink">Need these again?</h2>
            <p className="mb-4 text-base text-body">Add every item from this order back to your cart.</p>
            <BuyAgainButton
              items={order.items.map((item) => ({
                product_slug: item.product_slug,
                product_name: item.product_name_snapshot,
                quantity: item.quantity,
              }))}
            />
          </Card>
        </section>

        {cancelError && (
          <p role="alert" className="mb-4 rounded-card bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
            {cancelError}
          </p>
        )}

        <div className="flex flex-wrap gap-4">
          {/* Cancelling and reordering need an account (the API answers a
              guest 401). A guest can still refill the cart above. */}
          {isAuthenticated && order.is_cancellable && (
            <Button variant="secondary" onClick={() => setConfirmingCancel(true)} disabled={busy}>
              Cancel order
            </Button>
          )}
          {isAuthenticated && (
            <Button onClick={() => void handleReorder()} loading={reordering} disabled={busy}>
              Order these again
            </Button>
          )}
          <Button variant="secondary" href={`/orders/${order.order_number}/receipt`}>
            {["PAID", "PARTIALLY_REFUNDED", "REFUND_PENDING", "REFUNDED"].includes(order.payment_status)
              ? "Print receipt"
              : "Print order summary"}
          </Button>
        </div>
        <ActionMessage notice={reorderNotice} at="reorder" className="mt-4" />

        <ConfirmDialog
          open={confirmingCancel}
          title="Cancel this order?"
          description={
            paid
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
      </div>
    </main>
  );
}
