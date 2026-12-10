/**
 * The eleven service and project pages a record can belong to, and which of
 * a record's blocks each one shows (Phase 6, CMS-7).
 *
 * A record only does something on a page that exists, so new records are
 * offered for these pages and no others. The block list follows the owner's
 * rule (7 December 2026): a record replaces the hero and the sections that
 * fit its shapes; a page without, say, FAQs ignores the record's FAQs, so the
 * editor does not offer them there.
 */

import type { ShowcaseKind, ShowcaseRecord } from "@kuyash/api/showcase";
import type { StaffShowcase } from "@kuyash/api/admin";
import { BUILT_IN_PROJECTS, BUILT_IN_SERVICES } from "@kuyash/site-kit/lib/showcase";

export type BlockName = "stats" | "steps" | "items" | "faqs";

export interface ShowcasePageInfo {
  kind: ShowcaseKind;
  slug: string;
  label: string;
  href: string;
  blocks: BlockName[];
}

const BLOCKS: Record<string, BlockName[]> = {
  poultry: ["stats", "steps", "items", "faqs"],
  "crop-vegetable-production": ["stats", "steps", "items"],
  "fish-farming": ["steps"],
  "groundnut-oil-production": ["stats", "steps"],
  livestock: ["stats", "steps", "items"],
  "palm-oil-production": ["stats", "steps", "items"],
  "paper-crate-manufacturing": ["steps", "items"],
};

/** The project template shows every block, on every project (SP-6). */
const PROJECT_BLOCKS: BlockName[] = ["stats", "steps", "items", "faqs"];

function info(kind: ShowcaseKind, link: { label: string; href: string }): ShowcasePageInfo {
  const slug = link.href.split("/").pop()!;
  const blocks = kind === "PROJECT" ? PROJECT_BLOCKS : (BLOCKS[slug] ?? []);
  return { kind, slug, label: link.label, href: link.href, blocks };
}

/**
 * The blocks a record's page shows. A project record with a slug that is not
 * built in still renders with the project template, so it gets them all.
 */
export function blocksFor(record: { kind: ShowcaseKind; slug: string }): BlockName[] {
  return pageInfo(record.slug)?.blocks ?? (record.kind === "PROJECT" ? PROJECT_BLOCKS : []);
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
