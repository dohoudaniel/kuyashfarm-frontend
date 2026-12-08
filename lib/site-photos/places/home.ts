import type { PhotoPlace } from "../types";

/**
 * Home page places (CMS-8): the share card, the hero slideshow and the "What
 * we grow" cards. The brochure sections that had places of their own (our
 * story, our people, the academy band, visit the farm, and the sections built
 * but not shown) were removed from the home page in HN-7, and their places
 * with them.
 */
export const HOME_PLACES: PhotoPlace[] = [
  {
    key: "home.share-card",
    page: "Home",
    label: "Share card (WhatsApp, social links)",
    src: "/images/stock/maize-seedlings.webp",
    alt: "Kuyash Integrated Farm",
  },
  { key: "home.hero.1", page: "Home", label: "Hero slideshow: slide 1", src: "/images/backgrounds/hero-kuyash.webp", alt: "" },
  { key: "home.hero.2", page: "Home", label: "Hero slideshow: slide 2", src: "/images/backgrounds/hero-transition.webp", alt: "" },
  { key: "home.hero.3", page: "Home", label: "Hero slideshow: slide 3", src: "/images/backgrounds/chinesecarbage.webp", alt: "" },
  { key: "home.hero.4", page: "Home", label: "Hero slideshow: slide 4", src: "/images/backgrounds/sunset.webp", alt: "" },
  { key: "home.hero.5", page: "Home", label: "Hero slideshow: slide 5", src: "/images/backgrounds/dam.webp", alt: "" },
  { key: "home.services.crop-vegetable-production", page: "Home", label: "What we grow: Crop Production card", src: "/images/stock/maize-seedlings.webp", alt: "Crop Production" },
  { key: "home.services.fish-farming", page: "Home", label: "What we grow: Fisheries & Aquaculture card", src: "/images/stock/clownfish.webp", alt: "Fisheries & Aquaculture" },
  { key: "home.services.livestock", page: "Home", label: "What we grow: Livestock card", src: "/images/stock/cattle-at-sunset.webp", alt: "Livestock" },
  { key: "home.services.poultry", page: "Home", label: "What we grow: Poultry card", src: "/images/stock/free-range-hens.webp", alt: "Poultry" },
  { key: "home.services.palm-oil-production", page: "Home", label: "What we grow: Palm Oil Production card", src: "/images/stock/unsplash-1474979266404-7eaacbcd87c5.webp", alt: "Palm Oil Production" },
  { key: "home.services.groundnut-oil-production", page: "Home", label: "What we grow: Groundnut Oil Production card", src: "/images/stock/unsplash-1599599810694-b5b37304c041.webp", alt: "Groundnut Oil Production" },
  { key: "home.services.paper-crate-manufacturing", page: "Home", label: "What we grow: Paper Crate Manufacturing card", src: "/images/stock/unsplash-1565193566173-7a0ee3dbe261.webp", alt: "Paper Crate Manufacturing" },
  {
    key: "home.services.other",
    page: "Home",
    label: "What we grow: card for a division added in the back office without its own photograph",
    src: "/images/stock/maize-seedlings.webp",
    alt: "A service at Kuyash Integrated Farm",
  },
];
