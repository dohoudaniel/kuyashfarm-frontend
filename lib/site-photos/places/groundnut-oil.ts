import type { PhotoPlace } from "../types";

const OIL = "/images/stock/unsplash-1474979266404-7eaacbcd87c5.webp";
const FIELD = "/images/stock/wheat-field-sunset.webp";
const PAGE = "Groundnut oil";

/** The Groundnut oil production service page (`/services/groundnut-oil-production`). */
export const GROUNDNUT_OIL_PLACES: PhotoPlace[] = [
  { key: "services.groundnut-oil.share-card", page: PAGE, label: "Share card (WhatsApp, social links)", src: OIL, alt: "A bottle of olive oil with olives" },
  { key: "services.groundnut-oil.hero", page: PAGE, label: "Hero, faint photograph behind the title (a published page's own hero picture wins)", src: FIELD, alt: "A field at sunset" },
  { key: "services.groundnut-oil.product", page: PAGE, label: "Product section, large photograph on the left", src: OIL, alt: "A bottle of olive oil with olives" },
  { key: "services.groundnut-oil.cta", page: PAGE, label: "Wholesale and partnership section, faint photograph behind the text", src: FIELD, alt: "", offPage: true },
];
