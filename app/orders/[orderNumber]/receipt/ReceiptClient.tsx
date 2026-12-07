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
import { Loader2, Printer } from "lucide-react";

import { ApiError } from "@/lib/api/client";
import { getStoreConfig } from "@/lib/api/cart";
import { guestEmailFor } from "@/lib/api/guest-order";
import { getGuestOrder, getOrder } from "@/lib/api/orders";
import { useAuth } from "@/lib/context/AuthContext";
import type { Order, ShippingAddressInput, StoreConfig } from "@/lib/api/types";
import { formatPrice } from "@/lib/utils";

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
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p role="alert" className="text-gray-700">{error}</p>
        <Link href="/orders" className="mt-4 inline-block font-semibold text-primary hover:underline">
          Your orders
        </Link>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Loading" />
      </main>
    );
  }

  const paid = PAID.has(order.payment_status);
  const title = paid ? "Receipt" : "Order summary";
  const hasBilling = Boolean(order.billing_address && order.billing_address.street);

  return (
    <main className="bg-gray-50 px-4 py-10 print:bg-white print:p-0">
      {/* Print only the receipt: the site header and footer are outside it. */}
      <style>{`@media print {
        body * { visibility: hidden !important; }
        #receipt, #receipt * { visibility: visible !important; }
        #receipt { position: absolute; inset: 0 auto auto 0; width: 100%; box-shadow: none; }
        .no-print { display: none !important; }
      }`}</style>

      <div className="no-print mx-auto mb-4 flex max-w-3xl items-center justify-between">
        <Link href={`/orders/${order.order_number}`} className="text-sm font-semibold text-primary hover:underline">
          ← Back to the order
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-secondary"
        >
          <Printer className="h-4 w-4" /> Print or save as PDF
        </button>
      </div>

      <article id="receipt" className="mx-auto max-w-3xl rounded-2xl bg-white p-8 text-sm text-gray-800 shadow-sm">
        <header className="mb-8 flex flex-wrap items-start justify-between gap-6 border-b pb-6">
          <div>
            <p className="font-serif text-xl font-bold text-ink">Kuyash Integrated Farm</p>
            {config?.address && <p className="mt-1 whitespace-pre-line text-gray-600">{config.address}</p>}
            {config?.support_email && <p className="text-gray-600">{config.support_email}</p>}
            {config?.support_phone && <p className="text-gray-600">{config.support_phone}</p>}
          </div>
          <div className="text-right">
            <h1 className="font-serif text-2xl font-bold text-ink">{title}</h1>
            <p className="mt-1">Order <strong>{order.order_number}</strong></p>
            <p className="text-gray-600">
              {new Date(order.placed_at).toLocaleDateString("en-NG", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
            <p className="mt-1 font-semibold">{PAYMENT_LABEL[order.payment_status] ?? order.payment_status}</p>
          </div>
        </header>

        <section className="mb-8 grid gap-6 sm:grid-cols-2">
          <div>
            <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Delivered to</h2>
            <Address value={order.shipping_address} />
            <p className="mt-1 text-gray-600">{order.email}</p>
          </div>
          {hasBilling && (
            <div>
              <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Billed to</h2>
              <Address value={order.billing_address} />
            </div>
          )}
        </section>

        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b text-left text-xs uppercase tracking-wide text-gray-500">
              <th className="py-2 font-semibold">Item</th>
              <th className="py-2 text-right font-semibold">Qty</th>
              <th className="py-2 text-right font-semibold">Unit price</th>
              <th className="py-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id} className="border-b">
                <td className="py-2">
                  {item.product_name_snapshot}
                  <span className="block text-xs text-gray-500">
                    {item.sku_snapshot} · {item.unit_snapshot}
                  </span>
                </td>
                <td className="py-2 text-right">{item.quantity}</td>
                <td className="py-2 text-right">{formatPrice(item.unit_price)}</td>
                <td className="py-2 text-right">{formatPrice(item.line_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="ml-auto mt-6 max-w-xs space-y-1.5">
          <div className="flex justify-between"><dt className="text-gray-600">Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
          {!/^0*(\.0+)?$/.test(order.discount_total) && (
            <div className="flex justify-between"><dt className="text-gray-600">Discount</dt><dd>−{formatPrice(order.discount_total)}</dd></div>
          )}
          <div className="flex justify-between"><dt className="text-gray-600">Delivery</dt><dd>{formatPrice(order.shipping_total)}</dd></div>
          <div className="flex justify-between"><dt className="text-gray-600">VAT</dt><dd>{formatPrice(order.tax_total)}</dd></div>
          <div className="flex justify-between border-t pt-2 text-base font-bold">
            <dt>Total ({order.currency})</dt>
            <dd>{formatPrice(order.grand_total)}</dd>
          </div>
        </dl>

        <footer className="mt-10 border-t pt-4 text-xs text-gray-500">
          {paid
            ? "Thank you for your order."
            : "This order has not been paid, so this is not a receipt."}
        </footer>
      </article>
    </main>
  );
}
