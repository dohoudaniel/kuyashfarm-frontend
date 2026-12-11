import { formatPrice } from "@kuyash/ui/utils";

/**
 * "₦4,800.00 a crate", "₦9,000.00 per kg": a price with the unit as the
 * catalogue wrote it. A unit already starting with "per" is not given an "a".
 */
export function priceEach(price: string, unit: string): string {
  const name = unit.trim() || "unit";
  return /^per\b/i.test(name) ? `${formatPrice(price)} ${name}` : `${formatPrice(price)} a ${name}`;
}

/** The unit after its price: "a crate", "per kg". */
export function unitSuffix(unit: string): string {
  const name = unit.trim() || "unit";
  return /^per\b/i.test(name) ? name : `a ${name}`;
}
