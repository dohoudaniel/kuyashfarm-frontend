/**
 * The site's crash reports, for the back office (owner, 26 December 2026).
 * Inert until SENTRY_DSN is set, and fetched only then:
 * packages/config/observability/browser.ts.
 */
import { onNavigation, startReporting } from "@kuyash/config/observability/browser";

startReporting();

export const onRouterTransitionStart = onNavigation;
