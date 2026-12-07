"use client";

/**
 * Order detail and timeline.
 *
 * The timeline is built from `status_events` the server recorded as staff
 * moved the order along. The prototype rendered a four-step timeline where
 * three steps had empty dates and nothing ever advanced them (audit §3.8).
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, Truck } from "lucide-react";

import { ApiError } from "@/lib/api/client";
import { cancelOrder, getGuestOrder, getOrder, reorder, startPayment } from "@/lib/api/orders";
import { guestEmailFor } from "@/lib/api/guest-order";
import { useAuth } from "@/lib/context/AuthContext";
import { useCartStore } from "@/lib/store/useCartStore";
import type { Order } from "@/lib/api/types";
import { BuyAgainButton } from "@/components/orders/BuyAgainButton";
import { formatPrice } from "@/lib/utils";

export default function OrderDetailClient({ orderNumber }: { orderNumber: string }) {
  const { isLoading: authLoading } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");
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
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 403
          ? "This order belongs to another account. Sign in with the email it was placed under."
          : "We couldn't load that order.",
      );
    } finally {
      setLoading(false);
    }
  }, [orderNumber]);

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

  async function handleCancel() {
    // A paid order is refunded in full when it is cancelled (API cancel_order).
    const paid = ["PAID", "PARTIALLY_REFUNDED", "REFUND_PENDING"].includes(order?.payment_status ?? "");
    const message = paid
      ? "Cancel this order? Your payment will be refunded in full to the card or account you paid with. Refunds can take a few working days to arrive."
      : "Cancel this order? You have not been charged for it.";
    if (!confirm(message)) return;
    setBusy(true);
    try {
      await cancelOrder(orderNumber);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not cancel the order.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReorder() {
    setBusy(true);
    try {
      await reorder(orderNumber);
      await loadCart();
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <>
        <main className="flex min-h-screen items-center justify-center bg-gray-50">
          <Loader2 className="h-6 w-6 animate-spin text-gray-500" />
        </main>
      </>
    );
  }

  if (error || !order) {
    return (
      <>
        <main className="min-h-screen bg-gray-50 pt-24 pb-16">
          <div className="mx-auto max-w-2xl px-4 text-center">
            <p role="alert" className="mb-6 text-gray-700">{error}</p>
            <Link href="/orders" className="rounded-full bg-primary px-6 py-3 font-semibold text-white">
              Back to my orders
            </Link>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <main className="min-h-screen bg-gray-50 pt-24 pb-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{order.order_number}</h1>
              <p className="text-sm text-gray-500">
                Placed {new Date(order.placed_at).toLocaleString("en-NG")}
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold text-gray-900">{formatPrice(order.grand_total)}</p>
              <p className="text-sm text-gray-500">
                {order.status.toLowerCase()} · {order.payment_status.toLowerCase()}
              </p>
            </div>
          </div>

          <section className="mb-6 rounded-2xl bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-gray-900">Progress</h2>
            <ol className="space-y-3">
              {order.status_events.map((event, index) => (
                <li key={`${event.to_status}-${index}`} className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
                  <div>
                    <p className="text-sm font-medium capitalize text-gray-900">
                      {event.to_status.toLowerCase()}
                    </p>
                    <p className="text-xs text-gray-500">
                      {new Date(event.created_at).toLocaleString("en-NG")}
                      {event.note ? ` · ${event.note}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            {order.shipments.map((shipment, index) => (
              <div key={index} className="mt-4 flex items-start gap-3 rounded-lg bg-purple-50 p-4">
                <Truck className="mt-0.5 h-5 w-5 shrink-0 text-purple-700" />
                <div className="text-sm">
                  <p className="font-medium text-purple-900">
                    {shipment.carrier} · {shipment.tracking_number}
                  </p>
                  {shipment.tracking_url && (
                    <a href={shipment.tracking_url} target="_blank" rel="noreferrer noopener" className="text-purple-700 underline">
                      Track this delivery
                    </a>
                  )}
                </div>
              </div>
            ))}
          </section>

          <section className="mb-6 rounded-2xl bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-gray-900">Items</h2>
            <ul className="divide-y">
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-4 py-3">
                  <div>
                    <p className="font-medium text-gray-900">{item.product_name_snapshot}</p>
                    <p className="text-sm text-gray-500">
                      {item.quantity} × {formatPrice(item.unit_price)} {item.unit_snapshot}
                    </p>
                  </div>
                  <p className="font-semibold">{formatPrice(item.line_total)}</p>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2 border-t pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-gray-600">Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-gray-600">Delivery</dt><dd>{formatPrice(order.shipping_total)}</dd></div>
              <div className="flex justify-between"><dt className="text-gray-600">VAT</dt><dd>{formatPrice(order.tax_total)}</dd></div>
              <div className="flex justify-between border-t pt-2 text-base font-bold"><dt>Total</dt><dd>{formatPrice(order.grand_total)}</dd></div>
            </dl>
          </section>

          {/*
            The highest-value retention control in the shop. Placed directly
            under the items, which is where somebody looking at a past order is
            already reading — not in the row of secondary actions below.
          */}
          {/*
            Only a card payment that did not complete leaves an order
            pending and unpaid: the API confirms a cash-on-delivery order at
            checkout, and it is paid on handover. Each attempt has its own
            Paystack reference (PAY-1), so this one can be paid again.
          */}
          {order.status === "PENDING" && order.payment_status === "UNPAID" && (
            <section className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-6">
              <h2 className="mb-1 font-serif text-lg font-bold text-ink">Not paid yet</h2>
              <p className="mb-4 text-sm text-gray-700">
                Your card payment did not go through. You can pay securely with Paystack now.
              </p>
              {payError && (
                <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
                  {payError}
                </p>
              )}
              <button type="button" onClick={() => void handlePay()} disabled={paying}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-2.5 font-semibold text-white hover:bg-secondary disabled:opacity-60">
                {paying && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                Pay online now
              </button>
            </section>
          )}

          <section className="mb-6 rounded-2xl bg-mist p-6">
            <h2 className="mb-1 font-serif text-lg font-bold text-ink">Need these again?</h2>
            <p className="mb-4 text-sm text-gray-600">
              Add every item from this order back to your basket.
            </p>
            <BuyAgainButton
              items={order.items.map((item) => ({
                product_slug: item.product_slug,
                product_name: item.product_name_snapshot,
                quantity: item.quantity,
              }))}
            />
          </section>

          <div className="flex flex-wrap gap-4">
            {order.is_cancellable && (
              <button type="button" onClick={handleCancel} disabled={busy}
                className="rounded-lg border border-red-300 px-6 py-2.5 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">
                Cancel order
              </button>
            )}
            <button type="button" onClick={handleReorder} disabled={busy}
              className="rounded-lg bg-primary px-6 py-2.5 font-semibold text-white hover:bg-secondary disabled:opacity-60">
              Order these again
            </button>
            <Link href={`/orders/${order.order_number}/receipt`}
              className="rounded-lg border border-primary px-6 py-2.5 font-semibold text-primary hover:bg-primary/5">
              {["PAID", "PARTIALLY_REFUNDED", "REFUND_PENDING", "REFUNDED"].includes(order.payment_status)
                ? "Print receipt"
                : "Print order summary"}
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
