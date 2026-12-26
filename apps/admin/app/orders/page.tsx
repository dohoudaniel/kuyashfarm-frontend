import type { Metadata } from "next";

import { Suspense } from "react";

import OrdersClient from "@kuyash/backoffice/orders/OrdersClient";

export const metadata: Metadata = { title: "Orders" };

export default function AdminOrdersPage() {
  // The top bar's search links here with `?search=` (SA-8b), read with
  // `useSearchParams`, which needs a Suspense boundary.
  return (
    <Suspense fallback={null}>
      <OrdersClient />
    </Suspense>
  );
}
