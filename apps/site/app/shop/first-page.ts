/**
 * The market's first products, fetched on the server so they arrive with the
 * page. A slow phone waited 7.5 seconds for them (A4 UX-13).
 *
 * Retail prices, from the shared cache; `AccountShop` asks again for somebody
 * whose prices are their own. A search is left to the browser: each made-up
 * one would be a new call from the allowance the whole site shares.
 */

import { fetchCategoriesPublic, fetchProductsPublic } from "@kuyash/api/catalogue";
import type { Category, Paginated, Product } from "@kuyash/api/types";

export const PAGE_SIZE = 24;

export interface FirstPage {
  category: string;
  categories: Category[];
  page: Paginated<Product>;
}

export type ShopParams = Record<string, string | string[] | undefined>;

/** Null when the browser should ask for itself. */
export async function firstPage({ category = "", search }: ShopParams): Promise<FirstPage | null> {
  if (search || typeof category !== "string") return null;
  try {
    const everything = category === "";
    const [categories, all] = await Promise.all([
      fetchCategoriesPublic(),
      everything ? fetchProductsPublic({ category: undefined, page: 1, page_size: PAGE_SIZE }) : null,
    ]);
    if (!everything && !categories.some(({ slug }) => slug === category)) return null;
    const page = all ?? (await fetchProductsPublic({ category, page: 1, page_size: PAGE_SIZE }));
    // Empty may mean "the API is down" here; the browser can tell the two apart.
    return page.results.length > 0 ? { category, categories, page } : null;
  } catch {
    return null;
  }
}
