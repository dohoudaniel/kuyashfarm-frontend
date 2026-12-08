/**
 * Home page (HN-7, audit §6.2).
 *
 * It exists to get three people where they are going: a household buyer to a
 * product, a business to wholesale, a farmer or a parent to a class. In order:
 *
 * 1. the hero: one sentence, "Shop fresh produce" and "Buy in bulk";
 * 2. this week's produce, in stock, with add buttons;
 * 3. recently viewed (nothing for a first visit);
 * 4. what we grow: the divisions;
 * 5. the next academy classes;
 * 6. how delivery works;
 * 7. visit and contact.
 *
 * Every list and number comes from the API or the store settings, fetched
 * here on the server. Each fetch degrades to "nothing" when the API is
 * unreachable, and each section then shows its empty state. `Navbar` and
 * `Footer` are absent: they live in the root layout via `SiteChrome`.
 */

import type { Metadata } from "next";

import { Hero } from "@/components/sections/Hero";
import { HowDeliveryWorks } from "@/components/home/HowDeliveryWorks";
import { NextClasses, nextClasses } from "@/components/home/NextClasses";
import { PRODUCE_COUNT, ThisWeeksProduce } from "@/components/home/ThisWeeksProduce";
import { VisitAndContact } from "@/components/home/VisitAndContact";
import { WhatWeGrow } from "@/components/home/WhatWeGrow";
import { RecentlyViewed } from "@/components/shop/RecentlyViewed";
import { fetchClassesPublic } from "@/lib/api/academy";
import { fetchProductsPublic } from "@/lib/api/catalogue";
import { fetchDelivery } from "@/lib/api/delivery";
import { fetchShowcaseList } from "@/lib/api/showcase";
import { sitePhoto } from "@/lib/api/site-photos";
import { storeConfig } from "@/lib/api/store-config";
import { canonical } from "@/lib/canonical";

const TITLE = "Kuyash Integrated Farm | Fresh food from our farm in Nasarawa State";
const DESCRIPTION =
  "Fresh food from our farm in Uke Karu, Nasarawa State, delivered to you. Shop for your home, buy in bulk for your business, or book a class at the farm academy.";

export async function generateMetadata(): Promise<Metadata> {
  const share = await sitePhoto("home.share-card");
  return {
    alternates: canonical("/"),
    title: { absolute: TITLE },
    description: DESCRIPTION,
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      url: "/",
      images: [{ url: share.src, alt: share.alt }],
    },
  };
}

export default async function Home() {
  const [products, showcase, classes, delivery, config] = await Promise.all([
    fetchProductsPublic({ in_stock: true, page_size: PRODUCE_COUNT }).then(
      (page) => page.results,
      () => [],
    ),
    fetchShowcaseList(),
    fetchClassesPublic().then(
      (list) => list,
      () => [],
    ),
    fetchDelivery(),
    storeConfig(),
  ]);

  const deliveryDays = (config?.delivery_days || delivery?.delivery_days || "").trim();

  return (
    <main>
      <Hero />
      <ThisWeeksProduce products={products} deliveryDays={deliveryDays} />
      {/* Returning customers only: renders nothing for anybody else. */}
      <RecentlyViewed />
      <WhatWeGrow records={showcase} />
      <NextClasses classes={nextClasses(classes)} />
      <HowDeliveryWorks delivery={delivery} deliveryDays={deliveryDays} codEnabled={config?.cod_enabled ?? false} />
      <VisitAndContact config={config} />
    </main>
  );
}
