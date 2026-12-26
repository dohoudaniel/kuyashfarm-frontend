/**
 * Browser error tracking. Inert until SENTRY_DSN is set, and fetched only
 * then: see lib/observability/browser.ts.
 */
import { onNavigation, startReporting } from "@/lib/observability/browser";

startReporting();

export const onRouterTransitionStart = onNavigation;
