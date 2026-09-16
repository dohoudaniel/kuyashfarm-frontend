/**
 * Browser error reporting. Runs before the app becomes interactive.
 *
 * Catches what no error boundary sees: errors in event handlers, rejected
 * promises nobody awaited, and failures before React mounts. Boundaries
 * report their own catches through `lib/monitoring/report.ts`.
 *
 * Does nothing until `NEXT_PUBLIC_SENTRY_DSN` is set. Kept deliberately small:
 * Next warns when this file takes longer than 16ms, because it runs on the path
 * to a page becoming usable.
 */
import * as Sentry from "@sentry/nextjs";

import { sentryOptions } from "@/lib/monitoring/options";

Sentry.init(sentryOptions());
