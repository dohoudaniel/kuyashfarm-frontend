import type { NextConfig } from "next";

import {
  NOINDEX_HEADER,
  SHARED_PACKAGES,
  devOrigins,
  imagesConfig,
  publicEnv,
  securityHeaders,
} from "@kuyash/config/next";

import { appOrigin } from "@kuyash/auth/destination";

import { sentryConnectOrigin } from "./lib/observability/sentry";
import { indexable } from "./lib/site";

/**
 * The public variables, their old `NEXT_PUBLIC_` names, the image hosts, the
 * security headers and the content security policy are shared by every app
 * and live in `packages/config/next.ts` (SA-2). Their reasoning is there.
 */
export { PUBLIC_ENV } from "@kuyash/config/next";

/**
 * The back office's old addresses on the site (SA-6, step one). Once an app's
 * address is set, its pages move there with their path, permanently, so
 * bookmarks and emailed links keep working. Unset, the site keeps its own
 * back office: production is unchanged until its apps are live. Step two
 * removes the back-office pages from the site.
 */
function backOfficeRedirects() {
  const admin = appOrigin(process.env.ADMIN_APP_URL);
  const driver = appOrigin(process.env.DRIVER_APP_URL);
  return [
    // Before the general rule: the oldest address goes straight to its screen.
    {
      source: "/admin/wholesale-applications",
      destination: admin ? `${admin}/applications` : "/admin/applications",
      permanent: Boolean(admin),
    },
    ...(admin
      ? [
          { source: "/admin", destination: `${admin}/`, permanent: true },
          { source: "/admin/:path*", destination: `${admin}/:path*`, permanent: true },
        ]
      : []),
    ...(driver
      ? [
          { source: "/driver", destination: `${driver}/`, permanent: true },
          { source: "/driver/:path*", destination: `${driver}/:path*`, permanent: true },
        ]
      : []),
  ];
}

const nextConfig: NextConfig = {
  // The shared packages ship TypeScript source; Next compiles them with the
  // app (SA-1, spec 23).
  transpilePackages: SHARED_PACKAGES,
  // No X-Powered-By: it only helps someone matching sites to a known fault.
  poweredByHeader: false,
  allowedDevOrigins: devOrigins(),

  // Built into the browser bundle: see PUBLIC_ENV above.
  env: publicEnv(),

  /*
   * Next 16 refuses to optimise an image hosted on a private IP, and answers
   * **400 Bad Request** when you ask it to. It is an SSRF defence and a good
   * one: the optimiser fetches any URL a page hands it, so on a deployed
   * service that is a way to make the server read things on its own network
   * and hand them back.
   *
   * In development it is also unconditionally wrong. The API is Django on
   * `localhost:8000`, or under WSL on the VM's `172.30.x.x` — both private
   * by definition — so *every* uploaded photograph fails, and it fails
   * looking like something else entirely. The optimiser answers
   * `"url" parameter is not allowed`, which names the query string and
   * reads exactly like a `remotePatterns` mismatch; hours can go into
   * checking a hostname list that was correct all along. The behaviour is
   * new in 16.0.0, so it also arrives as a regression on an upgrade rather
   * than as something that never worked.
   *
   * `NODE_ENV`, not an environment variable of our own. There is no
   * legitimate production deployment where the API is on a private address
   * this server can reach, so this must not be switchable by getting a
   * variable wrong — and `next build` sets NODE_ENV=production itself.
   */
  // Shared with every app: packages/config/next.ts imagesConfig().
  images: imagesConfig(),

  /**
   * Links in DESIGN's pages that have no page behind them here.
   *
   * DESIGN's markup links to a shop index (`/shop/all`) and a services index
   * (`/services`) that exist in neither repository. Redirects keep that markup
   * untouched instead of editing a dozen pages: the catalogue index is
   * `/shop`, and the services overview is the homepage section. `/market` and
   * `/categories` were shop fronts of their own until 26 December 2026
   * (A4 UX-14); emails already sent link to `/categories`.
   * `/admin/wholesale-applications` was DESIGN's mock screen; the real one is
   * `/admin/applications`. Not permanent, so the targets can change later.
   */
  async redirects() {
    return [
      { source: "/shop/all", destination: "/shop", permanent: false },
      { source: "/market", destination: "/shop", permanent: false },
      { source: "/categories", destination: "/shop", permanent: false },
      { source: "/services", destination: "/#services", permanent: false },
      ...backOfficeRedirects(),
    ];
  },

  async headers() {
    return [
      {
        // Everything. A header that applies to most routes protects nothing —
        // an attacker picks the route it does not apply to.
        source: "/:path*",
        headers: [
          // Clickjacking, sniffing, referrer, permissions, HSTS and the CSP:
          // packages/config/next.ts securityHeaders(), shared with every app.
          ...securityHeaders([sentryConnectOrigin(process.env.SENTRY_DSN)]),
          // Off production, every response refuses indexing at the HTTP
          // level too: robots.txt only stops crawlers that read it, and a
          // link to staging from anywhere is enough to get it listed.
          ...(indexable() ? [] : [NOINDEX_HEADER]),
        ],
      },
      {
        // The back office additionally refuses to be indexed at the HTTP
        // level. The route already sets `robots: noindex` in its metadata, but
        // that only reaches a crawler that renders HTML.
        source: "/admin/:path*",
        headers: [NOINDEX_HEADER],
      },
    ];
  },
};

export default nextConfig;
