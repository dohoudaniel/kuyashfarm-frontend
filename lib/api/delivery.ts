import { fetchPublic } from "@/lib/api/client";
import { TAGS } from "@/lib/api/cache-tags";
import type { DeliveryInfo } from "@/lib/api/types";

/**
 * Where the farm delivers, at what rate, and on which days (SH-2).
 *
 * Built by the API from the same shipping rules the checkout quote uses, so
 * the two cannot disagree. Tagged with both `delivery` (a shipping rule
 * changed) and `config` (the store's threshold or delivery days changed).
 * Returns null when the API is unreachable: the page then says nothing about
 * delivery rather than something stale.
 */
export async function fetchDelivery(): Promise<DeliveryInfo | null> {
  try {
    return await fetchPublic<DeliveryInfo>("/delivery/", {
      revalidate: 300,
      tags: [TAGS.delivery, TAGS.config],
      offlineFallback: null as unknown as DeliveryInfo,
    });
  } catch {
    return null;
  }
}
