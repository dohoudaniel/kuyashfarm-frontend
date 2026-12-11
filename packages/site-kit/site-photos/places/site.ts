import type { PhotoPlace } from "../types";

/**
 * Site-wide places: the share card used when a page sets none of its own, and
 * the photograph behind the card shown after signing in to an app (SA-8f).
 */
export const SITE_PLACES: PhotoPlace[] = [
  {
    key: "site.share-card",
    page: "Whole site",
    label: "Share card (WhatsApp, social links) for pages without their own",
    src: "/images/stock/maize-seedlings.webp",
    alt: "Kuyash Integrated Farm",
  },
  {
    key: "site.sign-in-handoff",
    page: "Whole site",
    label: "Behind the card after signing in to the back office or the driver app",
    src: "/images/stock/field-aerial.webp",
    alt: "The farm's fields from above",
  },
];
