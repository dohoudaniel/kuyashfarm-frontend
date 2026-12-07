import type { PhotoPlace } from "../types";

/**
 * Academy page places (CMS-8). The sample classes in `lib/data/academy.ts`
 * are not shown on the site (the schedule comes from the API); their places
 * are listed so the files stay changeable should they be shown again.
 */
export const ACADEMY_PLACES: PhotoPlace[] = [
  {
    key: "academy.share-card",
    page: "Academy",
    label: "Share card (WhatsApp, social links)",
    src: "/images/stock/mixed-vegetables.webp",
    alt: "",
  },
  {
    key: "academy.hero",
    page: "Academy",
    label: "Hero, photograph on the right",
    src: "/images/stock/unsplash-1523741543316-beb7fc7023d8.webp",
    alt: "Students learning practical agriculture at Kuyash Academy",
  },
  { key: "academy.sample-classes.soil-health", page: "Academy", label: "Sample class (not on the site at present): Soil Health & Crop Production", offPage: true, src: "/images/stock/maize-seedlings.webp", alt: "Soil Health & Crop Production" },
  { key: "academy.sample-classes.livestock-poultry", page: "Academy", label: "Sample class (not on the site at present): Livestock & Poultry Management", offPage: true, src: "/images/stock/free-range-hens.webp", alt: "Livestock & Poultry Management" },
  { key: "academy.sample-classes.fish-farming", page: "Academy", label: "Sample class (not on the site at present): Fish Farming (Aquaculture)", offPage: true, src: "/images/stock/clownfish.webp", alt: "Fish Farming (Aquaculture)" },
  { key: "academy.sample-classes.agribusiness", page: "Academy", label: "Sample class (not on the site at present): Agribusiness & Farm Finance", offPage: true, src: "/images/stock/crop-rows.webp", alt: "Agribusiness & Farm Finance" },
];
