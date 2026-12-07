/**
 * Landing page.
 *
 * Section order and copy are DESIGN's (ejirocastro/kuyashfarm): who we are,
 * where we started, what we do, what we sell, how it connects, the people,
 * the academy, our impact, come and visit.
 *
 * Three things are ours and deliberate:
 *
 * - `Navbar` and `Footer` are absent: they live in the root layout via
 *   `SiteChrome`, because a header mounted inside a page remounts on every
 *   client-side navigation and re-fetches the cart each time.
 * - `RecentlyViewed` renders nothing for a first-time visitor. It sits under
 *   the hero so a returning customer meets what they were last looking at
 *   before the story starts.
 * - `FeaturedProducts` shows real catalogue products fetched here on the
 *   server, not a hardcoded list. `fetchProductsPublic` falls back to an empty
 *   page when the API is unreachable at build time, and the section then
 *   renders nothing.
 */

import type { Metadata } from "next";

import { Hero } from "@/components/sections/Hero";
import { OriginStory } from "@/components/sections/OriginStory";
import { Services } from "@/components/sections/Services";
import { fetchShowcaseList } from "@/lib/api/showcase";
import { FeaturedProducts } from "@/components/sections/FeaturedProducts";
import { KuyashModel } from "@/components/sections/KuyashModel";
import { PeopleSection } from "@/components/sections/PeopleSection";
import { AcademyFeature } from "@/components/sections/AcademyFeature";
import { ImpactNumbers } from "@/components/sections/ImpactNumbers";
import { VisitFarm } from "@/components/sections/VisitFarm";
import { RecentlyViewed } from "@/components/shop/RecentlyViewed";
import { fetchProductsPublic } from "@/lib/api/catalogue";
import { canonical } from "@/lib/canonical";
import { sitePhoto } from "@/lib/api/site-photos";

export async function generateMetadata(): Promise<Metadata> {
  const share = await sitePhoto("home.share-card");
  return {
    alternates: canonical("/"),
    title: { absolute: "Kuyash Integrated Farm | Growing Food. Building Futures." },
    description:
      "Kuyash Integrated Farm Ltd grows crops, raises livestock, farms fish, produces palm oil and trains the next generation of farmers — all from Nasarawa State, Nigeria.",
    openGraph: {
      title: "Kuyash Integrated Farm | Growing Food. Building Futures.",
      description: "Sustainable agriculture, food production and rural development from Nasarawa State, Nigeria.",
      url: "/",
      images: [{ url: share.src, alt: share.alt }],
    },
  };
}

/** How many products the home page features. */
const FEATURED_COUNT = 4;

export default async function Home() {
  const [featured, showcase] = await Promise.all([
    fetchProductsPublic({ in_stock: true, page_size: FEATURED_COUNT }),
    fetchShowcaseList(),
  ]);

  return (
    <main>
      <Hero />

      {/* Returning customers first: renders nothing for anybody else. */}
      <RecentlyViewed />

      <OriginStory />
      <Services records={showcase} />
      <FeaturedProducts products={featured.results.slice(0, FEATURED_COUNT)} />
      <KuyashModel />
      <PeopleSection />
      <AcademyFeature />
      <ImpactNumbers />
      <VisitFarm />
    </main>
  );
}
