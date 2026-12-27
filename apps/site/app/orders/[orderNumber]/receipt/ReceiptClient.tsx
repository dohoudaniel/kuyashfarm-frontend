"use client";

/**
 * The receipt itself (F6). Everything on it comes from the API: the order as
 * it was placed (snapshots, not today's prices) and the shop's contact
 * details from the store settings.
 *
 * It is called a receipt only once the order is paid; before that it is an
 * order summary, because a receipt for money not received is false.
 *
 * TODO(HUMAN, Phase 3 report): a VAT invoice needs the company's RC number
 * and TIN, which are not in the system. Until the owner supplies them and
 * counsel confirms the wording, this page does not claim to be an invoice.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Printer } from "lucide-react";

import { Button, StatusPill } from "@kuyash/ui";

import { ApiError } from "@kuyash/api/client";
import { getStoreConfig } from "@kuyash/api/cart";
import { guestEmailFor } from "@kuyash/api/guest-order";
import { getGuestOrder, getOrder } from "@kuyash/api/orders";
import { useAuth } from "@kuyash/auth/AuthContext";
import type { Order, ShippingAddressInput, StoreConfig } from "@kuyash/api/types";
import { formatPrice } from "@kuyash/ui/utils";

const PAID = new Set(["PAID", "PARTIALLY_REFUNDED", "REFUND_PENDING", "REFUNDED"]);

const PAYMENT_LABEL: Record<string, string> = {
  UNPAID: "Not paid",
  AUTHORIZED: "Authorised",
  PAID: "Paid",
  PARTIALLY_REFUNDED: "Paid, partly refunded",
  REFUND_PENDING: "Paid, refund in progress",
  REFUNDED: "Refunded",
  FAILED: "Payment failed",
};

function Address({ value }: { value: ShippingAddressInput }) {
  return (
    <address className="not-italic leading-relaxed">
      {value.recipient_name}
      <br />
      {value.street}
      <br />
      {value.city}, {value.state}
      {value.postal_code ? ` ${value.postal_code}` : ""}
      <br />
      {value.phone}
    </address>
  );
}

export default function ReceiptClient({ orderNumber }: { orderNumber: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [config, setConfig] = useState<StoreConfig | null>(null);
  const [error, setError] = useState("");
  const { isLoading: authLoading } = useAuth();

  useEffect(() => {
    // Opened in a new tab, so always a fresh load: wait for the session, or
    // a signed-in customer's own order answers 403.
    if (authLoading) return;
    const asGuest = guestEmailFor(orderNumber);
    (asGuest ? getGuestOrder(orderNumber, asGuest) : getOrder(orderNumber)).then(
      setOrder,
      (err) =>
        setError(
          err instanceof ApiError && err.status === 403
            ? "This order belongs to another account. Sign in with the email it was placed under."
            : "We couldn't load that order.",
        ),
    );
    getStoreConfig().then(setConfig, () => setConfig(null));
  }, [authLoading, orderNumber]);

  if (error) {
    return (
      <main className="content-container max-w-2xl pb-section-sm pt-28 text-center">
        <h1 className="mb-4 font-serif text-h3 font-bold text-ink">Receipt unavailable</h1>
        <p role="alert" className="text-base text-body">{error}</p>
        <Button href="/orders" variant="secondary" className="mt-6">
          Your orders
        </Button>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="flex min-h-[50vh] items-center justify-center">
        <h1 className="sr-only">Loading the receipt</h1>
        <Loader2 className="h-6 w-6 animate-spin text-label" aria-hidden />
      </main>
    );
  }

  const paid = PAID.has(order.payment_status);
  const title = paid ? "Receipt" : "Order summary";
  const hasBilling = Boolean(order.billing_address && order.billing_address.street);

  return (
    <main className="bg-cream px-4 pb-10 pt-28 print:bg-white print:p-0">
      {/* Print only the receipt: the site header and footer are outside it, and
          the last rule gives back their space (it printed as a blank sheet). */}
      <style>{`@media print {
        body * { visibility: hidden !important; }
        #receipt, #receipt * { visibility: visible !important; }
        #receipt { position: absolute; inset: 0 auto auto 0; width: 100%; box-shadow: none; }
        .no-print { display: none !important; }
        body *:not(:has(#receipt), #receipt, #receipt *) { display: none !important; }
      }`}</style>

      <div className="no-print mx-auto mb-4 flex max-w-3xl flex-wrap items-center justify-between gap-2">
        <Link
          href={`/orders/${order.order_number}`}
          className="inline-flex min-h-11 items-center gap-2 text-small font-semibold text-label hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back to the order
        </Link>
        <Button size="sm" onClick={() => window.print()}>
          <Printer className="h-4 w-4" aria-hidden /> Print or save as PDF
        </Button>
      </div>

      <article id="receipt" className="mx-auto max-w-3xl rounded-card border border-border bg-white p-5 text-small sm:p-8 text-ink print:border-0">
        <header className="mb-8 flex flex-wrap items-start justify-between gap-6 border-b border-border pb-6">
          <div>
            <p className="text-h4 font-semibold text-ink">Kuyash Farms</p>
            {config?.address && <p className="mt-1 whitespace-pre-line text-body">{config.address}</p>}
            {config?.support_email && <p className="text-body">{config.support_email}</p>}
            {config?.support_phone && <p className="text-body">{config.support_phone}</p>}
          </div>
          <div className="sm:text-right">
            <h1 className="font-serif text-h3 font-bold text-ink">{title}</h1>
            <p className="mt-1">
              Order <strong className="font-code">{order.order_number}</strong>
            </p>
            <p className="text-body">
              {new Date(order.placed_at).toLocaleDateString("en-NG", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
            <StatusPill
              kind="payment"
              status={order.payment_status}
              label={PAYMENT_LABEL[order.payment_status] ?? order.payment_status}
              className="mt-2"
            />
          </div>
        </header>

        <section className="mb-8 grid gap-6 sm:grid-cols-2">
          <div>
            <h2 className="eyebrow mb-1 text-label">Delivered to</h2>
            <Address value={order.shipping_address} />
            <p className="mt-1 text-body">{order.email}</p>
          </div>
          {hasBilling && (
            <div>
              <h2 className="eyebrow mb-1 text-label">Billed to</h2>
              <Address value={order.billing_address} />
            </div>
          )}
        </section>

        <table className="w-full border-collapse">
          <thead>
            <tr className="eyebrow border-b border-border text-left text-label">
              <th className="py-2 font-semibold">Item</th>
              <th className="hidden py-2 pl-4 text-right font-semibold sm:table-cell">Qty</th>
              <th className="hidden py-2 pl-4 text-right font-semibold sm:table-cell">Unit price</th>
              <th className="py-2 pl-4 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id} className="border-b border-border">
                <td className="py-2">
                  {item.product_name_snapshot}
                  <span className="block text-caption text-body">
                    <span className="font-code">{item.sku_snapshot}</span> · {item.unit_snapshot}
                  </span>
                  {/* A phone has no room for four columns: how many, and at what price, go here. */}
                  <span className="block text-body sm:hidden">
                    {item.quantity} × {formatPrice(item.unit_price)}
                  </span>
                </td>
                <td className="hidden py-2 pl-4 text-right sm:table-cell">{item.quantity}</td>
                <td className="hidden py-2 pl-4 text-right sm:table-cell">{formatPrice(item.unit_price)}</td>
                <td className="py-2 pl-4 text-right">{formatPrice(item.line_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="ml-auto mt-6 max-w-xs space-y-1.5">
          <div className="flex justify-between"><dt className="text-body">Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
          {!/^0*(\.0+)?$/.test(order.discount_total) && (
            <div className="flex justify-between"><dt className="text-body">Discount</dt><dd>−{formatPrice(order.discount_total)}</dd></div>
          )}
          <div className="flex justify-between"><dt className="text-body">Delivery</dt><dd>{formatPrice(order.shipping_total)}</dd></div>
          <div className="flex justify-between"><dt className="text-body">VAT</dt><dd>{formatPrice(order.tax_total)}</dd></div>
          <div className="flex justify-between border-t border-border pt-2 text-base font-bold">
            <dt>Total ({order.currency})</dt>
            <dd>{formatPrice(order.grand_total)}</dd>
          </div>
        </dl>

        <footer className="mt-10 border-t border-border pt-4 text-caption text-body">
          {paid
            ? "Thank you for your order."
            : "This order has not been paid, so this is not a receipt."}
        </footer>
      </article>
    </main>
  );
}
