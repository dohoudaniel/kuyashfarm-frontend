/**
 * The places, one list per page (CMS-8). Add a page's list here.
 */

import type { PhotoPlace } from "../types";
import { SITE_PLACES } from "./site";
import { POULTRY_PLACES } from "./poultry";
import { PAPER_CRATE_PLACES } from "./paper-crate";
import { GROUNDNUT_OIL_PLACES } from "./groundnut-oil";
import { CROP_VEGETABLE_PLACES } from "./crop-vegetable";

export const PLACE_GROUPS: PhotoPlace[][] = [
  SITE_PLACES,
  POULTRY_PLACES,
  PAPER_CRATE_PLACES,
  GROUNDNUT_OIL_PLACES,
  CROP_VEGETABLE_PLACES,
];
