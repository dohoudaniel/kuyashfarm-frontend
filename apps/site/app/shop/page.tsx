/**
 * The market inside the customer area (owner, 16 December 2026). `SiteChrome`
 * wraps it in the account shell for a signed-in customer; signed out it sits
 * under the public header.
 *
 * Not indexed: the public catalogue pages (`/categories`, `/shop/<category>`)
 * are the ones search engines should find. The first products are built here
 * at retail prices; the browser asks again for a caller with their own.
 */

import { Suspense } from "react";
import type { Metadata } from "next";

import { AccountShop } from "./AccountShop";
import { firstPage, type ShopParams } from "./first-page";

export const metadata: Metadata = {
  title: "Market",
  robots: { index: false, follow: true },
};

export default async function ShopIndexPage({ searchParams }: { searchParams: Promise<ShopParams> }) {
  const initial = await firstPage(await searchParams);
  // `useSearchParams` reads the category and search from the URL.
  return (
    <Suspense fallback={null}>
      <AccountShop initial={initial} />
    </Suspense>
  );
}
