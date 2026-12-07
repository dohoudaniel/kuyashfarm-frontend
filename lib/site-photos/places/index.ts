/**
 * The places, one list per page (CMS-8). Add a page's list here.
 */

import type { PhotoPlace } from "../types";
import { SITE_PLACES } from "./site";
import { LIVESTOCK_PLACES } from "./livestock";
import { PALM_OIL_PLACES } from "./palm-oil";
import { FISH_FARMING_PLACES } from "./fish-farming";

export const PLACE_GROUPS: PhotoPlace[][] = [
  SITE_PLACES,
  LIVESTOCK_PLACES,
  PALM_OIL_PLACES,
  FISH_FARMING_PLACES,
];
