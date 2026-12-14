"use client";

/**
 * The result of an action, shown beside the control that took it.
 *
 * Several screens put every result in one banner at the top of the page. A
 * refusal for a button a screen further down then looked like nothing had
 * happened: a screen reader heard it, a sighted person saw nothing (Phase 8
 * audit, P8-B-5, P8-C-8, P8-F-6). A screen keeps one `Notice` and says where
 * it belongs with `at`; each place that can report renders an ActionMessage
 * for its own key, so the message appears where the person is looking.
 *
 * A failure is `role="alert"`, a success `role="status"`.
 */

import { AlertCircle, CheckCircle } from "lucide-react";

import { cx } from "./cx";
import { TONE_CLASSES } from "./tones";

export interface Notice {
  /** Which place on the screen the message belongs to, e.g. "password". */
  at: string;
  tone: "success" | "danger";
  text: string;
}

export interface ActionMessageProps {
  notice: Notice | null;
  /** This place's key. Renders nothing unless `notice.at` matches. */
  at: string;
  className?: string;
}

export function ActionMessage({ notice, at, className }: ActionMessageProps) {
  if (!notice || notice.at !== at || !notice.text) return null;
  const failed = notice.tone === "danger";
  const Icon = failed ? AlertCircle : CheckCircle;
  return (
    <p
      role={failed ? "alert" : "status"}
      className={cx(
        "flex items-start gap-2 rounded-input px-3 py-2 text-small",
        TONE_CLASSES[notice.tone],
        className,
      )}
    >
      <Icon aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{notice.text}</span>
    </p>
  );
}
