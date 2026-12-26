/**
 * Crash reports from the browser (A4 FSEC-3, FSEC-6).
 *
 * Sentry's code is about 63 kB, a fifth of what every page made a phone
 * download, and it was sent even where no DSN is set and it does nothing. It
 * is fetched here only when there is somewhere to report to, and only once the
 * page is idle, or at once when something has broken.
 */

import type * as SentryModule from "@sentry/nextjs";

import { publicSentryEnv, sentryOptions } from "./sentry";

type Sentry = typeof SentryModule;

let loading: Promise<Sentry> | null = null;
let ready: Sentry | null = null;

function load(): Promise<Sentry> {
  loading ??= import("@sentry/nextjs").then((sentry) => {
    sentry.init(sentryOptions(publicSentryEnv()));
    ready = sentry;
    return sentry;
  });
  return loading;
}

const reporting = () => sentryOptions(publicSentryEnv()).enabled;

/**
 * Report a crash that a crash screen caught. React hands it to that screen, so
 * Sentry's own handlers never see it: every `error.tsx` has to call this.
 */
export function reportCrash(error: unknown, context?: { componentStack?: string | null }): void {
  // For whoever has the console open; the report is what the farm sees.
  console.error(error);
  if (!reporting()) return;
  const hint = context ? { contexts: { react: { componentStack: context.componentStack } } } : undefined;
  // Not reaching Sentry must not cause a second error on a page that broke.
  load().then((sentry) => sentry.captureException(error, hint), () => {});
}

/** Listen for errors from the start, and hand over to Sentry when idle. */
export function startReporting(): void {
  if (!reporting()) return;

  const onError = (event: ErrorEvent) => reportEarly(event.error ?? event.message);
  const onRejection = (event: PromiseRejectionEvent) => reportEarly(event.reason);
  const early: unknown[] = [];
  const reportEarly = (error: unknown) => {
    // Sentry listens for itself from the moment it starts.
    if (!ready) early.push(error);
  };
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);

  const handOver = () => {
    load().then(
      (sentry) => {
        window.removeEventListener("error", onError);
        window.removeEventListener("unhandledrejection", onRejection);
        for (const error of early.splice(0)) sentry.captureException(error, undefined);
      },
      () => {},
    );
  };
  // Safari has no requestIdleCallback.
  if ("requestIdleCallback" in window) window.requestIdleCallback(handOver, { timeout: 5000 });
  else setTimeout(handOver, 2000);
}

/** Tell Sentry a navigation began, once it is there to hear it. */
export function onNavigation(...args: Parameters<Sentry["captureRouterTransitionStart"]>): void {
  ready?.captureRouterTransitionStart(...args);
}
