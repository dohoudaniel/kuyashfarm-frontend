/**
 * The site's public origin, for anything that needs an absolute URL:
 * `metadataBase` in the root layout, `robots.txt` and `sitemap.xml`.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://kuyashfarm.com").replace(/\/$/, "");

/** The only origins search engines may index. */
const PRODUCTION_ORIGINS = new Set(["https://kuyashfarm.com", "https://www.kuyashfarm.com"]);

/**
 * Whether a build for `siteUrl` may be indexed by search engines.
 *
 * Only when the build says, explicitly, that it is the production site.
 * Staging, the old MVP project, previews and local builds are hidden, and so
 * is a production build missing `NEXT_PUBLIC_SITE_URL`: that mistake costs one
 * deploy's search traffic, where the opposite default lets a copy of the shop
 * be listed beside the real one. `tests/staging-noindex.test.ts`.
 */
export function isIndexable(siteUrl: string | undefined): boolean {
  if (!siteUrl) return false;
  return PRODUCTION_ORIGINS.has(siteUrl.replace(/\/$/, ""));
}

/** For this build. Read at call time, so tests can change the environment. */
export function indexable(): boolean {
  return isIndexable(process.env.NEXT_PUBLIC_SITE_URL);
}

/** The root layout's `robots` metadata for this build. */
export function robotsMetadata() {
  return indexable()
    ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" as const } }
    : { index: false, follow: false, googleBot: { index: false, follow: false } };
}
