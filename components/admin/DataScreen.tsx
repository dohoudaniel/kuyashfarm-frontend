"use client";

/**
 * The shared frame for a back-office list screen.
 *
 * Six screens differ only in what they fetch and how they draw a row. Without
 * something like this each one reimplements loading, empty, error and the
 * banner — and they drift, so "no orders yet" and "Nothing here." both exist
 * and one of them forgets to distinguish *empty* from *failed to load*. That
 * distinction is the point: an empty table after a 403 looks exactly like a
 * quiet day, and somebody stops looking for the problem.
 */

import { AlertCircle, Loader2 } from "lucide-react";

import { EmptyState } from "@/components/ui/EmptyState";
import { statusLabel } from "@/components/ui/status";
import { PILL_CLASSES, TONE_CLASSES, type Tone } from "@/components/ui/tones";

interface DataScreenProps {
  title: string;
  /** One line under the heading: what this screen is for. */
  description?: string;
  /** The actions slot: filters, search, refresh, "New …". */
  toolbar?: React.ReactNode;
  loading: boolean;
  error?: string;
  /** Transient success text; cleared by the caller. */
  message?: string;
  /** True when the request succeeded and returned nothing. */
  empty?: boolean;
  emptyMessage?: string;
  children: React.ReactNode;
}

/**
 * On the tokens since BO-2 (`product-docs/14_BACK_OFFICE_SPEC.md`): one h1
 * in Inter, a one-line description, the actions beside it, and the shared
 * EmptyState. A quiet work tool, so no serif headline here.
 */
export function DataScreen({
  title,
  description,
  toolbar,
  loading,
  error,
  message,
  empty,
  emptyMessage = "Nothing here yet.",
  children,
}: DataScreenProps) {
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-h3 font-semibold text-ink">{title}</h1>
          {description && <p className="mt-1 text-small text-body">{description}</p>}
        </div>
        {toolbar && <div className="flex flex-wrap items-center gap-2">{toolbar}</div>}
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger"
        >
          <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {message && (
        <div role="status" className="rounded-input bg-tone-success-bg px-4 py-3 text-small text-tone-success">
          {message}
        </div>
      )}

      {loading ? (
        <p role="status" className="py-16 text-center">
          <Loader2 aria-hidden className="mx-auto h-6 w-6 animate-spin text-body" />
          <span className="sr-only">Loading</span>
        </p>
      ) : empty && !error ? (
        // Only when the request actually succeeded. Showing "nothing yet"
        // after a failure tells somebody there is no work when there may be a
        // day's worth they cannot see.
        <EmptyState title={emptyMessage} />
      ) : (
        children
      )}
    </div>
  );
}

/**
 * A table that scrolls inside itself.
 *
 * These screens run on a phone in the warehouse, and order tables are
 * genuinely wider than one. Without the wrapper the *page* scrolls sideways,
 * which drags the navigation off screen with it. New tables use `AdminTable`,
 * which stacks rows as cards on a phone instead.
 */
export function ScrollableTable({ label, children }: { label: string; children: React.ReactNode }) {
  // A named region in the tab order, so a keyboard can scroll it even when
  // nothing inside is focusable (axe scrollable-region-focusable, BO-8).
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="overflow-x-auto rounded-card bg-white shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action"
    >
      <table aria-label={label} className="w-full min-w-[40rem] text-small text-ink">
        {children}
      </table>
    </div>
  );
}

/**
 * A free-form API status as a pill, for the statuses without a kind in
 * `STATUS_TONES` (staff, delivery stops, subscribers). A status that has a
 * kind should use `<StatusPill kind=… />` from `components/ui` instead.
 *
 * "Unpaid" and "unsubscribed" are checked first: they used to read as a
 * success because they contain "paid" and "subscribed".
 */
export function statusToneFor(status: string): Tone {
  if (/unsubscribed/i.test(status)) return "neutral";
  if (/unpaid|pending|review|held|processing|dispatch|low_stock/i.test(status)) return "warning";
  if (/paid|approved|confirmed|delivered|attended|subscribed|accepted|published|in_stock/i.test(status))
    return "success";
  if (/reject|cancel|fail|refund|revoked|expired|no_show|out_of_stock/i.test(status)) return "danger";
  return "neutral";
}

export function StatusPill({ status }: { status: string }) {
  return <span className={`${PILL_CLASSES} ${TONE_CLASSES[statusToneFor(status)]}`}>{statusLabel(status)}</span>;
}
