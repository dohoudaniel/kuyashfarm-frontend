/** The divisions as cards, for the home page's "Our services" (HN-7, CMS-7). */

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
