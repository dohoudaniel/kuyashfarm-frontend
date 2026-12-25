/**
 * The seven built-in service pages' words and figures, one file per page.
 *
 * Each page looks as Ejiro designed it, and says what Ejiro wrote, word for
 * word, figures and certification claims included. The owner decided this on
 * 25 December 2026, replacing the decision of 8 December to publish only
 * figures staff enter. Whatever a published back-office record fills still
 * replaces the text here.
 *
 * The house rules on wording and farm figures (`tests/house-vocabulary.test.ts`,
 * `tests/farm-figures.test.ts`) therefore make an exception for this folder and
 * for nothing else. Keep it to words and figures: markup belongs in
 * `showcase/service/designs/`, contact details in the store settings, and
 * products, prices and stock in the shop.
 *
 * Two titles differ from Ejiro's on purpose, both on the fish farming page:
 * they presented fixed numbers as live readings (see `./fish-farming.ts`).
 */

/** The slugs with a design of their own; any other service uses the template. */
export const DESIGNED_SLUGS = [
  "crop-vegetable-production",
  "fish-farming",
  "livestock",
  "poultry",
  "palm-oil-production",
  "groundnut-oil-production",
  "paper-crate-manufacturing",
] as const;

export type DesignedSlug = (typeof DESIGNED_SLUGS)[number];

export function hasOwnDesign(slug: string): slug is DesignedSlug {
  return (DESIGNED_SLUGS as readonly string[]).includes(slug);
}
