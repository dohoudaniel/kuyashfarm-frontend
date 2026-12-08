/**
 * Cache tags for public API reads (Phase 6, CMS-1).
 *
 * The backend names these same tags when it asks `/api/revalidate` to expire
 * them after a back-office save (kuyashfarm-backend `core/revalidation.py`).
 * A tag spelled differently on the two sides fails silently: the edit only
 * appears when the time-based window runs out. Change both or neither.
 */
export const TAGS = {
  products: "products",
  product: (slug: string) => `product:${slug}`,
  categories: "categories",
  blog: "blog",
  blogPost: (slug: string) => `blog:${slug}`,
  academy: "academy",
  config: "config",
  /** Delivery areas and rates (SH-2): expired when a shipping rule changes. */
  delivery: "delivery",
  /** Service and project records (CMS-6/7): menus and lists. */
  services: "services",
  service: (slug: string) => `service:${slug}`,
  /** The site's own photographs (CMS-8): one fetch in the root layout. */
  sitePhotos: "site-photos",
} as const;
