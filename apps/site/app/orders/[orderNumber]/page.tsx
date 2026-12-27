/**
 * One order.
 *
 * Guests reach this too, after checking out. They are identified by the
 * email held for the tab, because order numbers are guessable and the API
 * refuses to show an order without proof of ownership.
 */

import type { Metadata } from "next";
import OrderDetailClient from "./OrderDetailClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}): Promise<Metadata> {
  const { orderNumber } = await params;
  return { title: `Order ${orderNumber}`, robots: { index: false, follow: false } };
}

export default async function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ placed?: string | string[]; details?: string | string[] }>;
}) {
  const { orderNumber } = await params;
  // Checkout opens the page with ?placed=1 after a cash-on-delivery order (P8-C-3).
  // ?details=kept: this order existed and did not take the corrected ones (A4 FE-12).
  const { placed, details } = await searchParams;
  return (
    <OrderDetailClient
      orderNumber={orderNumber}
      placed={placed === "1"}
      detailsKept={details === "kept" || undefined}
    />
  );
}
