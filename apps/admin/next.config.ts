import type { NextConfig } from "next";

import {
  NOINDEX_HEADER,
  SHARED_PACKAGES,
  devOrigins,
  imagesConfig,
  publicEnv,
  securityHeaders,
} from "@kuyash/config/next";
import { sentryConnectOrigin } from "@kuyash/config/observability/sentry";

/**
 * admin.kuyashfarm.com: the whole back office, for administrators (spec 23, SA-2).
 *
 * The headers, the content security policy and the public variables are the
 * site's, from packages/config. Every response refuses indexing: there is
 * nothing here for a search engine, and an indexed address advertises the
 * back office.
 *
 * Sign-in and every public page are on the site, so a production build needs
 * SITE_URL; without it those links would point at this host.
 */
if (process.env.NODE_ENV === "production" && !process.env.SITE_URL) {
  throw new Error("SITE_URL is not set. The admin app links to the site for sign-in, e.g. https://kuyashfarm.com.");
}

const nextConfig: NextConfig = {
  transpilePackages: SHARED_PACKAGES,
  // No X-Powered-By: it only helps someone matching sites to a known fault.
  poweredByHeader: false,
  allowedDevOrigins: devOrigins(),
  env: publicEnv(),
  images: imagesConfig(),

  /**
   * The site's photographs (the service and project previews, site-photo
   * defaults) live in the site's public/ folder. They are served from the
   * site rather than copied into every app.
   */
  async rewrites() {
    const site = process.env.SITE_URL;
    return site ? [{ source: "/images/:path*", destination: `${site}/images/:path*` }] : [];
  },

  async headers() {
    return [{ source: "/:path*", headers: [...securityHeaders([sentryConnectOrigin(process.env.SENTRY_DSN)]), NOINDEX_HEADER] }];
  },
};

export default nextConfig;
