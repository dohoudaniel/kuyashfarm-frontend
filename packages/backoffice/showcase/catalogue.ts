/**
 * The eleven service and project pages a record can belong to (Phase 6, CMS-7).
 *
 * A record only does something on a page that exists, so new records are
 * offered for these pages and no others. Every page shows all four blocks
 * since the seven service pages got their own designs (owner, 25 December
 * 2026), so the editor offers all four; `NOTES` holds the two exceptions
 * worth telling the person who fills them in.
 */

import type { ShowcaseKind, ShowcaseRecord } from "@kuyash/api/showcase";
import type { StaffShowcase } from "@kuyash/api/admin";
import { BUILT_IN_PROJECTS, BUILT_IN_SERVICES } from "@kuyash/site-kit/lib/showcase";

export type BlockName = "stats" | "steps" | "items" | "faqs";

/** In the order the editor lists them. */
export const BLOCKS: BlockName[] = ["stats", "steps", "items", "faqs"];

export interface ShowcasePageInfo {
  kind: ShowcaseKind;
  slug: string;
  label: string;
  href: string;
}

/**
 * Where a page shows less of a section than the editor takes, in words for
 * the person filling it in.
 */
const NOTES: Record<string, Partial<Record<BlockName, string>>> = {
  "groundnut-oil-production": {
    items: "This page lists them as its pack sizes, in words; photographs are not shown.",
  },
  "paper-crate-manufacturing": {
    stats: "This page shows the first figure only, on its photograph. Enter only a number the farm stands behind.",
  },
};

export function noteFor(slug: string, block: BlockName): string | undefined {
  return NOTES[slug]?.[block];
}

function info(kind: ShowcaseKind, link: { label: string; href: string }): ShowcasePageInfo {
  return { kind, slug: link.href.split("/").pop()!, label: link.label, href: link.href };
}

export const SHOWCASE_PAGES: ShowcasePageInfo[] = [
  ...BUILT_IN_SERVICES.map((link) => info("SERVICE", link)),
  ...BUILT_IN_PROJECTS.map((link) => info("PROJECT", link)),
];

export function pageInfo(slug: string): ShowcasePageInfo | undefined {
  return SHOWCASE_PAGES.find((page) => page.slug === slug);
}

/**
 * What the public page would receive if this record were published: the
 * staff view turned into the public shape, item photographs resolved from
 * the page's uploads. Used by the preview.
 */
export function previewRecord(record: StaffShowcase): ShowcaseRecord {
  const urls = new Map(record.images.map((image) => [image.id, image.image]));
  return {
    kind: record.kind,
    slug: record.slug,
    title: record.title,
    summary: record.summary,
    hero_image: record.hero_image,
    show_in_nav: record.show_in_nav,
    sort_order: record.sort_order,
    project_status: record.project_status,
    project_target: record.project_target,
    // The preview has the slug only; the real page names the category from the API.
    shop_category: record.shop_category ? { slug: record.shop_category, name: record.shop_category } : null,
    hero_video_url: record.hero_video_url,
    stats: record.stats,
    steps: record.steps,
    items: record.items.map((item) => ({
      name: item.name,
      text: item.text ?? "",
      image: (item.image_id && urls.get(item.image_id)) || null,
    })),
    faqs: record.faqs,
    updated_at: record.updated_at,
  };
}
