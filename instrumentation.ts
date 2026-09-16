/**
 * Server-side error reporting for Server Components, route handlers and
 * rendering.
 *
 * `onRequestError` is Next's hook for errors the *server* caught while
 * rendering. Those never reach the browser as the original error — the client
 * receives only a digest — so without this a failed server render is visible
 * nowhere except a function log on Vercel that nobody is watching.
 *
 * The same options as the browser, so the privacy settings cannot drift
 * between the two halves of one failure.
 */
import * as Sentry from "@sentry/nextjs";

import { sentryOptions } from "@/lib/monitoring/options";

export function register(): void {
  if (process.env.NEXT_RUNTIME === "nodejs" || process.env.NEXT_RUNTIME === "edge") {
    Sentry.init(sentryOptions());
  }
}

export const onRequestError = Sentry.captureRequestError;
