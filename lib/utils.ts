/**
 * Small shared helpers: class merging and money formatting.
 */

import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge, told the design system's tokens (Phase 7, DS-1). Its
 * defaults read `text-caption` (a size) and `text-label` (a colour) as two
 * colours and drop the size; with the scale, radii, section spacings and
 * content width named, a size and a colour role sit side by side and a later
 * size still wins.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["caption", "small", "lead", "h4", "h3", "h2", "h1", "display"],
      radius: ["input", "card", "pill"],
      spacing: ["section-sm", "section", "section-lg"],
      container: ["content"],
    },
  },
});

/**
 * Utility function to merge Tailwind CSS classes
 * Combines clsx for conditional classes and tailwind-merge to handle conflicts
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Currency configuration for Nigerian Naira
 */
export const CURRENCY = {
  code: 'NGN',
  symbol: '₦',
  locale: 'en-NG',
  name: 'Nigerian Naira',
} as const;

/**
 * Formats a price amount in Nigerian Naira
 * @param amount - The numeric amount to format
 * @returns Formatted price string with ₦ symbol
 * @example formatPrice(5000) => "₦5,000.00"
 */
export function formatPrice(amount: number | string): string {
  // The API sends money as exact decimal strings ("7500.00"). Number() here is
  // for display only — no arithmetic is ever done on the result, because a
  // float cannot represent ₦0.10 exactly.
  const value = typeof amount === "string" ? Number(amount) : amount;
  if (Number.isNaN(value)) return "—";

  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/**
 * Currency formatting only.
 *
 * `calculatePrice()` and `getCurrentUser()` used to live here. Both are gone:
 *
 * - Pricing is decided by the server and arrives pre-computed for the calling
 *   user. Recomputing it here is what produced line items that did not sum to
 *   the subtotal for wholesale customers (audit §3.7).
 * - Identity came from `localStorage.user`, an object the browser owned, which
 *   is how typing an email address granted admin access (audit §3.1). Use
 *   `useAuth()` instead.
 */

/** Titles that are not part of anyone's name, so never an avatar letter. */
const HONORIFICS = new Set(["dr", "mr", "mrs", "ms", "miss", "prof", "engr", "chief", "alhaji", "alhaja", "hajia", "pastor", "rev", "sir"]);

/**
 * Two letters for an avatar: "Dr. Chukwuemeka Obi" is "CO", as DESIGN shows
 * it. Titles are skipped unless they are all there is.
 */
export function initials(name: string): string {
  const words = name.split(/\s+/).filter((word) => /\p{L}/u.test(word));
  const named = words.filter((word) => !HONORIFICS.has(word.replace(/\.$/, "").toLowerCase()));
  return (named.length > 0 ? named : words)
    .slice(0, 2)
    .map((word) => word.match(/\p{L}/u)![0].toUpperCase())
    .join("");
}

/** "ALL_LEVELS" → "All Levels": the API's level as DESIGN prints it. */
export function levelLabel(level: string): string {
  return level
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\p{L}/gu, (letter) => letter.toUpperCase());
}
