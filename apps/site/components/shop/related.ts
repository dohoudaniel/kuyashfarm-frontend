/**
 * Which related items a product page suggests (SH-6): up to four from the same
 * category, in stock first, never the product itself. For a sold-out product,
 * only items in stock. A plain module, so the server page can call it.
 */

import type { Product } from "@kuyash/api/types";

const LIMIT = 4;

export function pickRelated<T extends Pick<Product, "slug" | "available_stock">>(
  products: readonly T[],
  currentSlug: string,
  soldOut: boolean,
): T[] {
  const others = products.filter((product) => product.slug !== currentSlug);
  const inStock = others.filter((product) => product.available_stock > 0);
  const out = others.filter((product) => product.available_stock <= 0);
  return (soldOut ? inStock : [...inStock, ...out]).slice(0, LIMIT);
}
