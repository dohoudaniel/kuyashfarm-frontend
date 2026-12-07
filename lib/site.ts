/**
 * The site's public origin, for anything that needs an absolute URL:
 * `metadataBase` in the root layout, `robots.txt` and `sitemap.xml`.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://kuyashfarm.com").replace(/\/$/, "");
