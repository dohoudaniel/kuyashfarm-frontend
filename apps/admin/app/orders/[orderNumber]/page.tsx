import type { Metadata } from "next";

import OrderDetailClient from "@kuyash/backoffice/orders/OrderDetailClient";

export const metadata: Metadata = {
  title: "Order",
  robots: { index: false, follow: false },
};

/** One order in the back office (SA-8c). */
export default async function BackOfficeOrderPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params;
  return <OrderDetailClient orderNumber={decodeURIComponent(orderNumber)} />;
}
