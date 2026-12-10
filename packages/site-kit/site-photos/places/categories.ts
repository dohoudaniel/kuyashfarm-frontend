import type { PhotoPlace } from "../types";

/**
 * Shop categories (route comparison, 8 December). DESIGN's photograph for
 * each category it ships, keyed by the API's slug. A category's own image,
 * uploaded with the category, wins; a category not listed here shows its
 * own image or a text tile.
 */
const tile = (slug: string, name: string, src: string, alt: string): PhotoPlace => ({
  key: `categories.${slug}`,
  page: "Shop categories",
  label: `${name} tile`,
  src,
  alt,
});

export const CATEGORY_PLACES: PhotoPlace[] = [
  tile("vegetables", "Vegetables", "/images/stock/vegetable-salad-bowl.webp", "A bowl of fresh vegetables: tomatoes, carrots, cabbage and greens"),
  tile("fruits", "Fruits", "/images/stock/tropical-fruit-flatlay.webp", "Pawpaw, pineapple, oranges, grapes and other fresh fruit"),
  tile("poultry", "Poultry", "/images/stock/free-range-hens.webp", "Free-range hens"),
  tile("dairy", "Dairy", "/images/stock/unsplash-1563636619-e9143da7973b.webp", "Fresh dairy produce"),
  tile("grains", "Grains", "/images/stock/grain-close-up.webp", "Grain, close up"),
  tile("fishery", "Fishery", "/images/stock/clownfish.webp", "Fish in clear water"),
];
