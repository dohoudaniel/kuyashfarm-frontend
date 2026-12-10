import type { PhotoPlace } from "../types";

const PAGE = "Livestock";

/** The Livestock service page (`app/services/livestock/`). */
export const LIVESTOCK_PLACES: PhotoPlace[] = [
  {
    key: "services.livestock.hero",
    page: PAGE,
    label: "Hero, behind the title (a published page's own picture wins)",
    src: "/images/backgrounds/khalahari.webp",
    alt: "Goats feeding at a trough",
  },
  {
    key: "services.livestock.overview",
    page: PAGE,
    label: "Operation overview: tall photo beside the introduction",
    src: "/images/stock/crop-rows.webp",
    alt: "Kuyash livestock herd", offPage: true,
  },
  {
    key: "services.livestock.breeds.cattle",
    page: PAGE,
    label: "Breed profiles: Cattle card (large)",
    src: "/images/stock/wheat-field-sunset.webp",
    alt: "Kuyash cattle herd", offPage: true,
  },
  {
    key: "services.livestock.breeds.sheep",
    page: PAGE,
    label: "Breed profiles: Sheep card",
    src: "/images/stock/cattle-at-sunset.webp",
    alt: "Kuyash Sheep", offPage: true,
  },
  {
    key: "services.livestock.breeds.goats",
    page: PAGE,
    label: "Breed profiles: Goats card",
    src: "/images/stock/cattle-at-sunset.webp",
    alt: "Kuyash Goats", offPage: true,
  },
  {
    key: "services.livestock.products.beef",
    page: PAGE,
    label: "Products: Beef card",
    src: "/images/stock/unsplash-1546833998-877b37c2e5c6.webp",
    alt: "A staircase with numbers painted on the steps",
  },
  {
    key: "services.livestock.products.mutton",
    page: PAGE,
    label: "Products: Mutton card",
    src: "/images/stock/unsplash-1615937657715-bc7b4b7962c1.webp",
    alt: "A grilled steak in a pan with chips",
  },
  {
    key: "services.livestock.products.goat-meat",
    page: PAGE,
    label: "Products: Goat meat card",
    src: "/images/stock/unsplash-1504868584819-f8e8b4b6d7e3.webp",
    alt: "A laptop showing charts",
  },
  {
    key: "services.livestock.products.dairy",
    page: PAGE,
    label: "Products: Dairy card",
    src: "/images/stock/unsplash-1563636619-e9143da7973b.webp",
    alt: "A carton of milk beside a glass of milk",
  },
  {
    key: "services.livestock.gallery.1",
    page: PAGE,
    label: "Gallery: tall photo on the left",
    src: "/images/stock/harvest-workers.webp",
    alt: "Kuyash cattle", offPage: true,
  },
  {
    key: "services.livestock.gallery.2",
    page: PAGE,
    label: "Gallery: second photo",
    src: "/images/stock/wheat-field-sunset.webp",
    alt: "Pasture view", offPage: true,
  },
  {
    key: "services.livestock.gallery.3",
    page: PAGE,
    label: "Gallery: third photo",
    src: "/images/stock/mixed-vegetables.webp",
    alt: "Farm landscape", offPage: true,
  },
  {
    key: "services.livestock.gallery.4",
    page: PAGE,
    label: "Gallery: fourth photo",
    src: "/images/stock/soil-preparation.webp",
    alt: "Livestock feeding", offPage: true,
  },
  {
    key: "services.livestock.gallery.5",
    page: PAGE,
    label: "Gallery: fifth photo",
    src: "/images/backgrounds/khalahari.webp",
    alt: "Kuyash savannah grazing", offPage: true,
  },
  {
    key: "services.livestock.cta",
    page: PAGE,
    label: "Closing call to action, behind the text",
    src: "/images/stock/crop-rows.webp",
    alt: "", offPage: true,
  },
  {
    key: "services.livestock.share-card",
    page: PAGE,
    label: "Share card (WhatsApp, social links)",
    src: "/images/backgrounds/khalahari.webp",
    alt: "Goats feeding at a trough",
  },
];
