/**
 * The market inside the customer area (owner, 16 December 2026). `SiteChrome`
 * wraps it in the account shell for a signed-in customer; signed out it sits
 * under the public header.
 *
 * Not indexed: the public catalogue pages (`/categories`, `/shop/<category>`)
 * are the ones search engines should find. The grid is built in the browser
 * because its prices are the caller's own.
 */

import { Suspense } from "react";
import type { Metadata } from "next";

import { AccountShop } from "./AccountShop";

export const metadata: Metadata = {
  title: "Market",
  robots: { index: false, follow: true },
};

export default function ShopIndexPage() {
  // `useSearchParams` reads the category and search from the URL.
  return (
    <Suspense fallback={null}>
      <AccountShop />
    </Suspense>
  );
}
