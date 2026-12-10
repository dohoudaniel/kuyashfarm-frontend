/**
 * Product photography. A Client Component throughout: `apiClient` holds its
 * token in module scope, which is shared across concurrent server requests, so
 * a staff token used from a Server Component would leak between visitors.
 */

import ProductImagesClient from "@kuyash/backoffice/products/ProductImagesClient";

export default function AdminProductsPage() {
  return <ProductImagesClient />;
}
