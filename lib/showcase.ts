/**
 * How service and project records reach the pages and lists (Phase 6, CMS-7).
 *
 * The owner's rule (7 December 2026): a published record replaces the parts
 * of a page that fit its shapes (the hero's title, summary and image, and
 * whichever of stats, steps, items and FAQs the page has). Everything else on
 * the page (galleries, contact cards, tables, the palm-oil wheel, icon strips)
 * stays built-in. A block the record leaves empty keeps the built-in section,
 * so staff can fill a page in one section at a time.
 *
 * Lists (the header's "Our Work" menu, the footer, the home page) come from
 * published records, per kind, and fall back to the built-in list for a kind
 * with none published.
 */

import type {
  ShowcaseFaq,
  ShowcaseItem,
  ShowcaseKind,
  ShowcaseRecord,
  ShowcaseStat,
  ShowcaseStep,
  ShowcaseSummary,
} from "@/lib/api/showcase";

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

function linksFor(
  records: ShowcaseSummary[],
  kind: ShowcaseKind,
  builtIn: ShowcaseLink[],
  { navOnly }: { navOnly: boolean },
): ShowcaseLink[] {
  const ofKind = records.filter((r) => r.kind === kind);
  if (ofKind.length === 0) return builtIn;
  return [...ofKind]
    .filter((r) => !navOnly || r.show_in_nav)
    .sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title))
    .map((r) => ({ label: r.title, href: showcaseHref(r.kind, r.slug) }));
}

/** The header's menu: records marked "in the menu", or the built-in lists. */
export function navLinks(records: ShowcaseSummary[]) {
  return {
    services: linksFor(records, "SERVICE", BUILT_IN_SERVICES, { navOnly: true }),
    projects: linksFor(records, "PROJECT", BUILT_IN_PROJECTS, { navOnly: true }),
  };
}

/** The footer's services column: every published service, or the built-in list. */
export function footerServiceLinks(records: ShowcaseSummary[]): ShowcaseLink[] {
  return linksFor(records, "SERVICE", BUILT_IN_SERVICES, { navOnly: false });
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
