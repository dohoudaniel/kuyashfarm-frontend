/**
 * The photographs staff chose for the site's places (CMS-8).
 *
 * Read once, on the server, in the root layout, and handed to Client
 * Components through `SitePhotosProvider`. Server code that needs a place
 * (share cards in `metadata`) calls `sitePhoto()`; Next deduplicates the
 * fetch within a render.
 *
 * `SITE_PHOTOS_SOURCE=builtin` (server-only) skips the API, so every place
 * shows its built-in file. Any failure does the same: a place never shows a
 * hole because the API is down.
 */

import { fetchPublic } from "@kuyash/api/client";
import { TAGS } from "@kuyash/api/cache-tags";
import { resolvePhoto } from "@kuyash/site-kit/site-photos/registry";
import type { ChosenPhotos, ResolvedPhoto } from "@kuyash/site-kit/site-photos/types";

export type SitePhotosSource = "api" | "builtin";

export function sitePhotosSource(value = process.env.SITE_PHOTOS_SOURCE): SitePhotosSource {
  return (value ?? "").trim().toLowerCase() === "builtin" ? "builtin" : "api";
}

export async function fetchSitePhotos(): Promise<ChosenPhotos> {
  if (sitePhotosSource() === "builtin") return {};
  try {
    const body = await fetchPublic<{ slots: ChosenPhotos }>("/site-photos/", {
      tags: [TAGS.sitePhotos],
      offlineFallback: { slots: {} },
    });
    return body?.slots ?? {};
  } catch {
    return {};
  }
}

/** One place, for server code (metadata share cards). */
export async function sitePhoto(key: string): Promise<ResolvedPhoto> {
  return resolvePhoto(await fetchSitePhotos(), key);
}
