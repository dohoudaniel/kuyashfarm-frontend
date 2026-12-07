/**
 * The places, one list per page (CMS-8). Add a page's list here; the order
 * is the order of the Places list in the back office.
 */

import type { PhotoPlace } from "../types";
import { SITE_PLACES } from "./site";
import { ABOUT_PLACES } from "./about";
import { LIVESTOCK_PLACES } from "./livestock";
import { PALM_OIL_PLACES } from "./palm-oil";
import { FISH_FARMING_PLACES } from "./fish-farming";
import { SOAP_TISSUE_PLACES } from "./soap-tissue";
import { SLAUGHTER_HOUSE_PLACES } from "./slaughter-house";
import { PALM_OIL_REFINERY_PLACES } from "./palm-oil-refinery";
import { WATER_FACTORY_PLACES } from "./water-factory";
import { CONTACT_PLACES } from "./contact";

export const PLACE_GROUPS: PhotoPlace[][] = [
  SITE_PLACES,
  ABOUT_PLACES,
  LIVESTOCK_PLACES,
  PALM_OIL_PLACES,
  FISH_FARMING_PLACES,
  SOAP_TISSUE_PLACES,
  SLAUGHTER_HOUSE_PLACES,
  PALM_OIL_REFINERY_PLACES,
  WATER_FACTORY_PLACES,
  CONTACT_PLACES,
];
