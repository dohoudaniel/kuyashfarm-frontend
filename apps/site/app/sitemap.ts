import type { MetadataRoute } from "next";

import { fetchClassesPublic } from "@kuyash/api/academy";
import { fetchPosts } from "@/lib/api/blog";
import { fetchShowcaseList } from "@kuyash/api/showcase";
import { fetchCategoriesPublic, fetchProductsPublic } from "@kuyash/api/catalogue";
import { serviceHrefs } from "@kuyash/site-kit/lib/showcase";
import { SITE_URL } from "@/lib/site";
import { projectPaths } from "./projects/paths";

/**
 * sitemap.xml (A1 section 8; it was a 404).
 *
 * The marketing pages, plus the shop, classes and articles as the API has
 * them. Every API read is allowed to fail: an outage must cost the sitemap
 * its dynamic entries, not the whole file. Fallback blog articles (served
 * when the API is down) are left out, so a crawler is never told about
 * content the back office did not publish.
 *
 * Regenerated hourly; the shop changes more slowly than that.
 */
export const revalidate = 3600;

const STATIC_PATHS = [
  "",
  "/market",
  "/about",
  "/contact",
  "/categories",
  "/academy",
  "/academy/programs",
  "/blog",
  "/become-wholesaler",
  "/become-distributor",
  "/privacy",
  "/terms",
  "/cookies",
];

/** The API caps page_size at 100. A ceiling keeps a bad `pages` value finite. */
const PAGE_SIZE = 100;
const MAX_PAGES = 50;

async function settle<T>(promise: Promise<T>, fallback: T): Promise<T> {
  try {
    return await promise;
  } catch {
    return fallback;
  }
}

async function productEntries(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const result = await settle(fetchProductsPublic({ page, page_size: PAGE_SIZE }), null);
    if (!result) break;
    for (const product of result.results) {
      entries.push({ url: `${SITE_URL}/shop/${product.category_slug}/${product.slug}` });
    }
    if (page >= result.pages) break;
  }
  return entries;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, products, classes, blog, showcase] = await Promise.all([
    settle(fetchCategoriesPublic(), []),
    productEntries(),
    settle(fetchClassesPublic(), []),
    settle(fetchPosts(), { posts: [], live: false }),
    settle(fetchShowcaseList(), []),
  ]);
  // "What we are building" and every project page, records included (SP-3, SP-6).
  const projects = await projectPaths();

  return [
    ...STATIC_PATHS.map((path) => ({ url: `${SITE_URL}${path}` })),
    // Services (SP-3): the built-in pages plus every published service record.
    ...serviceHrefs(showcase).map((href) => ({ url: `${SITE_URL}${href}` })),
    ...projects.map((path) => ({ url: `${SITE_URL}${path}` })),
    ...categories.map((category) => ({ url: `${SITE_URL}/shop/${category.slug}` })),
    ...products,
    ...classes.map((cls) => ({ url: `${SITE_URL}/academy/classes/${cls.slug}` })),
    // Demo posts (staging's BLOG_DEMO_POSTS) are never listed: they are noindex.
    ...(blog.live
      ? blog.posts
          .filter((post) => !post.is_demo)
          .map((post) => ({ url: `${SITE_URL}/blog/${post.slug}`, lastModified: post.published_at }))
      : []),
  ];
}
