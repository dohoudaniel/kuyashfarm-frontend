import type { PhotoPlace } from "../types";

/** Blog page places (CMS-8). Article covers come from the API, not here. */
export const BLOG_PLACES: PhotoPlace[] = [
  {
    key: "blog.hero",
    page: "Blog",
    label: "Hero, faint photograph behind the title",
    src: "/images/stock/mixed-vegetables.webp",
    alt: "Farm field",
  },
];
