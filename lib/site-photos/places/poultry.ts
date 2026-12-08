import type { PhotoPlace } from "../types";

const HENS = "/images/stock/free-range-hens.webp";
const HOUSE = "/images/stock/unsplash-1589923188651-268a9765e432.webp";

/** The Poultry service page (`/services/poultry`). */
export const POULTRY_PLACES: PhotoPlace[] = [
  { key: "services.poultry.hero.background", page: "Poultry", label: "Hero, faint photograph behind the title", src: HENS, alt: "", offPage: true },
  { key: "services.poultry.hero.feature", page: "Poultry", label: "Hero, photograph on the right (a published page's own hero picture wins)", src: HOUSE, alt: "Chicks under a heat lamp in a brooder" },
  { key: "services.poultry.overview", page: "Poultry", label: "Overview, photograph above the operations panel", src: HOUSE, alt: "Kuyash poultry house interior", offPage: true },
  { key: "services.poultry.products.broiler", page: "Poultry", label: "Products: Broiler chicken card", src: HENS, alt: "Brown hens in a yard" },
  { key: "services.poultry.products.eggs", page: "Poultry", label: "Products: Table eggs card", src: "/images/stock/whole-chicken.webp", alt: "A raw whole chicken on a wooden board" },
  { key: "services.poultry.products.guinea-fowl", page: "Poultry", label: "Products: Guinea fowl card", src: HENS, alt: "Brown hens in a yard" },
  { key: "services.poultry.journey.chicks", page: "Poultry", label: "Production journey, stage 1: day-old chicks", src: HENS, alt: "Day-old chicks at Kuyash", offPage: true },
  { key: "services.poultry.journey.housing", page: "Poultry", label: "Production journey, stage 2: housing and feed", src: HENS, alt: "Poultry housing at Kuyash", offPage: true },
  { key: "services.poultry.journey.vet", page: "Poultry", label: "Production journey, stage 3: veterinary care", src: HOUSE, alt: "Poultry health management", offPage: true },
  { key: "services.poultry.journey.dispatch", page: "Poultry", label: "Production journey, stage 4: harvest and dispatch", src: HENS, alt: "Poultry processing and dispatch", offPage: true },
  { key: "services.poultry.gallery.1", page: "Poultry", label: "Gallery, top row, wide photograph", src: HENS, alt: "Kuyash poultry house", offPage: true },
  { key: "services.poultry.gallery.2", page: "Poultry", label: "Gallery, top row, tall photograph", src: HENS, alt: "Kuyash broiler chicken", offPage: true },
  { key: "services.poultry.gallery.3", page: "Poultry", label: "Gallery, bottom row, left", src: HENS, alt: "Fresh eggs from Kuyash", offPage: true },
  { key: "services.poultry.gallery.4", page: "Poultry", label: "Gallery, bottom row, middle", src: HOUSE, alt: "Day-old chicks at Kuyash", offPage: true },
  { key: "services.poultry.gallery.5", page: "Poultry", label: "Gallery, bottom row, right", src: HENS, alt: "Guinea fowl at Kuyash", offPage: true },
  { key: "services.poultry.cta", page: "Poultry", label: "Closing call to action, photograph behind the text", src: HENS, alt: "", offPage: true },
];
