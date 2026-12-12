#!/usr/bin/env node
/**
 * Check the build's variables before `next build` (spec 21, ENV-7).
 *
 * The public ones (API_URL, SITE_URL, ...) are built into the JavaScript, so
 * a wrong value ships silently and is found by a customer. This runs as
 * `prebuild`, reads the same `.env*` files `next build` reads, and fails the
 * build with every problem at once.
 *
 * Never prints a value: names and what is wrong only.
 *
 *   node scripts/check-env.mjs
 */

import { fileURLToPath } from "node:url";

/** Read by the code, by their plain names; the old NEXT_PUBLIC_ names are fallbacks (next.config.ts). */
const PUBLIC_ENV = [
  "API_URL",
  "SITE_URL",
  "ADMIN_APP_URL",
  "STAFF_APP_URL",
  "DRIVER_APP_URL",
  "GOOGLE_CLIENT_ID",
  "SESSION_HINT_COOKIE",
  "SENTRY_DSN",
  "SENTRY_ENVIRONMENT",
  "SENTRY_TRACES_SAMPLE_RATE",
];

const DEFAULT_SESSION_HINT = "kuyash_session";
const COOKIE_NAME = /^[A-Za-z0-9_-]{1,64}$/;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "[::1]", "::1"]);
// Second-level labels under a country code that are registries, not names:
// kuyashfarm.com.ng is one site, com.ng is not.
const SECOND_LEVEL = new Set(["com", "co", "org", "net", "gov", "edu", "ac", "sch"]);

function parse(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

function registrable(host) {
  const labels = host.toLowerCase().split(".");
  const take =
    labels.length >= 3 && labels.at(-1).length === 2 && SECOND_LEVEL.has(labels.at(-2)) ? 3 : 2;
  return labels.slice(-take).join(".");
}

function isLocal(host) {
  return LOCAL_HOSTS.has(host) || /^\d+\.\d+\.\d+\.\d+$/.test(host);
}

/**
 * Every problem with this environment: `{ errors, warnings }`, each a list of
 * `{ name, message }`. Messages never contain a value.
 */
export function checkEnv(env) {
  const errors = [];
  const warnings = [];
  const error = (name, message) => errors.push({ name, message });
  const warn = (name, message) => warnings.push({ name, message });

  const read = (name) => (env[name] || env[`NEXT_PUBLIC_${name}`] || "").trim();
  const onVercel = env.VERCEL === "1";

  // API_URL
  const apiValue = read("API_URL");
  const api = apiValue ? parse(apiValue) : null;
  if (!apiValue) {
    error("API_URL", "is not set. The build needs the API's address, e.g. https://api.kuyashfarm.com/api/v1.");
  } else if (!api) {
    error("API_URL", "must be a full URL starting with https:// (or http:// locally).");
  } else if (api.pathname.endsWith("/")) {
    error("API_URL", "must not end in '/': it ends in /api/v1.");
  } else if (!api.pathname.endsWith("/api/v1")) {
    error("API_URL", "must end in /api/v1, the API's base path.");
  } else if (onVercel && api.protocol !== "https:") {
    error("API_URL", "must use https on Vercel.");
  } else if (onVercel && isLocal(api.hostname)) {
    error("API_URL", "points at a local address; a deployed site cannot reach it.");
  }

  // SITE_URL
  const siteValue = read("SITE_URL");
  const site = siteValue ? parse(siteValue) : null;
  if (!siteValue) {
    if (onVercel) {
      warn("SITE_URL", "is not set: links in shared previews and the sitemap use a placeholder, and the site is not indexed.");
    }
  } else if (!site) {
    error("SITE_URL", "must be a full URL starting with https://.");
  } else if (site.pathname !== "/") {
    error("SITE_URL", "must have no path: the scheme and host only.");
  } else if (onVercel && site.protocol !== "https:") {
    error("SITE_URL", "must use https on Vercel.");
  }

  // The API and the site, together.
  if (api && site && !isLocal(api.hostname) && !isLocal(site.hostname)) {
    if (registrable(api.hostname) !== registrable(site.hostname)) {
      error(
        "API_URL",
        "is on a different domain from SITE_URL. Browsers treat the refresh cookie as third-party and drop it, so nobody stays signed in. Serve the API from a subdomain of the site.",
      );
    } else {
      const siteHost = site.hostname.replace(/^www\./, "");
      const apiUnderSite = api.hostname === siteHost || api.hostname.endsWith(`.${siteHost}`);
      const hint = read("SESSION_HINT_COOKIE");
      if (!apiUnderSite && (!hint || hint === DEFAULT_SESSION_HINT)) {
        error(
          "SESSION_HINT_COOKIE",
          `must be set, and not to ${DEFAULT_SESSION_HINT}: the API is not under the site's host, so the hint cookie is shared across the whole domain, production included. Use the backend's SESSION_HINT_COOKIE_NAME (for staging, ${DEFAULT_SESSION_HINT}_staging).`,
        );
      }
    }
  }

  // The back-office apps (SA-5): sign-in sends each account to its app, so a
  // wrong address strands every administrator, staff member or driver.
  for (const name of ["ADMIN_APP_URL", "STAFF_APP_URL", "DRIVER_APP_URL"]) {
    const value = read(name);
    if (!value) continue;
    const app = parse(value);
    if (!app) {
      error(name, "must be a full URL starting with https://.");
    } else if (app.pathname !== "/" || app.search || app.hash) {
      error(name, "must have no path: the scheme and host only.");
    } else if (onVercel && app.protocol !== "https:") {
      error(name, "must use https on Vercel.");
    } else if (site && !isLocal(app.hostname) && !isLocal(site.hostname) && registrable(app.hostname) !== registrable(site.hostname)) {
      error(name, "is on a different domain from SITE_URL, so it never shares the session: its users would sign in and land signed out.");
    }
  }

  const hint = read("SESSION_HINT_COOKIE");
  if (hint && !COOKIE_NAME.test(hint)) {
    error("SESSION_HINT_COOKIE", "must be 1 to 64 letters, digits, '_' or '-'.");
  }

  const google = read("GOOGLE_CLIENT_ID");
  if (google && !google.endsWith(".apps.googleusercontent.com")) {
    error("GOOGLE_CLIENT_ID", "must be the web client ID, ending in .apps.googleusercontent.com.");
  }

  const dsn = read("SENTRY_DSN");
  if (dsn && !parse(dsn)) {
    error("SENTRY_DSN", "must be the DSN URL from the Sentry project's settings.");
  }

  const rate = read("SENTRY_TRACES_SAMPLE_RATE");
  if (rate && !(Number(rate) >= 0 && Number(rate) <= 1)) {
    error("SENTRY_TRACES_SAMPLE_RATE", "must be a number from 0 to 1.");
  }

  const secret = (env.REVALIDATE_SECRET || "").trim();
  if (secret && secret.length < 32) {
    error(
      "REVALIDATE_SECRET",
      `is ${secret.length} characters; it needs at least 32, and the same value as the backend's. Generate with: openssl rand -hex 32`,
    );
  } else if (!secret && onVercel) {
    warn("REVALIDATE_SECRET", "is not set: edits in the back office show on the site only when its cache expires.");
  }

  // P8-A-1: names the site's server to the API, so page renders get their own
  // rate-limit bucket instead of sharing one anonymous visitor's.
  const serverToken = (env.SITE_SERVER_TOKEN || "").trim();
  if (serverToken && serverToken.length < 32) {
    error(
      "SITE_SERVER_TOKEN",
      `is ${serverToken.length} characters; it needs at least 32, and the same value as the backend's. Generate with: openssl rand -hex 32`,
    );
  } else if (!serverToken && onVercel) {
    warn(
      "SITE_SERVER_TOKEN",
      "is not set: the API rate-limits all page renders as one visitor, and busy pages fail with errors.",
    );
  }

  // Leftovers and misspellings among the public names.
  for (const name of Object.keys(env).sort()) {
    if (!name.startsWith("NEXT_PUBLIC_") || name.startsWith("NEXT_PUBLIC_VERCEL_")) continue;
    const plain = name.slice("NEXT_PUBLIC_".length);
    if (!PUBLIC_ENV.includes(plain)) {
      warn(name, "is not read by anything. A misspelling, or left over?");
    } else if (env[plain]) {
      warn(name, `is ignored because ${plain} is set. Delete the old name.`);
    }
  }

  return { errors, warnings };
}

async function main() {
  const { loadEnvConfig } = (await import("@next/env")).default;
  // The files `next build` reads (.env.production.local, .env.local, ...).
  loadEnvConfig(process.cwd(), false, { info() {}, error: console.error });

  const { errors, warnings } = checkEnv(process.env);
  for (const { name, message } of warnings) console.warn(`  warning ${name} ${message}`);
  for (const { name, message } of errors) console.error(`  ERROR   ${name} ${message}`);

  if (errors.length) {
    console.error(`\nThe build's environment has ${errors.length} problem(s) above. Fix them in Vercel (or .env.local), then build again.`);
    process.exit(1);
  }
  console.log("Environment ok.");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await main();
}
