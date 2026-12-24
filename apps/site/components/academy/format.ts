/**
 * How the academy pages word the API's values (Phase 7 step 5).
 *
 * Plain functions, shared by `/academy`, `/academy/programs`, the class page,
 * the booking page and the dashboard, so a level or a date reads the same
 * everywhere.
 */

import type { Registration } from "@kuyash/api/academy";
import { formatPrice, levelLabel } from "@kuyash/ui/utils";

/** "ALL_LEVELS" → "All levels": sentence case for the pages (AB-8). */
export function levelText(level: string): string {
  const words = levelLabel(level).toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const FORMATS: Record<string, string> = {
  IN_PERSON: "In person",
  ONLINE: "Online",
  HYBRID: "Hybrid",
};

/** "IN_PERSON" → "In person"; an unknown value is humanised, not hidden. */
export function formatText(format: string): string {
  if (FORMATS[format]) return FORMATS[format];
  const words = format.replace(/_/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** In Lagos time, so the server and the browser print the same day. */
export function dateText(iso: string, weekday = false): string {
  return new Date(iso).toLocaleDateString("en-NG", {
    ...(weekday ? { weekday: "long" as const } : {}),
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  });
}

export function timeText(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-NG", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  });
}

/**
 * What cancelling now does to the money, for the dialog that asks. The API
 * decides the deadline (`refund_until`): 48 hours before the class, or its
 * start for someone booked before the class moved. Blank when nothing was paid.
 */
export function cancelMoneyText(booking: Pick<Registration, "amount_paid" | "refund_until">): string {
  if (!(Number(booking.amount_paid ?? 0) > 0)) return "";
  const until = booking.refund_until;
  return !until || Date.now() <= new Date(until).getTime()
    ? `${formatPrice(booking.amount_paid!)} will be refunded in full. `
    : "The class is less than 48 hours away, so your payment will not be refunded. ";
}

export function seatsText(left: number): string {
  return `${left} ${left === 1 ? "seat" : "seats"} left`;
}

/** A free class or programme says so rather than "₦0.00". */
export function isFree(price: string | number): boolean {
  return Number(price) === 0;
}
