/**
 * Kuyash Academy (spec 22, HS-7): DESIGN's dark band.
 *
 * DESIGN typed all three of its figures (programmes, people trained and the
 * certifying body). The programme count is the API's; the other two are what staff set under
 * Admin › Settings, and each pill is left out when its figure is not set.
 * DESIGN's second heading line was wheat at 40% opacity on dark (about 2.6:1);
 * here the heading is one colour. DESIGN's "Next intake open" card was always
 * there; this one appears only when a class can actually be booked.
 */

import Link from "next/link";
import { ArrowRight, CalendarDays } from "lucide-react";

import { SitePhoto } from "@kuyash/site-kit/site-photos/SitePhoto";
import { Button, SectionHeader } from "@kuyash/ui";
import type { AcademyClass } from "@kuyash/api/academy";
import { programmesPhrase, type FarmFactPhrases } from "@/lib/facts";

import { Reveal } from "./Reveal";

function when(iso: string): string {
  return new Date(iso).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  });
}

export function academyPills(facts: FarmFactPhrases, programmeCount: number): string[] {
  return [
    programmesPhrase(programmeCount),
    facts.peopleTrained?.phrase ?? null,
    facts.certification ? `${facts.certification} certified` : null,
  ].filter((pill): pill is string => pill !== null);
}

export function AcademyBand({
  facts,
  programmeCount,
  nextClass,
}: {
  facts: FarmFactPhrases;
  programmeCount: number;
  nextClass: AcademyClass | null;
}) {
  const pills = academyPills(facts, programmeCount);

  return (
    <section aria-labelledby="academy-heading" className="bg-dark2 py-section">
      <div className="content-container grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <Reveal>
          <SectionHeader
            id="academy-heading"
            onDark
            eyebrow="Kuyash Academy"
            title="Learn to farm. Build a business."
            lead="The Kuyash Academy trains the next generation of Nigerian farmers and agribusiness leaders, with hands-on programmes, real land and nationally recognised certification."
          />
          {pills.length > 0 && (
            <ul className="mt-8 flex flex-wrap gap-3">
              {pills.map((pill) => (
                <li key={pill} className="rounded-full border border-control-on-dark px-4 py-2 text-small font-semibold text-white">
                  {pill}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-10 flex flex-wrap gap-4">
            <Button href="/academy" onDark>
              Explore the academy
            </Button>
            <Button href="/academy/programs" variant="secondary" onDark>
              View programmes
            </Button>
          </div>
        </Reveal>

        <Reveal>
          <div className="relative">
            <div className="relative aspect-[4/3] overflow-hidden rounded-card">
              <SitePhoto place="home.academy" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
            </div>
            {nextClass && (
              <Link
                href={`/academy/classes/${nextClass.slug}`}
                className="group mt-4 flex items-center gap-4 rounded-card bg-white p-5 text-ink shadow-card-hover focus-visible:ring-2 focus-visible:ring-action focus-visible:outline-none sm:absolute sm:-bottom-6 sm:left-6 sm:mt-0 sm:max-w-sm"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-bg text-label">
                  <CalendarDays className="h-5 w-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="eyebrow block text-label">Next intake open</span>
                  <span className="block truncate font-semibold">{nextClass.title}</span>
                  <span className="block text-small text-body">{when(nextClass.scheduled_date)}</span>
                </span>
                <ArrowRight className="ml-auto h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
