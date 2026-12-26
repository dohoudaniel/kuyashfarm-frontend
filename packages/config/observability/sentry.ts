/**
 * Sentry configuration, in one place so it can be tested.
 *
 * Used by the site and the admin app: `instrumentation-client.ts` (browser),
 * the site's `instrumentation.ts` (server and edge) and the
 * Content-Security-Policy in each `next.config.ts`.
 *
 * - **Inert without a DSN.** Development, tests and any deployment that has
 *   not set `SENTRY_DSN` send nothing anywhere.
 * - **No personal data.** `sendDefaultPii` is off: no IP addresses, cookies or
 *   request bodies. Order references and emails must not reach a third party
 *   through an error report, and Sentry adds page addresses by itself, so
 *   every report is cleaned before it leaves (`clean`).
 * - The DSN is public by design (it can only submit events), so it is a
 *   variable built into the browser bundle (`PUBLIC_ENV` in next.config.ts).
 *   The auth token for uploading source maps is not,
 *   and is not used here.
 */

import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";

type Env = Record<string, string | undefined>;

export interface SentryOptions {
  dsn: string | undefined;
  enabled: boolean;
  environment: string;
  sendDefaultPii: false;
  tracesSampleRate: number;
  beforeSend: (event: ErrorEvent) => ErrorEvent;
  beforeSendTransaction: <Event extends object>(event: Event) => Event;
  beforeBreadcrumb: (crumb: Breadcrumb) => Breadcrumb | null;
}

/**
 * Text without the people in it: no email address, no order or booking
 * reference, nothing after the `?` or
 * `#` of an address (a search for a customer, a password reset's token), and
 * no id in its path.
 */
function cleanText(text: string): string {
  return text
    .replace(/\bKFA?-[\w-]+/g, "[reference]")
    .replace(/((?:https?:\/\/|\/)[^\s?#"']*)[?#][^\s"']*/g, "$1")
    .replace(/[^\s/@"'<>()]+(?:@|%40)[^\s/@"'<>()]+/g, "[email]")
    .replace(/(?<=\/)(?!v\d+(?:\/|$))[\w-]*\d[\w-]*(?=\/|\s|$)/g, ":id");
}

/** Sentry's own numbering, and which line of which file: nobody is in those. */
const KEPT = new Set(["event_id", "trace_id", "span_id", "parent_span_id", "stacktrace", "debug_meta", "sdk"]);

function clean<Value>(value: Value): Value {
  if (typeof value === "string") return cleanText(value) as Value;
  if (Array.isArray(value)) return value.map(clean) as Value;
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, inner]) => [key, KEPT.has(key) ? inner : clean(inner)]),
  ) as Value;
}

function withoutPeople<Event extends object>(event: Event): Event {
  const cleaned = clean(event) as Event & { user?: unknown; request?: { cookies?: unknown; query_string?: unknown; data?: unknown } };
  delete cleaned.user;
  if (cleaned.request) {
    delete cleaned.request.cookies;
    delete cleaned.request.query_string;
    delete cleaned.request.data;
  }
  return cleaned;
}

export function sentryOptions(env: Env): SentryOptions {
  const dsn = env.SENTRY_DSN?.trim() || undefined;
  const rate = Number(env.SENTRY_TRACES_SAMPLE_RATE ?? "0.1");

  return {
    dsn,
    enabled: Boolean(dsn),
    environment: env.SENTRY_ENVIRONMENT?.trim() || "production",
    sendDefaultPii: false,
    tracesSampleRate: Number.isFinite(rate) ? rate : 0.1,
    beforeSend: withoutPeople,
    beforeSendTransaction: withoutPeople,
    // A click is recorded with the button's label, which can name a customer.
    beforeBreadcrumb: (crumb) => (/^(ui\.|console$)/.test(crumb.category ?? "") ? null : crumb),
  };
}

/** The origin the browser posts events to, for CSP `connect-src`. */
export function sentryConnectOrigin(dsn: string | undefined): string {
  if (!dsn) return "";
  try {
    return new URL(dsn).origin;
  } catch {
    return "";
  }
}

/**
 * `process.env` with each variable named literally: Next replaces only literal
 * `process.env.X` references with the values `env` in next.config.ts provides.
 */
export function publicSentryEnv(): Env {
  return {
    SENTRY_DSN: process.env.SENTRY_DSN,
    SENTRY_ENVIRONMENT: process.env.SENTRY_ENVIRONMENT,
    SENTRY_TRACES_SAMPLE_RATE: process.env.SENTRY_TRACES_SAMPLE_RATE,
  };
}
