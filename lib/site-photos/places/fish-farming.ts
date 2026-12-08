import type { PhotoPlace } from "../types";

const PAGE = "Fish farming";

/** The Fish farming service page (`app/services/fish-farming/`). */
export const FISH_FARMING_PLACES: PhotoPlace[] = [
  {
    key: "services.fish-farming.hero",
    page: PAGE,
    label: "Hero, behind the title (a published page's own picture wins)",
    src: "/images/stock/clownfish.webp",
    alt: "A clownfish swimming",
  },
  {
    key: "services.fish-farming.operation",
    page: PAGE,
    label: "Operation overview: tall photo beside the text",
    src: "/images/stock/still-water-horizon.webp",
    alt: "Kuyash aquaculture operation", offPage: true,
  },
  {
    key: "services.fish-farming.species.catfish.backdrop",
    page: PAGE,
    label: "Species: faint background while African catfish is selected",
    src: "/images/stock/betta-fish.webp",
    alt: "African Catfish", offPage: true,
  },
  {
    key: "services.fish-farming.species.catfish.card",
    page: PAGE,
    label: "Species: African catfish photo card",
    src: "/images/stock/betta-fish.webp",
    alt: "A red betta fish",
  },
  {
    key: "services.fish-farming.species.tilapia.backdrop",
    page: PAGE,
    label: "Species: faint background while Nile tilapia is selected",
    src: "/images/stock/clownfish.webp",
    alt: "Nile Tilapia", offPage: true,
  },
  {
    key: "services.fish-farming.species.tilapia.card",
    page: PAGE,
    label: "Species: Nile tilapia photo card",
    src: "/images/stock/clownfish.webp",
    alt: "A clownfish swimming",
  },
  {
    key: "services.fish-farming.gallery.1",
    page: PAGE,
    label: "Gallery: photo 1 (large)",
    src: "/images/stock/clownfish.webp",
    alt: "Kuyash fisheries 1", offPage: true,
  },
  {
    key: "services.fish-farming.gallery.2",
    page: PAGE,
    label: "Gallery: photo 2",
    src: "/images/stock/betta-fish.webp",
    alt: "Kuyash fisheries 2", offPage: true,
  },
  {
    key: "services.fish-farming.gallery.3",
    page: PAGE,
    label: "Gallery: photo 3",
    src: "/images/stock/still-water-horizon.webp",
    alt: "Kuyash fisheries 3", offPage: true,
  },
  {
    key: "services.fish-farming.gallery.4",
    page: PAGE,
    label: "Gallery: photo 4 (large)",
    src: "/images/stock/mountains-above-cloud.webp",
    alt: "Kuyash fisheries 4", offPage: true,
  },
  {
    key: "services.fish-farming.gallery.5",
    page: PAGE,
    label: "Gallery: photo 5",
    src: "/images/stock/mixed-vegetables.webp",
    alt: "Kuyash fisheries 5", offPage: true,
  },
  {
    key: "services.fish-farming.gallery.6",
    page: PAGE,
    label: "Gallery: photo 6",
    src: "/images/stock/red-apples.webp",
    alt: "Kuyash fisheries 6", offPage: true,
  },
  {
    key: "services.fish-farming.cta",
    page: PAGE,
    label: "Closing call to action, faint behind the text",
    src: "/images/stock/red-apples.webp",
    alt: "", offPage: true,
  },
];
