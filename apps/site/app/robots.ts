import type { MetadataRoute } from "next";

import { SITE_URL, indexable } from "@/lib/site";

/**
 * robots.txt (A1 section 8; it was a 404).
 *
 * Account and checkout pages are kept out. They are `noindex` as well, but a
 * crawler that never fetches them costs the API nothing.
 *
 * `/admin` and `/driver` are deliberately **not** listed. They are `noindex`
 * already, and naming them in a public file would advertise the paths that
 * `e2e/disclosure.spec.ts` keeps out of every script an anonymous visitor
 * loads.
 *
 * Anywhere but production (staging, the old MVP project, previews) it shuts
 * every crawler out and names no sitemap (`lib/site.ts` `isIndexable`).
 */
export default function robots(): MetadataRoute.Robots {
  if (!indexable()) {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/checkout",
          "/orders",
          "/profile",
          "/saved",
          "/academy/dashboard",
          "/academy/registrations",
          "/verify-email",
          "/reset-password",
          "/accept-invitation",
          "/newsletter",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
