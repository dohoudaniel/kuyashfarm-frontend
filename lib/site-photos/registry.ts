/**
 * Every place on the public pages that shows a photograph (CMS-8).
 *
 * The places are listed per page in `./places/`, so each page's list sits on
 * its own. The backend only checks a key's shape; this list is the one
 * source of which places exist. Renaming a key orphans the photograph staff
 * chose for it, so rename only with a reason.
 */

import type { ChosenPhotos, PhotoPlace, ResolvedPhoto } from "./types";
import { PLACE_GROUPS } from "./places";

export const SLOT_KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)+$/;

export const PLACES: PhotoPlace[] = PLACE_GROUPS.flat();

const BY_KEY = new Map(PLACES.map((p) => [p.key, p]));

export function placeFor(key: string): PhotoPlace | undefined {
  return BY_KEY.get(key);
}

/**
 * What a place shows. A chosen photograph wins; otherwise the built-in file.
 * An unknown key throws in development, so a typo fails at once instead of
 * showing nothing.
 */
export function resolvePhoto(chosen: ChosenPhotos | null | undefined, key: string): ResolvedPhoto {
  const place = BY_KEY.get(key);
  const pick = chosen?.[key];
  if (pick) return { src: pick.url, alt: pick.alt, chosen: true };
  if (!place) {
    if (process.env.NODE_ENV !== "production") {
      throw new Error(`Unknown photograph place "${key}". Add it to lib/site-photos/places/.`);
    }
    return { src: "", alt: "", chosen: false };
  }
  return { src: place.src, alt: place.alt, chosen: false };
}

/**
 * The places grouped by page, in registry order, for the back office. Places
 * no page shows at present (`offPage`) are left out.
 */
export function placesByPage(): { page: string; places: PhotoPlace[] }[] {
  const groups = new Map<string, PhotoPlace[]>();
  for (const place of PLACES) {
    if (place.offPage) continue;
    const list = groups.get(place.page) ?? [];
    list.push(place);
    groups.set(place.page, list);
  }
  return [...groups].map(([page, places]) => ({ page, places }));
}
