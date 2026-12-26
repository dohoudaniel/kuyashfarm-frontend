/**
 * Home page: the farm's story (spec 22).
 *
 * DESIGN's landing page told a story, and HN-7 had turned it into a shop
 * front, which now lives at `/shop`. The story is back, in DESIGN's order
 * and words, rebuilt on the design system:
 *
 * 1. the hero, with DESIGN's slogans and the farm's figures;
 * 2. our beginning;
 * 3. our services: the divisions;
 * 4. from our farm: up to four products in stock;
 * 5. our people;
 * 6. the Kuyash model;
 * 7. the academy;
 * 8. our impact: the farm by the numbers;
 * 9. come see what we are growing.
 *
 * Every figure is the API's or one staff set under Admin › Settings, and every
 * fetch degrades to "nothing" when the API is unreachable.
 */

import type { Metadata } from "next";

import { nextClasses } from "@/components/home/next-classes";
import { Hero } from "@/components/sections/Hero";
import { AcademyBand } from "@/components/story/AcademyBand";
import { FARM_PRODUCT_COUNT, FromOurFarm } from "@/components/story/FromOurFarm";
import { KuyashModel } from "@/components/story/KuyashModel";
import { OriginStory } from "@/components/story/OriginStory";
import { OurImpact } from "@/components/story/OurImpact";
import { OurPeople } from "@/components/story/OurPeople";
import { OurServices } from "@/components/story/OurServices";
import { VisitTheFarm } from "@/components/story/VisitTheFarm";
import { fetchClassesPublic, fetchProgramsPublic } from "@kuyash/api/academy";
import { fetchProductsPublic } from "@kuyash/api/catalogue";
import { fetchShowcaseList } from "@kuyash/api/showcase";
import { sitePhoto } from "@kuyash/site-kit/site-photos/fetch";
import { storeConfig } from "@kuyash/api/store-config";
import { canonical } from "@/lib/canonical";
import { StructuredData } from "@/components/StructuredData";
import { farmData } from "@/lib/structured-data";
import { divisionCount, farmFacts } from "@/lib/facts";

const TITLE = "Kuyash Integrated Farm | Growing food. Building futures.";
const DESCRIPTION =
  "Kuyash Integrated Farm Ltd grows crops, raises livestock, farms fish, produces palm oil and trains the next generation of farmers, all from Nasarawa State, Nigeria.";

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
  const [config, showcase, products, classes, programmes] = await Promise.all([
    storeConfig(),
    fetchShowcaseList(),
    fetchProductsPublic({ in_stock: true, page_size: FARM_PRODUCT_COUNT }).then(
      (page) => page.results,
      () => [],
    ),
    fetchClassesPublic().then(
      (list) => list,
      () => [],
    ),
    fetchProgramsPublic().then(
      (list) => list,
      () => [],
    ),
  ]);

  const facts = farmFacts(config);
  const divisions = divisionCount(showcase);

  return (
    <main>
      <StructuredData data={farmData(config)} />
      <Hero facts={facts} divisions={divisions} />
      <OriginStory facts={facts} />
      <OurServices records={showcase} />
      <FromOurFarm products={products} />
      <OurPeople facts={facts} />
      <KuyashModel />
      <AcademyBand facts={facts} programmeCount={programmes.length} nextClass={nextClasses(classes)[0] ?? null} />
      <OurImpact facts={facts} divisions={divisions} />
      <VisitTheFarm />
    </main>
  );
}
