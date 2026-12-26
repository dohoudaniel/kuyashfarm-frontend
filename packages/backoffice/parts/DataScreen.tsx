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

import { useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";

import { EmptyState } from "@kuyash/ui/EmptyState";
import { statusLabel } from "@kuyash/ui/status";
import { PILL_CLASSES, TONE_CLASSES, type Tone } from "@kuyash/ui/tones";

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
  // The spinner is for the first load. Put in place of the screen on every
  // search, it took the search box away with it, in the middle of a word.
  const [opened, setOpened] = useState(false);
  if (!loading && !opened) setOpened(true);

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

      {loading && opened && (
        <p role="status" className="sr-only">
          Loading
        </p>
      )}
      {loading && !opened ? (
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
 * A free-form API status as a pill, for the statuses without a kind in
 * `STATUS_TONES` (staff, delivery stops, subscribers). A status that has a
 * kind should use `<StatusPill kind=… />` from `packages/ui` instead.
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
