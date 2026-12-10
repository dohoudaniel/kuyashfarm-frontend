/**
 * What we grow (HN-7): the divisions as one compact grid.
 *
 * Seven cards in a three-column grid left paper crates alone on the third row
 * (audit D-15). Below `lg` the divisions are a one-column list, photo beside
 * name; from `lg` they wrap four to a row with the rows centred, so seven make
 * four over three. Each card is one link: its photograph and its name.
 */

import Link from "next/link";

import { SitePhoto } from "@kuyash/site-kit/site-photos/SitePhoto";
import { SectionHeader } from "@kuyash/ui";
import type { ShowcaseSummary } from "@kuyash/api/showcase";
import { SERVICES } from "@/lib/constants";
import { mergeRecords } from "@kuyash/site-kit/lib/showcase";

interface DivisionCard {
  key: string;
  slug: string;
  title: string;
  description: string;
  /** The photograph's place (CMS-8). */
  place: string;
  /** A record's own hero photograph, which wins over the place. */
  override: string | null;
}

function placeFor(slug: string): string {
  return SERVICES.some((service) => service.slug === slug) ? `home.services.${slug}` : "home.services.other";
}

/**
 * The built-in divisions with published service records merged in (CMS-7): a
 * record renames its card, can move it, and gives it its summary and hero
 * photograph; a division without a record keeps its built-in card. Pictures
 * are keyed by slug, so a reordered list keeps the right ones.
 */
export function serviceCards(records: ShowcaseSummary[]): DivisionCard[] {
  const builtIn = SERVICES.map((service) => ({
    slug: service.slug,
    entry: {
      key: service.slug,
      slug: service.slug,
      title: service.title,
      description: service.description,
      place: placeFor(service.slug),
      override: null,
    } as DivisionCard,
  }));
  return mergeRecords(builtIn, records, "SERVICE", (record, card) => ({
    key: record.slug,
    slug: record.slug,
    title: record.title,
    description: record.summary || card?.description || "",
    place: placeFor(record.slug),
    override: record.hero_image,
  }));
}

export function WhatWeGrow({ records }: { records: ShowcaseSummary[] }) {
  const cards = serviceCards(records);

  return (
    <section id="services" aria-labelledby="grow-heading" className="bg-cream py-section">
      <div className="content-container">
        <SectionHeader id="grow-heading" title="What we grow" />

        <ul className="mt-10 flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:justify-center lg:gap-4">
          {cards.map((card) => (
            <li key={card.key} className="lg:basis-[calc((100%-3rem)/4)]">
              <Link
                href={`/services/${card.slug}`}
                className="group flex h-full items-center gap-4 overflow-hidden rounded-card border border-border bg-white p-2 transition-shadow duration-200 hover:shadow-card-hover lg:flex-col lg:items-stretch lg:gap-0 lg:p-0"
              >
                <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-input lg:aspect-[4/3] lg:h-auto lg:w-full lg:rounded-none">
                  <SitePhoto
                    place={card.place}
                    override={card.override}
                    overrideAlt=""
                    decorative
                    fill
                    sizes="(max-width: 1024px) 64px, 25vw"
                    className="object-cover"
                  />
                </span>
                <span className="text-base font-semibold text-ink lg:p-4">{card.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
