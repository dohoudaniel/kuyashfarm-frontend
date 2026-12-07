/**
 * The places, one list per page (CMS-8). Add a page's list here.
 */

import type { PhotoPlace } from "../types";
import { SITE_PLACES } from "./site";
import { SOAP_TISSUE_PLACES } from "./soap-tissue";
import { SLAUGHTER_HOUSE_PLACES } from "./slaughter-house";
import { PALM_OIL_REFINERY_PLACES } from "./palm-oil-refinery";
import { WATER_FACTORY_PLACES } from "./water-factory";
import { ABOUT_PLACES } from "./about";
import { CONTACT_PLACES } from "./contact";

export const PLACE_GROUPS: PhotoPlace[][] = [
  SITE_PLACES,
  SOAP_TISSUE_PLACES,
  SLAUGHTER_HOUSE_PLACES,
  PALM_OIL_REFINERY_PLACES,
  WATER_FACTORY_PLACES,
  ABOUT_PLACES,
  CONTACT_PLACES,
];
