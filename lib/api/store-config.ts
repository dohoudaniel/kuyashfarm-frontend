import { fetchPublic } from "@/lib/api/client";
import { TAGS } from "@/lib/api/cache-tags";
import type { StoreConfig } from "@/lib/api/types";

/**
 * Store settings, fetched on the server once per revalidation window.
 *
 * The footer's contact details come from here rather than from literals in the
 * component. Fetching on the server means one cached request for the whole
 * site instead of one from every visitor's browser, and the values are in the
 * HTML on first paint rather than appearing a moment later. The root layout
 * and the terms page both read it; Next de-duplicates the request.
 *
 * `offlineFallback` keeps the build working when the API is unreachable — CI
 * builds with no backend — and an outage in
 * production degrades the footer to fewer lines rather than taking the page
 * down. Stale contact details would be worse than absent ones: a phone number
 * nobody answers is a promise the business does not keep.
 */
export async function storeConfig(): Promise<StoreConfig | null> {
  try {
    return await fetchPublic<StoreConfig>("/config/", {
      revalidate: 300,
      tags: [TAGS.config],
      offlineFallback: null as unknown as StoreConfig,
    });
  } catch {
    return null;
  }
}
