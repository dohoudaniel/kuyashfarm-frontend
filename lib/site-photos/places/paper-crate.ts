import type { PhotoPlace } from "../types";

const CHICKEN = "/images/stock/whole-chicken.webp";
const TRAYS = "/images/stock/unsplash-1569288063643-5d29ad64df09.webp";
const LINE = "/images/stock/unsplash-1565193566173-7a0ee3dbe261.webp";
const PAGE = "Paper crate manufacturing";

/** The Paper crate manufacturing service page (`/services/paper-crate-manufacturing`). */
export const PAPER_CRATE_PLACES: PhotoPlace[] = [
  { key: "services.paper-crate.hero", page: PAGE, label: "Hero, large product photograph on the left (a published page's own hero picture wins)", src: CHICKEN, alt: "Molded paper egg trays — Kuyash Paper Crate Manufacturing" },
  { key: "services.paper-crate.about", page: PAGE, label: "About, photograph in the left column", src: "/images/stock/brown-eggs.webp", alt: "Egg crate production line" },
  { key: "services.paper-crate.process.recycled-paper", page: PAGE, label: "Process circles, step 1: Recycled paper", src: "/images/stock/unsplash-1532996122724-e3c354a0b15b.webp", alt: "Recycled Paper" },
  { key: "services.paper-crate.process.pulping", page: PAGE, label: "Process circles, step 2: Pulping", src: "/images/stock/brown-eggs.webp", alt: "Pulping" },
  { key: "services.paper-crate.process.moulding", page: PAGE, label: "Process circles, step 3: Moulding", src: LINE, alt: "Moulding" },
  { key: "services.paper-crate.process.drying", page: PAGE, label: "Process circles, step 4: Drying", src: CHICKEN, alt: "Drying" },
  { key: "services.paper-crate.process.finished", page: PAGE, label: "Process circles, step 5: Finished crates", src: TRAYS, alt: "Finished Crates" },
  { key: "services.paper-crate.products.standard", page: PAGE, label: "Products: Standard egg trays", src: CHICKEN, alt: "Standard Egg Trays" },
  { key: "services.paper-crate.products.large", page: PAGE, label: "Products: Large egg trays", src: TRAYS, alt: "Large Egg Trays" },
  { key: "services.paper-crate.products.stackable", page: PAGE, label: "Products: Stackable trays", src: CHICKEN, alt: "Stackable Trays" },
  { key: "services.paper-crate.products.custom", page: PAGE, label: "Products: Custom designs", src: TRAYS, alt: "Custom Designs" },
  { key: "services.paper-crate.serve.poultry-farms", page: PAGE, label: "Who we serve: Poultry farms", src: "/images/stock/free-range-hens.webp", alt: "Poultry Farms" },
  { key: "services.paper-crate.serve.distributors", page: PAGE, label: "Who we serve: Egg distributors", src: CHICKEN, alt: "Egg Distributors" },
  { key: "services.paper-crate.serve.wholesale", page: PAGE, label: "Who we serve: Wholesale buyers", src: LINE, alt: "Wholesale Buyers" },
  { key: "services.paper-crate.serve.retailers", page: PAGE, label: "Who we serve: Retailers", src: TRAYS, alt: "Retailers" },
  { key: "services.paper-crate.cta", page: PAGE, label: "Closing green banner, faint photograph behind the text", src: "/images/stock/wheat-field-sunset.webp", alt: "" },
];
