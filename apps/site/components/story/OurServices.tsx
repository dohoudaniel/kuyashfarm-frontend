/**
 * Our services (spec 22, HS-3): DESIGN's photo cards, one per division.
 *
 * The cards are the divisions the back office manages (`serviceCards`, shared
 * with the market's "What we grow"), so the number in the heading is counted,
 * never typed: DESIGN said "Seven businesses" beside a hero that said six.
 * Each card is one link; its photograph is decorative because the name is in
 * the same link. Seven cards wrap four then three, centred, so none is left
 * alone on a row. DESIGN's "View all services" went to a page that does not
 * exist here; every service is on this grid.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { serviceCards } from "@/components/home/WhatWeGrow";
import { SitePhoto } from "@kuyash/site-kit/site-photos/SitePhoto";
import { SectionHeader } from "@kuyash/ui";
import type { ShowcaseSummary } from "@kuyash/api/showcase";

import { Reveal } from "./Reveal";

const WORDS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];

/** "Seven businesses. One integrated farm." from the count of cards. */
export function servicesHeading(count: number): string {
  if (count <= 1) return "One integrated farm.";
  const number = WORDS[count] ?? String(count);
  return `${number} businesses. One integrated farm.`;
}

export function OurServices({ records }: { records: ShowcaseSummary[] }) {
  const cards = serviceCards(records);

  return (
    <section id="services" aria-labelledby="services-heading" className="scroll-mt-24 bg-cream py-section">
      <div className="content-container">
        <Reveal>
          <SectionHeader
            id="services-heading"
            eyebrow="Our services"
            title={servicesHeading(cards.length)}
            lead="Every division supplies another, from feed and fruit to oil and by-products."
          />
        </Reveal>

        <ul className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:flex lg:flex-wrap lg:justify-center lg:gap-6">
          {cards.map((card) => (
            <li key={card.key} className="lg:basis-[calc((100%-4.5rem)/4)]">
              <Link
                href={`/services/${card.slug}`}
                className="group relative flex h-72 flex-col justify-end overflow-hidden rounded-card bg-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2"
              >
                <SitePhoto
                  place={card.place}
                  override={card.override}
                  overrideAlt=""
                  decorative
                  fill
                  sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
                {/* The shade the text sits on: strongest where the words are. */}
                <span aria-hidden className="absolute inset-0 bg-linear-to-t from-dark/95 via-dark/60 to-dark/10" />
                <span className="relative p-5">
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-serif text-h4 font-bold text-white">{card.title}</span>
                    <ArrowRight className="h-5 w-5 shrink-0 text-white" aria-hidden />
                  </span>
                  {card.description && (
                    <span className="mt-2 line-clamp-2 block text-small text-white">{card.description}</span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
