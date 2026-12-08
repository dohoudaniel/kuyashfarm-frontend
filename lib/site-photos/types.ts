/**
 * Site photographs (Phase 6, CMS-8; product-docs/08_CMS_SPEC.md).
 *
 * A *place* is one spot on a public page that shows a photograph, such as
 * `services.poultry.hero`. The frontend owns the list of places
 * (`lib/site-photos/registry.ts`) and each one's built-in file. Staff choose a
 * library photograph for a place in the back office; a place with no choice
 * shows its built-in file.
 */

export interface PhotoPlace {
  /** Lower-case words joined by dots, at least two: `page.section[.n]`. */
  key: string;
  /** Which page it is on, as staff know it: "Poultry". Groups the Places list. */
  page: string;
  /** Where on the page, as staff would describe it: "Hero, behind the title". */
  label: string;
  /** The built-in file under `public/`. */
  src: string;
  /** Alt text for the built-in file. Empty for a decorative place. */
  alt: string;
  /**
   * The component exists but no page shows it at present. Kept so the code
   * still resolves it; left out of the back office, where choosing a
   * photograph for it would change nothing anyone can see.
   */
  offPage?: boolean;
}

/** One assigned place, as `GET /site-photos/` sends it. */
export interface ChosenPhoto {
  url: string;
  alt: string;
  width: number;
  height: number;
}

/** `GET /site-photos/`: assigned places only. */
export type ChosenPhotos = Record<string, ChosenPhoto>;

/** What a place shows: the chosen photograph, or the built-in file. */
export interface ResolvedPhoto {
  src: string;
  alt: string;
  /** True when staff chose it; false for the built-in file. */
  chosen: boolean;
}
