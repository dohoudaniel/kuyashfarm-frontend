/**
 * Service and project page records (Phase 6, CMS-6/7).
 *
 * Staff write these in the back office. A page with a published record shows
 * the record's hero and blocks in its own layout; a page without one shows
 * its built-in content. Both reads degrade to "no record" on any failure, so
 * an API outage shows the built-in pages rather than broken ones.
 */

import { fetchPublic } from "@/lib/api/client";
import { TAGS } from "@/lib/api/cache-tags";

export type ShowcaseKind = "SERVICE" | "PROJECT";

/** A row of `GET /showcase/`: enough for menus and lists, no blocks. */
export interface ShowcaseSummary {
  kind: ShowcaseKind;
  slug: string;
  title: string;
  summary: string;
  hero_image: string | null;
  show_in_nav: boolean;
  sort_order: number;
}

export interface ShowcaseStat {
  label: string;
  value: string;
}
export interface ShowcaseStep {
  title: string;
  text: string;
}
export interface ShowcaseItem {
  name: string;
  text: string;
  image: string | null;
}
export interface ShowcaseFaq {
  question: string;
  answer: string;
}

/** `GET /showcase/<slug>/`. */
export interface ShowcaseRecord extends ShowcaseSummary {
  hero_video_url: string;
  stats: ShowcaseStat[];
  steps: ShowcaseStep[];
  items: ShowcaseItem[];
  faqs: ShowcaseFaq[];
  updated_at: string;
}

/** Published records, in staff order. Empty when there are none or the API is down. */
export async function fetchShowcaseList(): Promise<ShowcaseSummary[]> {
  try {
    return await fetchPublic<ShowcaseSummary[]>("/showcase/", {
      tags: [TAGS.services],
      offlineFallback: [],
    });
  } catch {
    return [];
  }
}

/** The published record for a page, or null (none published, or the API is down). */
export async function fetchShowcaseRecord(slug: string): Promise<ShowcaseRecord | null> {
  try {
    return await fetchPublic<ShowcaseRecord>(`/showcase/${slug}/`, {
      tags: [TAGS.services, TAGS.service(slug)],
    });
  } catch {
    return null;
  }
}
