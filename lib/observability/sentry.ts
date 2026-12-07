/**
 * Sentry configuration, in one place so it can be tested.
 *
 * Used by `instrumentation-client.ts` (browser), `instrumentation.ts`
 * (server and edge) and the Content-Security-Policy in `next.config.ts`.
 *
 * - **Inert without a DSN.** Development, tests and any deployment that has
 *   not set `NEXT_PUBLIC_SENTRY_DSN` send nothing anywhere.
 * - **No personal data.** `sendDefaultPii` is off: no IP addresses, cookies or
 *   request bodies. Order references and emails must not reach a third party
 *   through an error report.
 * - The DSN is public by design (it can only submit events), so it is a
 *   `NEXT_PUBLIC_` variable. The auth token for uploading source maps is not,
 *   and is not used here.
 */

type Env = Record<string, string | undefined>;

export interface SentryOptions {
  dsn: string | undefined;
  enabled: boolean;
  environment: string;
  sendDefaultPii: false;
  tracesSampleRate: number;
}

export function sentryOptions(env: Env): SentryOptions {
  const dsn = env.NEXT_PUBLIC_SENTRY_DSN?.trim() || undefined;
  const rate = Number(env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE ?? "0.1");

  return {
    dsn,
    enabled: Boolean(dsn),
    environment: env.NEXT_PUBLIC_SENTRY_ENVIRONMENT?.trim() || "production",
    sendDefaultPii: false,
    tracesSampleRate: Number.isFinite(rate) ? rate : 0.1,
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
 * `process.env` with each NEXT_PUBLIC_ variable named literally: Next inlines
 * only literal `process.env.NEXT_PUBLIC_X` references into the browser bundle.
 */
export function publicSentryEnv(): Env {
  return {
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
    NEXT_PUBLIC_SENTRY_ENVIRONMENT: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT,
    NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE: process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE,
  };
}
