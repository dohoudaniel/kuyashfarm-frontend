/**
 * The market (spec 22, MK-1): what was the home page until 10 December 2026.
 *
 * The owner moved the shop-first page here so the home page can tell the
 * farm's story again. Its sections, unchanged since HN-7 (audit §6.2):
 *
 * 1. this week's produce, in stock, with add buttons;
 * 2. recently viewed (nothing for a first visit);
 * 3. what we grow: the divisions;
 * 4. the next academy classes;
 * 5. how delivery works;
 * 6. visit and contact.
 *
 * A page heading takes the hero's place: the slideshow stays on the home page.
 * Every list and number comes from the API or the store settings, fetched here
 * on the server, and each fetch degrades to "nothing" when the API is down.
 */

import type { Metadata } from "next";

import { HowDeliveryWorks } from "@/components/home/HowDeliveryWorks";
import { NextClasses, nextClasses } from "@/components/home/NextClasses";
import { PRODUCE_COUNT, ThisWeeksProduce } from "@/components/home/ThisWeeksProduce";
import { VisitAndContact } from "@/components/home/VisitAndContact";
import { WhatWeGrow } from "@/components/home/WhatWeGrow";
import { RecentlyViewed } from "@/components/shop/RecentlyViewed";
import { fetchClassesPublic } from "@kuyash/api/academy";
import { fetchProductsPublic } from "@kuyash/api/catalogue";
import { fetchDelivery } from "@kuyash/api/delivery";
import { fetchShowcaseList } from "@kuyash/api/showcase";
import { sitePhoto } from "@kuyash/site-kit/site-photos/fetch";
import { storeConfig } from "@kuyash/api/store-config";
import { canonical } from "@/lib/canonical";
import { SectionHeader } from "@kuyash/ui";

const TITLE = "Market | Fresh food from Kuyash Integrated Farm";
const DESCRIPTION =
  "Fresh food from our farm in Uke Karu, Nasarawa State, delivered to you. Shop for your home, buy in bulk for your business, or book a class at the farm academy.";

export async function generateMetadata(): Promise<Metadata> {
  const share = await sitePhoto("home.share-card");
  return {
    alternates: canonical("/market"),
    title: { absolute: TITLE },
    description: DESCRIPTION,
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      url: "/market",
      images: [{ url: share.src, alt: share.alt }],
    },
  };
}

export default async function Market() {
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
      <section aria-labelledby="market-heading" className="bg-cream pt-32 pb-12">
        <div className="content-container">
          <SectionHeader
            as="h1"
            id="market-heading"
            eyebrow="Market"
            title="Fresh from our farm"
            lead="Shop for your home, buy in bulk for your business, or book a class at the farm academy."
          />
        </div>
      </section>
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
