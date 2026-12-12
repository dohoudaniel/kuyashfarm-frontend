/**
 * Everything a `/services/<slug>` page needs, fetched on the server (SP-3).
 *
 * A slug is served when it is built in or has a published SERVICE record;
 * anything else is null, and the page answers 404. Every read degrades: with
 * the API down a built-in page still renders, from its built-in content, with
 * an enquiry in place of products it cannot list.
 */

import { fetchCategoriesPublic, fetchProductsPublic } from "@kuyash/api/catalogue";
import { fetchShowcaseRecord, type ShowcaseRecord } from "@kuyash/api/showcase";
import type { Product } from "@kuyash/api/types";
import { builtInService, type BuiltInService } from "@kuyash/site-kit/data/services-builtin";

import { PRODUCE_SHOWN, categorySlugFor, serviceView, type ServiceCategory, type ServiceView } from "@kuyash/site-kit/showcase/service/view";

/** A slug as staff can type one; anything else is not looked up at all. */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface LoadedService {
  builtIn: BuiltInService | undefined;
  record: ShowcaseRecord | null;
  view: ServiceView;
  products: Product[];
}

async function settle<T>(promise: Promise<T>, fallback: T): Promise<T> {
  try {
    return await promise;
  } catch {
    return fallback;
  }
}

/**
 * The service record for a slug, or null (none, or a project's). A built-in
 * service also gets null when the API is down or rate-limiting, and shows its
 * own content; any other slug throws then, rather than becoming a cached 404
 * (P8-A-1).
 */
export async function serviceRecord(slug: string): Promise<ShowcaseRecord | null> {
  if (!SLUG.test(slug)) return null;
  const record = await fetchShowcaseRecord(slug, { builtIn: Boolean(builtInService(slug)) });
  return record?.kind === "SERVICE" ? record : null;
}

/**
 * The category to sell from, with its name. The record's arrives named; a
 * built-in default is named from the shop's categories, and one the shop does
 * not have (hidden, renamed, or the API down) means no category.
 */
async function resolveCategory(
  record: ShowcaseRecord | null,
  builtIn: BuiltInService | undefined,
): Promise<ServiceCategory | null> {
  if (record?.shop_category) return record.shop_category;
  const slug = categorySlugFor(record, builtIn);
  if (!slug) return null;
  const categories = await settle(fetchCategoriesPublic(), []);
  const found = categories.find((category) => category.slug === slug);
  return found ? { slug: found.slug, name: found.name } : null;
}

export async function loadService(slug: string): Promise<LoadedService | null> {
  const builtIn = builtInService(slug);
  const record = await serviceRecord(slug);
  if (!builtIn && !record) return null;

  const category = await resolveCategory(record, builtIn);
  const products = category
    ? await settle(
        fetchProductsPublic({ category: category.slug, in_stock: true, page_size: PRODUCE_SHOWN * 3 }).then((page) => page.results),
        [] as Product[],
      )
    : [];

  return { builtIn, record, view: serviceView(slug, record, builtIn, category), products };
}
