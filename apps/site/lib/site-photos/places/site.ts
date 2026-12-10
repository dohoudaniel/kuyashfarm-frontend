import type { PhotoPlace } from "../types";

/** Site-wide places: the share card used when a page sets none of its own. */
export const SITE_PLACES: PhotoPlace[] = [
  {
    key: "site.share-card",
    page: "Whole site",
    label: "Share card (WhatsApp, social links) for pages without their own",
    src: "/images/stock/maize-seedlings.webp",
    alt: "Kuyash Integrated Farm",
  },
];
