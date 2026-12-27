/**
 * The shop: one page for everybody (A4 UX-14; owner, 26 December 2026).
 *
 * It took the place of three: `/market`, `/categories` and this address, which
 * was only for signed-in customers. The old ones lead here (`next.config.ts`).
 * `SiteChrome` wraps it in the account shell for a signed-in customer; signed
 * out it sits under the public header.
 *
 * Products first, then what a visitor looked at before, then how delivery
 * works. The first products are built here at retail prices; the browser asks
 * again for a caller with their own.
 */

import { Suspense } from "react";
import type { Metadata } from "next";

import { HowDeliveryWorks } from "@/components/home/HowDeliveryWorks";
import { RecentlyViewed } from "@/components/shop/RecentlyViewed";
import { canonical } from "@/lib/canonical";
import { fetchDelivery } from "@kuyash/api/delivery";
import { storeConfig } from "@kuyash/api/store-config";
import { sitePhoto } from "@kuyash/site-kit/site-photos/fetch";

import { AccountShop } from "./AccountShop";
import { firstPage, type ShopParams } from "./first-page";

const TITLE = "Shop | Fresh food from Kuyash Farms";
const DESCRIPTION =
  "Fresh food from our farm in Uke Karu, Nasarawa State, delivered to you: vegetables, fruit, poultry, fish and more, for your home or your business.";

export async function generateMetadata(): Promise<Metadata> {
  const share = await sitePhoto("home.share-card");
  return {
    title: { absolute: TITLE },
    description: DESCRIPTION,
    // A category or a search is the same page.
    alternates: canonical("/shop"),
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      url: "/shop",
      images: [{ url: share.src, alt: share.alt }],
    },
  };
}

export default async function ShopIndexPage({ searchParams }: { searchParams: Promise<ShopParams> }) {
  const [initial, delivery, config] = await Promise.all([
    searchParams.then(firstPage),
    fetchDelivery(),
    storeConfig(),
  ]);
  const deliveryDays = (config?.delivery_days || delivery?.delivery_days || "").trim();
  return (
    <main>
      {/* `useSearchParams` reads the category and search from the URL. */}
      <Suspense fallback={null}>
        <AccountShop initial={initial} />
      </Suspense>
      {/* Returning customers only: renders nothing for anybody else. */}
      <RecentlyViewed />
      <HowDeliveryWorks delivery={delivery} deliveryDays={deliveryDays} codEnabled={config?.cod_enabled ?? false} codMaxOrder={config?.cod_max_order} />
    </main>
  );
}
