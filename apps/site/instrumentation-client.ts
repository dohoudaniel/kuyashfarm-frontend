/**
 * Browser error tracking. Inert until SENTRY_DSN is set.
 * See lib/observability/sentry.ts.
 */
import * as Sentry from "@sentry/nextjs";

import { publicSentryEnv, sentryOptions } from "@/lib/observability/sentry";

Sentry.init(sentryOptions(publicSentryEnv()));

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
