/**
 * Product photography. A Client Component throughout: `apiClient` holds its
 * token in module scope, which is shared across concurrent server requests, so
 * a staff token used from a Server Component would leak between visitors.
 */

import type { Metadata } from "next";

import { Suspense } from "react";

import ProductImagesClient from "@kuyash/backoffice/products/ProductImagesClient";

export const metadata: Metadata = { title: "Products and photos" };

export default function AdminProductsPage() {
  // The top bar's search links here with `?search=` (SA-8b), read with
  // `useSearchParams`, which needs a Suspense boundary.
  return (
    <Suspense fallback={null}>
      <ProductImagesClient />
    </Suspense>
  );
}
