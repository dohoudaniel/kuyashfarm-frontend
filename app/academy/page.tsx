/**
 * Academy landing page.
 *
 * The class schedule is fetched here and passed down, so the sections stay
 * presentational and the page keeps a single source for it.
 */

import type { Metadata } from "next";

import {
  fetchClassesPublic,
  fetchInstructorsPublic,
  fetchProgramsPublic,
} from "@/lib/api/academy";
import { AcademyHero } from "./sections/AcademyHero";
import { AcademyStats } from "./sections/AcademyStats";
import { WhyAcademy } from "./sections/WhyAcademy";
import { AcademyPrograms } from "./sections/AcademyPrograms";
import { UpcomingClasses } from "./sections/UpcomingClasses";
import { LearningExperience } from "./sections/LearningExperience";
import { AcademyMethodology } from "./sections/AcademyMethodology";
import { AcademyInstructors } from "./sections/AcademyInstructors";
import { AcademyFAQ } from "./sections/AcademyFAQ";
import { AcademyNewsletter } from "./sections/AcademyNewsletter";
import { canonical } from "@/lib/canonical";
import { sitePhoto } from "@/lib/api/site-photos";
import { storeConfig } from "@/lib/api/store-config";
import { farmFacts, sizedFarm } from "@/lib/facts";

export async function generateMetadata(): Promise<Metadata> {
  const [share, config] = await Promise.all([sitePhoto("academy.share-card"), storeConfig()]);
  // The farm's size from the facts (HN-5); without it, no number.
  const farm = sizedFarm(farmFacts(config), "working farm");
  return {
    alternates: canonical("/academy"),
    // The root template makes this "Kuyash Farm Academy | Kuyash Integrated
    // Farm", as DESIGN has it and as every other page reads (owner, 8 December).
    title: "Kuyash Farm Academy",
    description: `Practical, technology-driven agricultural education. Train on our ${farm} in Uke Karu, Nasarawa State, with Nigeria's leading practitioners. NABTEB certified programs in crop production, livestock, aquaculture, agribusiness, precision agriculture, and more.`,
    openGraph: {
      title: "Kuyash Farm Academy",
      description:
        "Building Africa's next generation of agricultural innovators. Hands-on training, smart farming tech, NABTEB certification, and career placement.",
      images: [{ url: share.src, ...(share.alt ? { alt: share.alt } : {}) }],
    },
  };
}

export default async function AcademyPage() {
  // Classes come from the API. If it is unreachable the page still renders —
  // the schedule section shows an honest empty state rather than crashing the
  // whole academy landing page, which is what SSR against a hardcoded array
  // hid until now.
  // Both in parallel: two sequential round-trips would double the time to
  // first byte for a page that is mostly static marketing either side of them.
  const [classes, instructors, programs, config] = await Promise.all([
    fetchClassesPublic().then(
      (list) => list,
      () => [],
    ),
    fetchInstructorsPublic().then(
      (list) => list,
      // The faculty section renders nothing when empty, so a failure here
      // costs one section rather than the page.
      () => [],
    ),
    // Programmes come from the API now. They used to be read from a hardcoded
    // array in `lib/data/academy.ts`, so anything staff created in the back
    // office was saved, listed in the admin, and never shown to a customer.
    fetchProgramsPublic().then(
      (list) => list,
      () => [],
    ),
    // The farm facts for the stats (HN-5); null when the API is unreachable.
    storeConfig(),
  ]);

  return (
    <>
      <main>
        <AcademyHero />
        <AcademyStats facts={farmFacts(config)} programmeCount={programs.length} />
        <WhyAcademy />
        <AcademyPrograms programs={programs} />
        <UpcomingClasses classes={classes} />
        <LearningExperience />
        <AcademyMethodology />
        <AcademyInstructors instructors={instructors} />
        <AcademyFAQ />
        <AcademyNewsletter />
      </main>
    </>
  );
}
