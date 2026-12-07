import type { PhotoPlace } from "../types";

const PAGE = "Palm oil production";

/** The Palm oil production service page (`app/services/palm-oil-production/`). */
export const PALM_OIL_PLACES: PhotoPlace[] = [
  {
    key: "services.palm-oil.hero",
    page: PAGE,
    label: "Hero, photo beside the title (a published page's own picture wins)",
    src: "/images/stock/unsplash-1474979266404-7eaacbcd87c5.webp",
    alt: "Palm oil production — Kuyash Integrated Farm",
  },
  {
    key: "services.palm-oil.intro",
    page: PAGE,
    label: "Introducing Kuyash palm oil: photo beside the text",
    src: "/images/stock/wheat-field-sunset.webp",
    alt: "Kuyash palm oil plantation",
  },
  {
    key: "services.palm-oil.value-chain.upstream",
    page: PAGE,
    label: "Value chain wheel: Upstream segment (plantation)",
    src: "/images/stock/wheat-field-sunset.webp",
    alt: "",
  },
  {
    key: "services.palm-oil.value-chain.processing",
    page: PAGE,
    label: "Value chain wheel: Processing segment",
    src: "/images/stock/unsplash-1515543904379-3d757afe72e4.webp",
    alt: "",
  },
  {
    key: "services.palm-oil.value-chain.downstream",
    page: PAGE,
    label: "Value chain wheel: Downstream segment (oil)",
    src: "/images/stock/unsplash-1474979266404-7eaacbcd87c5.webp",
    alt: "",
  },
  {
    key: "services.palm-oil.products.cpo",
    page: PAGE,
    label: "Products: Crude palm oil (CPO) card",
    src: "/images/stock/unsplash-1474979266404-7eaacbcd87c5.webp",
    alt: "Crude Palm Oil (CPO)",
  },
  {
    key: "services.palm-oil.products.palm-kernel",
    page: PAGE,
    label: "Products: Palm kernel card",
    src: "/images/stock/unsplash-1515543904379-3d757afe72e4.webp",
    alt: "Palm Kernel",
  },
  {
    key: "services.palm-oil.products.pko",
    page: PAGE,
    label: "Products: Palm kernel oil (PKO) card",
    src: "/images/stock/unsplash-1474979266404-7eaacbcd87c5.webp",
    alt: "Palm Kernel Oil (PKO)",
  },
  {
    key: "services.palm-oil.why.wide",
    page: PAGE,
    label: "Why Kuyash: wide photo above the two squares",
    src: "/images/stock/wheat-field-sunset.webp",
    alt: "Palm oil plantation management",
  },
  {
    key: "services.palm-oil.why.left",
    page: PAGE,
    label: "Why Kuyash: left square photo",
    src: "/images/stock/unsplash-1515543904379-3d757afe72e4.webp",
    alt: "Palm kernels",
  },
  {
    key: "services.palm-oil.why.right",
    page: PAGE,
    label: "Why Kuyash: right square photo",
    src: "/images/stock/unsplash-1474979266404-7eaacbcd87c5.webp",
    alt: "Palm oil products",
  },
  {
    key: "services.palm-oil.cta",
    page: PAGE,
    label: "Closing call to action, faint behind the text",
    src: "/images/stock/maize-seedlings.webp",
    alt: "",
  },
];
