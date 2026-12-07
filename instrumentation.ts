/**
 * Server and edge error tracking. Inert until NEXT_PUBLIC_SENTRY_DSN is set.
 * See lib/observability/sentry.ts.
 */
import * as Sentry from "@sentry/nextjs";

import { publicSentryEnv, sentryOptions } from "@/lib/observability/sentry";

export function register(): void {
  Sentry.init(sentryOptions(publicSentryEnv()));
}

// Errors thrown while rendering a server component or route handler.
export const onRequestError = Sentry.captureRequestError;
