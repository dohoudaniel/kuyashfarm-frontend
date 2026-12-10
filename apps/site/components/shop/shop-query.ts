/**
 * Search, sort and the in-stock filter for a category grid (SH-5).
 *
 * They live in the URL — `q`, `sort`, `stock=1` — so the back button and a
 * shared link keep them. Applied in the browser over the category's products
 * rather than by the API: the prices a verified wholesaler sees are their own
 * (`unit_price`), and the API's `ordering` only knows the retail `base_price`.
 */

import type { Product } from "@kuyash/api/types";

export type ShopSort = "" | "price-asc" | "price-desc" | "name";

export interface ShopQuery {
  q: string;
  sort: ShopSort;
  inStock: boolean;
}

export const EMPTY_QUERY: ShopQuery = { q: "", sort: "", inStock: false };

export const SORT_OPTIONS: { value: ShopSort; label: string }[] = [
  { value: "", label: "Default" },
  { value: "price-asc", label: "Price, low to high" },
  { value: "price-desc", label: "Price, high to low" },
  { value: "name", label: "Name, A to Z" },
];

const SORTS = new Set<string>(SORT_OPTIONS.map((option) => option.value));

export function readQuery(params: URLSearchParams): ShopQuery {
  const sort = params.get("sort") ?? "";
  return {
    q: params.get("q") ?? "",
    sort: (SORTS.has(sort) ? sort : "") as ShopSort,
    inStock: params.get("stock") === "1",
  };
}

/** The query string for `query`, keeping any other parameters in `base`. */
export function writeQuery(query: ShopQuery, base: URLSearchParams = new URLSearchParams()): string {
  const params = new URLSearchParams(base);
  for (const key of ["q", "sort", "stock"]) params.delete(key);
  if (query.q) params.set("q", query.q);
  if (query.sort) params.set("sort", query.sort);
  if (query.inStock) params.set("stock", "1");
  const text = params.toString();
  return text ? `?${text}` : "";
}

export function isFiltered(query: ShopQuery): boolean {
  return query.q.trim() !== "" || query.inStock;
}

/** The products to show, in order. Never mutates `products`. */
export function applyQuery<T extends Pick<Product, "name" | "unit_price" | "available_stock">>(
  products: readonly T[],
  query: ShopQuery,
): T[] {
  const needle = query.q.trim().toLowerCase();
  const shown = products.filter(
    (product) =>
      (!needle || product.name.toLowerCase().includes(needle)) && (!query.inStock || product.available_stock > 0),
  );
  // Comparing two prices only; nothing is computed from them.
  const price = (product: T) => Number(product.unit_price);
  switch (query.sort) {
    case "price-asc":
      return shown.sort((a, b) => price(a) - price(b));
    case "price-desc":
      return shown.sort((a, b) => price(b) - price(a));
    case "name":
      return shown.sort((a, b) => a.name.localeCompare(b.name));
    default:
      return shown;
  }
}
