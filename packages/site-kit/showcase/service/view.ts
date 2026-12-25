/**
 * What a service page shows (Phase 7 step 4, SP-4): the published record
 * field by field over the built-in page.
 *
 * The CMS rule is unchanged (owner, 7 December 2026): a block the record fills
 * replaces the built-in block, and a block it leaves empty keeps the built-in
 * one, so staff can fill a page a section at a time. The exception is stats:
 * only a record's stats are shown, and a page without any has no stats row
 * (spec 12, "Figures").
 */

import type { ShowcaseRecord, ShowcaseStat } from "@kuyash/api/showcase";
import type { Product } from "@kuyash/api/types";
import type { BuiltInService } from "../../data/services-builtin";
import { builtInAt, recordFaqs, recordItems, recordSteps } from "../../lib/showcase";

export interface ServiceCategory {
  slug: string;
  name: string;
}

export interface ServiceItemView {
  name: string;
  text: string;
  /** The built-in photograph place, when the item has one. */
  place: string | null;
  /** The record's own picture, which wins over the place. */
  image: string | null;
}

export interface ServiceView {
  slug: string;
  title: string;
  /** One sentence, from the record's summary or the built-in one. */
  summary: string;
  heroPlace: string | null;
  heroImage: string | null;
  heroVideo: string | null;
  stats: ShowcaseStat[];
  steps: { title: string; text: string }[];
  items: ServiceItemView[];
  faqs: { question: string; answer: string }[];
  /** The shop category the page sells from, or null to offer an enquiry. */
  category: ServiceCategory | null;
}

/** The first sentence of a text, for the line under the hero's h1. */
export function firstSentence(text: string): string {
  const trimmed = text.trim();
  const match = /^[\s\S]*?[.!?](?=\s|$)/.exec(trimmed);
  return (match ? match[0] : trimmed).trim();
}

/**
 * The shop category slug to sell from: the record's when staff set one,
 * otherwise the built-in default (none for a division that does not sell
 * in the shop, or a page that is not built in).
 */
export function categorySlugFor(record: ShowcaseRecord | null, builtIn: BuiltInService | undefined): string | null {
  return record?.shop_category?.slug ?? builtIn?.category ?? null;
}

export function serviceView(
  slug: string,
  record: ShowcaseRecord | null,
  builtIn: BuiltInService | undefined,
  category: ServiceCategory | null,
): ServiceView {
  const builtInItems: ServiceItemView[] = (builtIn?.items ?? []).map((item) => ({
    name: item.name,
    text: item.text,
    place: item.place,
    image: null,
  }));

  return {
    slug,
    title: record?.title || builtIn?.title || "",
    summary: firstSentence(record?.summary || builtIn?.summary || ""),
    heroPlace: builtIn?.photos.hero ?? null,
    heroImage: record?.hero_image || null,
    heroVideo: record?.hero_video_url || null,
    stats: record?.stats ?? [],
    steps: recordSteps(record, builtIn?.steps ?? [], (step) => ({ title: step.title, text: step.text })),
    items: recordItems(record, builtInItems, (item, i) => ({
      name: item.name,
      text: item.text,
      place: builtInAt(builtInItems, i)?.place ?? null,
      image: item.image,
    })),
    faqs: recordFaqs(record, builtIn?.faqs ?? [], (faq) => ({ question: faq.question, answer: faq.answer })),
    category,
  };
}

/** "Vegetables" → "vegetables", for "Shop vegetables" in sentence case. */
export function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** Up to four products that can be added to the cart now. */
export const PRODUCE_SHOWN = 4;

/** The products a page lists: those a visitor can add to the cart now, up to four. */
export function inStock(products: Product[]): Product[] {
  return products.filter((product) => product.available_stock > 0).slice(0, PRODUCE_SHOWN);
}

/** What every service page is drawn from, designed or not. */
export interface ServicePageProps {
  /** The published record (or the draft being previewed), if there is one. */
  record: ShowcaseRecord | null;
  view: ServiceView;
  /** The shop's products for `view.category`; empty when there are none to list. */
  products: Product[];
}
