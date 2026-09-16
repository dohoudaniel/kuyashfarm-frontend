"use client";

/**
 * Report an error a boundary caught, and give the visitor something to quote.
 *
 * Every error boundary used to run `console.error(error)` — in the visitor's
 * own browser, where nobody at Kuyash Farms would ever see it — while the page
 * told them "Our team has been notified". A React error boundary *catches* the
 * error, so without an explicit report it never reaches Sentry's global
 * handlers either: the boundaries were the one place errors went to disappear.
 */

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

import { ApiError } from "@/lib/api/client";
import { sentryDsn } from "@/lib/monitoring/options";
import { randomUUID } from "@/lib/uuid";

export type BoundaryError = Error & { digest?: string };

/**
 * One event ID per error object, chosen by us rather than by Sentry.
 *
 * Sentry accepts a caller-supplied `event_id`, which means the reference shown
 * to the visitor can be known *during render* instead of arriving from the
 * report afterwards. That removes a state update from an effect — a pattern
 * this codebase treats as a lint error rather than suppressing — and the
 * WeakMap keeps it stable across React's repeated renders of the same
 * boundary without holding failed errors in memory for ever.
 */
const eventIds = new WeakMap<object, string>();

export function eventIdFor(error: object): string {
  let id = eventIds.get(error);
  if (!id) {
    id = randomUUID().replace(/-/g, "");
    eventIds.set(error, id);
  }
  return id;
}

/** Send one error to Sentry, tagged with everything that correlates it. */
export function reportError(error: BoundaryError, boundary: string): void {
  // Still logged locally: in development there is no DSN, and the console is
  // where the developer is looking.
  console.error(error);

  if (!sentryDsn()) return;

  // An event hint (`event_id`) and a scope context (`tags`) are mutually
  // exclusive as the second argument; the context rides inside the hint.
  Sentry.captureException(error, {
    event_id: eventIdFor(error),
    captureContext: {
      tags: {
        boundary,
        // The API's X-Request-ID, when the failure was an API call. Searching
        // the backend's logs for this value finds every line that request wrote.
        ...(error instanceof ApiError && error.requestId ? { request_id: error.requestId } : {}),
        ...(error instanceof ApiError ? { http_status: String(error.status) } : {}),
        // Next's digest for server-rendered errors, which is what appears in
        // the Vercel function log beside the real stack trace.
        ...(error.digest ? { digest: error.digest } : {}),
      },
    },
  });
}

/**
 * What a visitor can quote to support: short, and enough to find the incident.
 *
 * Preference order is the one that reaches the most evidence. A Sentry event
 * links to the stack trace and, through its tags, to the API request; the
 * API's request ID finds the backend logs; Next's digest finds the server log.
 * With nothing reported and nothing to correlate, there is no reference — and
 * showing an invented one would send support looking for something that does
 * not exist.
 */
export function referenceFor(error: BoundaryError): string | null {
  const raw =
    (sentryDsn() ? eventIdFor(error) : undefined) ??
    (error instanceof ApiError ? error.requestId : undefined) ??
    error.digest ??
    null;
  return raw ? raw.slice(0, 12) : null;
}

/** Report once per distinct error, and return a reference to show. */
export function useReportedError(error: BoundaryError, boundary: string): string | null {
  useEffect(() => {
    reportError(error, boundary);
  }, [error, boundary]);

  return referenceFor(error);
}
