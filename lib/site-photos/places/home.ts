import type { PhotoPlace } from "../types";

/**
 * Home page places (CMS-8): the share card, the hero slideshow, the services
 * cards, and the story sections DESIGN's home page had (spec 22, restored on
 * 10 December 2026 after HN-7 removed them). The story photographs start as
 * DESIGN's pictures, self-hosted, except three that showed something else
 * (wheelie bins as "farm workers", young children as academy students, a
 * market stall as "an aerial view"), swapped for closer stock by the owner's
 * choice. Staff replace any of them with the farm's own.
 * Alt text says what a picture shows, never that stock people are our team.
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
  { key: "home.origin", page: "Home", label: "Our beginning: photograph beside the story", src: "/images/stock/crop-rows.webp", alt: "Rows of young crops across a field at sunrise" },
  { key: "home.people.1", page: "Home", label: "Our people: first photograph", src: "/images/stock/farmers-in-field.webp", alt: "Farmers bent over their work in a green field" },
  { key: "home.people.2", page: "Home", label: "Our people: second photograph", src: "/images/stock/harvest-workers.webp", alt: "Pickers carrying crates through a field" },
  { key: "home.people.3", page: "Home", label: "Our people: third photograph", src: "/images/stock/hands-together.webp", alt: "Many hands joined in a circle" },
  { key: "home.academy", page: "Home", label: "Kuyash Academy band: photograph", src: "/images/stock/seedling-trays.webp", alt: "Seedlings growing in pots" },
  { key: "home.visit", page: "Home", label: "Come see what we are growing: background", src: "/images/stock/wheat-field-sunset.webp", alt: "" },
  {
    key: "home.services.other",
    page: "Home",
    label: "What we grow: card for a division added in the back office without its own photograph",
    src: "/images/stock/maize-seedlings.webp",
    alt: "A service at Kuyash Integrated Farm",
  },
];
