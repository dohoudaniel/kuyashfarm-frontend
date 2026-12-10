/**
 * Delivery on a product page (SH-6): when, how much, and where (SH-2).
 *
 * Everything comes from `GET /delivery/`, built from the same shipping rules
 * the checkout quote uses. A part that is not set (no delivery days, a zero
 * threshold, no areas) is left out, and with nothing set, or the API
 * unreachable, the block is not shown at all: nothing is invented.
 *
 * The areas and rates sit in a disclosure, so the block stays short beside
 * the add button and the whole list is one tap away (`#delivery-areas`).
 */

import { CalendarDays, MapPin, Truck } from "lucide-react";

import type { DeliveryArea, DeliveryInfo } from "@kuyash/api/types";
import { formatPrice } from "@kuyash/ui/utils";

/** A decimal string above zero. Compared, never used for arithmetic. */
function positive(amount: string | undefined | null): boolean {
  return !!amount && Number(amount) > 0;
}

function AreaRow({ area, label, storeThreshold }: { area: DeliveryArea; label: string; storeThreshold: string }) {
  const ownThreshold = positive(area.free_threshold) && area.free_threshold !== storeThreshold;
  return (
    <li className="flex items-start justify-between gap-4 py-2">
      <span className="text-small text-ink">
        {label}
        {ownThreshold && (
          <span className="block text-caption text-body">Free from {formatPrice(area.free_threshold)}</span>
        )}
      </span>
      <span className="shrink-0 text-small font-semibold text-ink">{formatPrice(area.flat_rate)}</span>
    </li>
  );
}

export function DeliveryInfoBlock({ info }: { info: DeliveryInfo | null }) {
  if (!info) return null;
  const days = info.delivery_days.trim();
  const threshold = positive(info.free_shipping_threshold) ? info.free_shipping_threshold : null;
  const hasAreas = info.areas.length > 0 || !!info.everywhere_else;
  if (!days && !threshold && !hasAreas) return null;

  return (
    <section aria-labelledby="delivery-heading" className="rounded-card border border-border bg-cream p-5">
      <h2 id="delivery-heading" className="flex items-center gap-2 text-base font-semibold text-ink">
        <Truck className="h-5 w-5 text-brand" aria-hidden />
        Delivery
      </h2>

      <ul className="mt-3 space-y-2 text-small text-body">
        {days && (
          <li className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />
            <span>
              <span className="sr-only">Delivery days: </span>
              {days}
            </span>
          </li>
        )}
        {threshold && (
          <li className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />
            <span>Free delivery on orders of {formatPrice(threshold)} or more.</span>
          </li>
        )}
      </ul>

      {hasAreas && (
        <details id="delivery-areas" className="group mt-3">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-small font-semibold text-label underline underline-offset-4">
            See delivery areas and rates
          </summary>
          <ul aria-label="Delivery areas" className="mt-1 divide-y divide-border">
            {info.areas.map((area) => (
              <AreaRow
                key={`${area.state}-${area.name}`}
                area={area}
                label={area.state && area.state !== area.name ? `${area.name} (${area.state})` : area.name}
                storeThreshold={info.free_shipping_threshold}
              />
            ))}
            {info.everywhere_else && (
              <AreaRow
                area={info.everywhere_else}
                label="Everywhere else"
                storeThreshold={info.free_shipping_threshold}
              />
            )}
          </ul>
        </details>
      )}
    </section>
  );
}
