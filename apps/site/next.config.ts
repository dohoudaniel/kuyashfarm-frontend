import { networkInterfaces } from "node:os";

import type { NextConfig } from "next";

import { sentryConnectOrigin } from "./lib/observability/sentry";
import { indexable } from "./lib/site";

/**
 * The variables the browser code reads, by their plain names (owner decision,
 * 10 December 2026): `API_URL`, not `NEXT_PUBLIC_API_URL`.
 *
 * **They are still public.** Every one is built into the JavaScript every
 * visitor downloads (`env` below), because the browser needs them: it calls
 * the API, so it must know where the API is. Nothing secret belongs here, and
 * `scripts/check-bundle-secrets.mjs` still fails a build that ships one.
 *
 * Each old `NEXT_PUBLIC_` name is still read when the new one is unset, so a
 * Vercel project not yet renamed keeps building the same site. Copied into
 * `process.env` first, so config-time reads below (images, CSP, robots) see
 * the same value the bundle gets.
 */
export const PUBLIC_ENV = [
  "API_URL",
  "SITE_URL",
  "GOOGLE_CLIENT_ID",
  "SESSION_HINT_COOKIE",
  "SENTRY_DSN",
  "SENTRY_ENVIRONMENT",
  "SENTRY_TRACES_SAMPLE_RATE",
] as const;

for (const name of PUBLIC_ENV) {
  const legacy = process.env[`NEXT_PUBLIC_${name}`];
  if (!process.env[name] && legacy) process.env[name] = legacy;
}

/** Only the ones set: an unset variable stays `undefined`, as code expects. */
function publicEnv(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of PUBLIC_ENV) {
    const value = process.env[name];
    if (value) out[name] = value;
  }
  return out;
}

/**
 * Where `next/image` is allowed to load from.
 *
 * Anything not listed is blocked, and the failure mode is a broken image with
 * an error only in the server log — so a photograph uploaded through the back
 * office would appear to upload fine and then simply not render, with nothing
 * on the page saying why.
 *
 * The API's own host has to be here because uploaded product photographs are
 * served from it: from Supabase Storage in production, and from Django's
 * `/media/` in development, which is a *different origin* to the Next dev
 * server. Deriving it from `API_URL` keeps the two in step,
 * including under WSL where that value is the VM's IP rather than localhost.
 *
 * **In development, the configured value alone is not enough.** It is read
 * once at startup, so editing `.env.local` while the server runs leaves this
 * list describing the previous value — and pointing the app at `localhost`,
 * which is an entirely ordinary thing to do, drops the VM's own address even
 * after a restart. Either way the optimiser answers `400 "url" parameter is
 * not allowed`: a status that names the *query string* for what is really a
 * configuration mismatch, on a request the page made rather than one anybody
 * typed. Development therefore allows every address this machine answers on,
 * which is the same set `allowedDevOrigins` needs and is not a widening —
 * these are addresses the API is already reachable at.
 *
 * Production gets the configured host and nothing else. `next build` bakes it
 * in, there is no `.env.local` to drift, and a deployment's API host is not a
 * property of the machine Next happens to run on.
 */
function apiImagePatterns(): NonNullable<NextConfig["images"]>["remotePatterns"] {
  const configured = process.env.API_URL ?? "http://localhost:8000/api/v1";

  let api: URL;
  try {
    api = new URL(configured);
  } catch {
    // A malformed value must not take the build down over image config;
    // `resolveApiBaseUrl` in lib/api/client.ts already fails loudly for it.
    return [];
  }

  const protocol = api.protocol.replace(":", "") as "http" | "https";
  const patterns = [{ protocol, hostname: api.hostname, port: api.port, pathname: "/**" }];

  // In development, the same host list `devOrigins()` builds, on the API's
  // port. See the note below on why the configured value alone is not enough.
  if (process.env.NODE_ENV !== "production") {
    for (const hostname of localHostnames()) {
      if (hostname !== api.hostname) {
        patterns.push({ protocol, hostname, port: api.port, pathname: "/**" });
      }
    }
  }

  return patterns;
}

/**
 * Every address this machine answers on: loopback plus each non-internal IPv4.
 *
 * Shared by `apiImagePatterns` and `devOrigins` because they are two halves of
 * one question — which addresses a browser might legitimately reach this
 * machine at — and the bug both exist to prevent is the *same* bug, which has
 * now been fixed twice.
 *
 * A network address is a fact about the machine, so it is asked of the
 * machine. This also survives the WSL IP changing on every Windows reboot,
 * which a hardcoded value does not.
 */
function localHostnames(): string[] {
  const hosts = new Set(["localhost", "127.0.0.1"]);

  for (const addresses of Object.values(networkInterfaces())) {
    for (const address of addresses ?? []) {
      // Non-internal IPv4 only: under WSL that is the VM address Windows
      // reaches this machine on, which is exactly the one being blocked.
      if (address.family === "IPv4" && !address.internal) {
        hosts.add(address.address);
      }
    }
  }

  return [...hosts];
}

/**
 * Which origins the *development* server will serve its own assets to.
 *
 * Next refuses cross-origin requests for `/_next/static/*` in development.
 * Under WSL that bites immediately: Windows reaches the dev server at the VM's
 * IP rather than at localhost, every chunk comes back **403**, and React never
 * hydrates — the page paints correctly and nothing on it works, which reads as
 * a broken build rather than a network policy.
 *
 * It cannot be reproduced with curl. The check is on the `Origin` header, and
 * curl does not send one, so the same URL that fails in a browser returns 200
 * from the command line. Same shape as the CORS and CSP traps in CLAUDE.md:
 * only a real browser can see it.
 *
 * **Read from the machine's own interfaces, not from configuration.** The
 * first version derived this from `API_URL`, on the reasoning that
 * the API host and the dev host have to match anyway. That is true and it was
 * still the wrong source: pointing the app at `localhost` — a perfectly
 * ordinary thing to do — silently removed the VM's own address from this list
 * and put the 403s straight back. A setting whose correctness depends on an
 * unrelated variable nobody connects to it will be wrong eventually.
 *
 * A network address is a fact about the machine, so it is asked of the
 * machine. This also survives the WSL IP changing on every Windows reboot,
 * which a hardcoded value does not.
 *
 * Development only. `next build` and `next start` ignore `allowedDevOrigins`
 * entirely, so this widens nothing in production — and it only ever lists
 * addresses this host already answers on.
 */
function devOrigins(): string[] {
  return localHostnames();
}

const nextConfig: NextConfig = {
  // The shared packages ship TypeScript source; Next compiles them with the
  // app (SA-1, spec 23).
  transpilePackages: ["@kuyash/api", "@kuyash/auth", "@kuyash/backoffice", "@kuyash/site-kit", "@kuyash/theme", "@kuyash/ui"],
  allowedDevOrigins: devOrigins(),

  // Built into the browser bundle: see PUBLIC_ENV above.
  env: publicEnv(),

  images: {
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
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== "production",

    remotePatterns: [
      ...(apiImagePatterns() ?? []),
      // Supabase Storage, when product media is served straight from the
      // bucket rather than proxied through Django.
      { protocol: "https", hostname: "*.supabase.co", pathname: "/**" },
      // `images.unsplash.com` used to be here. The marketing pages hotlinked
      // 33 photographs from it across 92 references, and the optimiser fetched
      // them on every cold render — so a slow Unsplash was a slow site, and an
      // unreachable one meant `/_next/image` hung for ~50 seconds and then
      // answered **500**. Next exposes no timeout for that fetch; the only
      // bound available was to stop making the request.
      //
      // Those images now live in `public/images/stock/` as WebP, served from
      // this origin. `MANIFEST.json` beside them records each file's Unsplash
      // id and source URL, so they remain traceable for licensing and easy to
      // swap out for owned photography.
      //
      // The pattern is removed rather than left harmlessly in place, because a
      // hotlink added later would then work in development and fail the same
      // way in production. With no pattern, `next/image` refuses it at once.
    ],
  },

  /**
   * Links in DESIGN's pages that have no page behind them here.
   *
   * DESIGN's markup links to a shop index (`/shop`, `/shop/all`) and a
   * services index (`/services`) that exist in neither repository. Redirects
   * keep that markup untouched instead of editing a dozen pages: the catalogue
   * index is `/categories`, and the services overview is the homepage section.
   * `/admin/wholesale-applications` was DESIGN's mock screen; the real one is
   * `/admin/applications`. Not permanent, so the targets can change later.
   */
  async redirects() {
    return [
      { source: "/shop", destination: "/categories", permanent: false },
      { source: "/shop/all", destination: "/categories", permanent: false },
      { source: "/services", destination: "/#services", permanent: false },
      { source: "/admin/wholesale-applications", destination: "/admin/applications", permanent: false },
    ];
  },

  async headers() {
    return [
      {
        // Everything. A header that applies to most routes protects nothing —
        // an attacker picks the route it does not apply to.
        source: "/:path*",
        headers: [
          {
            // Clickjacking. Until now `/admin` could be loaded in an invisible
            // iframe on any site in the world and overlaid with a UI that made
            // an administrator's clicks land on real back-office buttons —
            // approve an application, mark an order refunded. `frame-ancestors`
            // is the modern control and covers `X-Frame-Options`; both are set
            // because older browsers only understand the latter.
            key: "Content-Security-Policy",
            value: contentSecurityPolicy(),
          },
          { key: "X-Frame-Options", value: "DENY" },
          {
            // Stops a browser second-guessing a declared Content-Type. Without
            // it an uploaded file served as one type can be executed as
            // another — which matters here because staff upload images.
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            // Send the full URL to ourselves, only the origin to anyone else.
            // Order references and reset tokens live in URLs; leaking those to
            // an analytics or image host is a real disclosure.
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            // Nothing here needs a camera, a microphone or a location, so
            // nothing embedded in a page here should be able to ask.
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
          },
          {
            // Two years, subdomains included. Only meaningful over HTTPS, and
            // browsers ignore it on plain HTTP — so this is safe in
            // development and load-bearing in production.
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          // Off production, every response refuses indexing at the HTTP
          // level too: robots.txt only stops crawlers that read it, and a
          // link to staging from anywhere is enough to get it listed.
          ...(indexable() ? [] : [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]),
        ],
      },
      {
        // The back office additionally refuses to be indexed at the HTTP
        // level. The route already sets `robots: noindex` in its metadata, but
        // that only reaches a crawler that renders HTML.
        source: "/admin/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

/**
 * The Content-Security-Policy, written out rather than borrowed.
 *
 * Two compromises worth naming, because a CSP that quietly allows everything
 * is worse than none — it reads as protection in an audit and provides none:
 *
 * **`'unsafe-inline'` for styles.** Tailwind and Next both inject inline
 * styles, and there is no nonce plumbing for them in the App Router today.
 * Style injection is a real but much narrower risk than script injection, and
 * scripts are *not* given the same latitude.
 *
 * **`'unsafe-eval'` in development only.** React Fast Refresh needs it. It is
 * absent from production builds, which is the environment that matters.
 *
 * `connect-src` deliberately names the API host explicitly. That is the
 * control that stops injected script from exfiltrating a cart or a token to
 * somebody else's server even if it manages to run.
 */
function contentSecurityPolicy(): string {
  const dev = process.env.NODE_ENV !== "production";
  const api = process.env.API_URL ?? "http://localhost:8000/api/v1";
  const sentry = sentryConnectOrigin(process.env.SENTRY_DSN);

  let apiOrigin = "";
  try {
    apiOrigin = new URL(api).origin;
  } catch {
    // A malformed value is already fatal in lib/api/client.ts; not worth
    // taking the build down twice for.
  }

  return [
    "default-src 'self'",
    // `'unsafe-inline'` is a deliberate, measured concession — not an
    // oversight, and not copied from a blog post.
    //
    // The App Router streams its RSC payload through inline `<script>` tags.
    // Under `script-src 'self'` the browser blocks every one of them and React
    // fails to hydrate with error #412: the HTML paints, and then nothing on
    // the page works. A verification pass in a real browser caught this; curl
    // cannot, because only a browser enforces CSP. A policy that silently
    // breaks the product is worse than no policy at all.
    //
    // The alternative is a per-request nonce set from middleware, which Next
    // supports. It was rejected on purpose: middleware makes every matched
    // route render dynamically, and most of this site is static marketing
    // designed to be served from cache at 5,000 concurrent users. Trading that
    // away is a real scalability regression for a theoretical gain.
    //
    // Theoretical, because the thing `script-src` defends against has no way
    // in here: there is no `dangerouslySetInnerHTML`, no `eval`, no
    // `innerHTML`, and no `new Function` anywhere in the codebase — React
    // escapes every interpolation. The directives doing the real work below
    // need no nonce: `connect-src` stops injected script exfiltrating a cart
    // or a token, `form-action` stops it posting one, `frame-ancestors` stops
    // the back office being framed, and `base-uri` stops a rewritten <base>.
    //
    // Revisit this if a third-party script or a rich-text field is ever
    // introduced — either would change the calculation completely.
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    // `data:` covers the inlined placeholders next/image generates.
    `img-src 'self' data: blob: https://*.supabase.co ${apiOrigin}`,
    "font-src 'self' data:",
    // Sentry's ingest host, only when a DSN is configured: error reports
    // blocked by the CSP would be no error tracking at all, silently.
    `connect-src 'self' ${apiOrigin}${sentry ? ` ${sentry}` : ""}${dev ? " ws: wss:" : ""}`,
    // Paystack is a full-page redirect, not an embed, so nothing needs to be
    // framed here at all.
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    // Where a <form action> may point. Without it, injected markup can post a
    // form full of a signed-in user's data to any host it likes.
    "form-action 'self'",
    // Only when the API is itself HTTPS.
    //
    // `upgrade-insecure-requests` rewrites every http:// subresource to
    // https://, including calls to the API. A production *build* pointed at an
    // http API — which is exactly what the Playwright suite does, and what a
    // staging smoke test does — would have every request upgraded to a port
    // nothing is listening on, and it surfaces as an unexplained network
    // error rather than as the policy decision it is.
    ...(dev || !apiOrigin.startsWith("https:") ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export default nextConfig;
