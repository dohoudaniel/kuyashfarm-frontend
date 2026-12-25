/**
 * How service and project records reach the pages and lists (Phase 6, CMS-7).
 *
 * The owner's rule (7 December 2026): a published record replaces the parts
 * of a page that fit its shapes (the hero's title, summary and image, and
 * whichever of stats, steps, items and FAQs the page has). A block the record
 * leaves empty keeps the built-in section, so staff can fill a page in one
 * section at a time. The seven built-in service pages have a design each
 * (`showcase/service/designs/`); a service under a new slug uses the template,
 * which shows only a record's stats.
 *
 * Lists (the header's "Our Work" menu, the footer, the home page) are the
 * built-in lists with published records merged in (owner, 7 December 2026,
 * replacing "records replace the list"): a record renames its page's entry
 * and can move it or take it out of the menu; a page without a record keeps
 * its built-in entry. Publishing one page never hides the others.
 */

import type {
  ShowcaseFaq,
  ShowcaseItem,
  ShowcaseKind,
  ShowcaseRecord,
  ShowcaseStat,
  ShowcaseStep,
  ShowcaseSummary,
} from "@kuyash/api/showcase";

export interface ShowcaseLink {
  label: string;
  href: string;
}

export function showcaseHref(kind: ShowcaseKind, slug: string): string {
  return `${kind === "PROJECT" ? "/projects" : "/services"}/${slug}`;
}

/** The built-in lists. Paper crates had been left out of the menu and footer. */
export const BUILT_IN_SERVICES: ShowcaseLink[] = [
  { label: "Crop Production", href: "/services/crop-vegetable-production" },
  { label: "Fisheries & Aquaculture", href: "/services/fish-farming" },
  { label: "Livestock", href: "/services/livestock" },
  { label: "Poultry", href: "/services/poultry" },
  { label: "Palm Oil Production", href: "/services/palm-oil-production" },
  { label: "Groundnut Oil Production", href: "/services/groundnut-oil-production" },
  { label: "Paper Crate Manufacturing", href: "/services/paper-crate-manufacturing" },
];

export const BUILT_IN_PROJECTS: ShowcaseLink[] = [
  { label: "Palm Oil Refinery", href: "/projects/palm-oil-refinery" },
  { label: "Water Factory", href: "/projects/water-factory" },
  { label: "Soap & Tissue Factory", href: "/projects/soap-tissue-factory" },
  { label: "Slaughter House", href: "/projects/slaughter-house" },
];

/**
 * A page's built-in position in its list (0, 1, 2…), or null for a page that
 * is not built in. A new record starts here, so publishing it moves nothing.
 */
export function builtInPosition(slug: string): number | null {
  for (const list of [BUILT_IN_SERVICES, BUILT_IN_PROJECTS]) {
    const index = list.findIndex((link) => link.href.endsWith(`/${slug}`));
    if (index >= 0) return index;
  }
  return null;
}

function slugOf(href: string): string {
  return href.slice(href.lastIndexOf("/") + 1);
}

/**
 * The built-in entries with published records merged in, by slug.
 *
 * - A built-in entry keeps its place (its index) unless a record gives it
 *   another `sort_order`; ties keep the built-in order.
 * - `toEntry(record, builtIn)` builds the record's entry, or returns null to
 *   leave the page out (the menu's "not in the menu").
 * - A record for a page that is not built in is added at its `sort_order`.
 */
export function mergeRecords<E>(
  builtIn: { slug: string; entry: E }[],
  records: ShowcaseSummary[],
  kind: ShowcaseKind,
  toEntry: (record: ShowcaseSummary, builtIn: E | undefined) => E | null,
): E[] {
  const bySlug = new Map(records.filter((r) => r.kind === kind).map((r) => [r.slug, r]));
  const rows: { position: number; tie: number; entry: E }[] = [];

  builtIn.forEach(({ slug, entry }, index) => {
    const record = bySlug.get(slug);
    bySlug.delete(slug);
    if (!record) return rows.push({ position: index, tie: index, entry });
    const merged = toEntry(record, entry);
    if (merged !== null) rows.push({ position: record.sort_order, tie: index, entry: merged });
  });
  for (const record of bySlug.values()) {
    const merged = toEntry(record, undefined);
    if (merged !== null) rows.push({ position: record.sort_order, tie: builtIn.length, entry: merged });
  }

  return rows.sort((a, b) => a.position - b.position || a.tie - b.tie).map((row) => row.entry);
}

function linksFor(
  records: ShowcaseSummary[],
  kind: ShowcaseKind,
  builtIn: ShowcaseLink[],
  { navOnly }: { navOnly: boolean },
): ShowcaseLink[] {
  return mergeRecords(
    builtIn.map((link) => ({ slug: slugOf(link.href), entry: link })),
    records,
    kind,
    (record) =>
      navOnly && !record.show_in_nav
        ? null
        : { label: record.title, href: showcaseHref(record.kind, record.slug) },
  );
}

/** The header's menu: the built-in lists with records merged in; "not in the menu" leaves a page out. */
export function navLinks(records: ShowcaseSummary[]) {
  return {
    services: linksFor(records, "SERVICE", BUILT_IN_SERVICES, { navOnly: true }),
    projects: linksFor(records, "PROJECT", BUILT_IN_PROJECTS, { navOnly: true }),
  };
}

/** The footer's services column: every service, records merged in. */
export function footerServiceLinks(records: ShowcaseSummary[]): ShowcaseLink[] {
  return linksFor(records, "SERVICE", BUILT_IN_SERVICES, { navOnly: false });
}

/**
 * Every service page's address (SP-3, the sitemap): the built-in pages plus
 * each published service record, a new slug included, once each.
 */
export function serviceHrefs(records: ShowcaseSummary[]): string[] {
  return footerServiceLinks(records).map((link) => link.href);
}

/**
 * A block from the record when it has entries, else the built-in section.
 * `map` turns a record entry into the shape the page's markup already uses.
 */
export function fromRecord<B>(
  record: ShowcaseRecord | null,
  block: "stats" | "steps" | "items" | "faqs",
  builtIn: B[],
  map: (entry: never, index: number) => B,
): B[] {
  const entries = record?.[block] as unknown[] | undefined;
  if (!entries || entries.length === 0) return builtIn;
  return entries.map((entry, index) => map(entry as never, index));
}

// Typed wrappers, so each page's mapping is checked against the block shape.
// `recordStats` serves the seven designed service pages, whose built-in figures
// the owner chose to publish (25 December 2026). The template has none (SP-4).
export const recordStats = <B,>(r: ShowcaseRecord | null, b: B[], m: (s: ShowcaseStat, i: number) => B) =>
  fromRecord(r, "stats", b, m as (e: never, i: number) => B);
export const recordSteps = <B,>(r: ShowcaseRecord | null, b: B[], m: (s: ShowcaseStep, i: number) => B) =>
  fromRecord(r, "steps", b, m as (e: never, i: number) => B);
export const recordItems = <B,>(r: ShowcaseRecord | null, b: B[], m: (s: ShowcaseItem, i: number) => B) =>
  fromRecord(r, "items", b, m as (e: never, i: number) => B);
export const recordFaqs = <B,>(r: ShowcaseRecord | null, b: B[], m: (s: ShowcaseFaq, i: number) => B) =>
  fromRecord(r, "faqs", b, m as (e: never, i: number) => B);

/** An item's built-in counterpart by position, for fields a record has no place for (icons, specs). */
export function builtInAt<B>(builtIn: B[], index: number): B | undefined {
  return builtIn[index % Math.max(builtIn.length, 1)];
}
