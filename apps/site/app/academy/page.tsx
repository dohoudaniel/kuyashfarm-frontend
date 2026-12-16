/**
 * Academy landing page (AB-2, `product-docs/13_ACADEMY_BUSINESS_SPEC.md`).
 *
 * Eight blocks, in order: hero, programmes (API), what you get (the six
 * claims), next classes (API), how joining works, instructors (API, only
 * when there are any), graduate testimonials (API, only when published),
 * questions, newsletter. Programmes, classes and
 * instructors are fetched here and passed down, so the sections stay
 * presentational and the page keeps a single source for each.
 */

import type { Metadata } from "next";

import {
  fetchClassesPublic,
  fetchInstructorsPublic,
  fetchProgramsPublic,
  fetchTestimonialsPublic,
} from "@kuyash/api/academy";
import { AcademyHero } from "./sections/AcademyHero";
import { AcademyPrograms } from "./sections/AcademyPrograms";
import { WhatYouGet } from "./sections/WhatYouGet";
import { UpcomingClasses } from "./sections/UpcomingClasses";
import { HowJoiningWorks } from "./sections/HowJoiningWorks";
import { AcademyInstructors } from "./sections/AcademyInstructors";
import { AcademyTestimonials } from "./sections/AcademyTestimonials";
import { AcademyFAQ } from "./sections/AcademyFAQ";
import { AcademyNewsletter } from "./sections/AcademyNewsletter";
import { canonical } from "@/lib/canonical";
import { sitePhoto } from "@kuyash/site-kit/site-photos/fetch";
import { storeConfig } from "@kuyash/api/store-config";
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
    description: `Practical farming courses on our ${farm} in Uke Karu, Nasarawa State. NABTEB-certified programmes in crop production, livestock, fish farming and agribusiness.`,
    openGraph: {
      title: "Kuyash Farm Academy",
      description:
        "Practical farming courses on a working farm in Nasarawa State, with NABTEB certification and job placement support.",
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
  const [classes, instructors, programs, testimonials] = await Promise.all([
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
    // Real graduates' words, published with consent; none means no section.
    fetchTestimonialsPublic().then(
      (list) => list,
      () => [],
    ),
  ]);

  return (
    <main>
      <AcademyHero />
      <AcademyPrograms programs={programs} />
      <WhatYouGet />
      <UpcomingClasses classes={classes} />
      <HowJoiningWorks />
      <AcademyInstructors instructors={instructors} />
      <AcademyTestimonials testimonials={testimonials} />
      <AcademyFAQ />
      <AcademyNewsletter />
    </main>
  );
}
