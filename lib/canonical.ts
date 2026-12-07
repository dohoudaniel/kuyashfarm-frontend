import { SITE_URL } from "./site";

/**
 * A page's canonical URL, for its metadata's `alternates` (audit F5).
 *
 * Absolute, on the site's own origin, so a copy served from another host
 * (staging, a preview, `www.`) still names the production page. The path
 * only: filters, sort order and paging live in the query string and are the
 * same page, so they are dropped.
 *
 * Set per page, or in the layout of a client-component page that has no
 * child routes. `alternates` is inherited by every child that does not set
 * its own, so a canonical in a shared layout would point them all at one
 * address. `tests/canonical.test.ts` checks every indexable page.
 *
 *     export const metadata: Metadata = { alternates: canonical("/about") };
 */
export function canonical(path: string): { canonical: string } {
  const pathname = path.split(/[?#]/, 1)[0] || "/";
  return { canonical: `${SITE_URL}${pathname.startsWith("/") ? pathname : `/${pathname}`}` };
}
