/**
 * The Sentry configuration every runtime shares: browser, Node and edge.
 *
 * One definition, because the settings that matter here are the privacy ones,
 * and a privacy setting that differs between the browser and the server is a
 * leak on whichever side somebody forgot.
 *
 * **Errors only — no tracing, no Session Replay.** Tracing spends Sentry's
 * free-tier quota long before errors do, and the API already samples its own
 * requests. Replay records what visitors type and see, which on a checkout
 * page is delivery addresses and phone numbers; it would need masking review
 * before it could be switched on, not a flag.
 *
 * **Off unless `NEXT_PUBLIC_SENTRY_DSN` is set.** A DSN is not a secret — it
 * only permits *sending* events, and every visitor's browser needs it — which
 * is why a `NEXT_PUBLIC_` variable is correct here. The auth token used to
 * upload source maps is the opposite, and must never be.
 */

import type { Breadcrumb, BrowserOptions, ErrorEvent } from "@sentry/nextjs";

import { redactStructure } from "@/lib/monitoring/redaction";

export function sentryDsn(): string | undefined {
  return process.env.NEXT_PUBLIC_SENTRY_DSN || undefined;
}

/**
 * Which deployment an event came from.
 *
 * Vercel's own variable first, so preview deployments are not reported as
 * production — a broken pull-request preview should not look like an outage.
 */
function environment(): string {
  return (
    process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ||
    process.env.NEXT_PUBLIC_VERCEL_ENV ||
    process.env.NODE_ENV ||
    "development"
  );
}

export function scrubEvent(event: ErrorEvent): ErrorEvent {
  return redactStructure(event);
}

export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb {
  return redactStructure(breadcrumb);
}

export function sentryOptions(): BrowserOptions {
  const dsn = sentryDsn();
  return {
    dsn,
    enabled: Boolean(dsn),
    environment: environment(),
    release: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA || undefined,
    sendDefaultPii: false,
    // `tracesSampleRate` is deliberately absent, not 0. The SDK treats *any*
    // defined rate as "tracing enabled" and installs its tracing integration,
    // building spans on every navigation that are then sampled away.
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  };
}
