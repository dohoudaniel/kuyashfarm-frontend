/**
 * The places, one list per page (CMS-8). Add a page's list here; the order
 * is the order of the Places list in the back office.
 */

import type { PhotoPlace } from "../types";
import { SITE_PLACES } from "./site";
import { HOME_PLACES } from "./home";
import { ABOUT_PLACES } from "./about";
import { POULTRY_PLACES } from "./poultry";
import { CROP_VEGETABLE_PLACES } from "./crop-vegetable";
import { LIVESTOCK_PLACES } from "./livestock";
import { PALM_OIL_PLACES } from "./palm-oil";
import { FISH_FARMING_PLACES } from "./fish-farming";
import { GROUNDNUT_OIL_PLACES } from "./groundnut-oil";
import { PAPER_CRATE_PLACES } from "./paper-crate";
import { SOAP_TISSUE_PLACES } from "./soap-tissue";
import { SLAUGHTER_HOUSE_PLACES } from "./slaughter-house";
import { PALM_OIL_REFINERY_PLACES } from "./palm-oil-refinery";
import { WATER_FACTORY_PLACES } from "./water-factory";
import { ACADEMY_PLACES } from "./academy";
import { BLOG_PLACES } from "./blog";
import { CONTACT_PLACES } from "./contact";
import { CATEGORY_PLACES } from "./categories";
import { SIGN_IN_PLACES } from "./sign-in";

export const PLACE_GROUPS: PhotoPlace[][] = [
  SITE_PLACES,
  HOME_PLACES,
  ABOUT_PLACES,
  POULTRY_PLACES,
  CROP_VEGETABLE_PLACES,
  LIVESTOCK_PLACES,
  PALM_OIL_PLACES,
  FISH_FARMING_PLACES,
  GROUNDNUT_OIL_PLACES,
  PAPER_CRATE_PLACES,
  SOAP_TISSUE_PLACES,
  SLAUGHTER_HOUSE_PLACES,
  PALM_OIL_REFINERY_PLACES,
  WATER_FACTORY_PLACES,
  ACADEMY_PLACES,
  BLOG_PLACES,
  CONTACT_PLACES,
  CATEGORY_PLACES,
  SIGN_IN_PLACES,
];
