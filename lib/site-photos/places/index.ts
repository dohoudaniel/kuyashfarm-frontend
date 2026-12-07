/**
 * The places, one list per page (CMS-8). Add a page's list here.
 */

import type { PhotoPlace } from "../types";
import { SITE_PLACES } from "./site";
import { HOME_PLACES } from "./home";
import { ACADEMY_PLACES } from "./academy";
import { BLOG_PLACES } from "./blog";

export const PLACE_GROUPS: PhotoPlace[][] = [SITE_PLACES, HOME_PLACES, ACADEMY_PLACES, BLOG_PLACES];
