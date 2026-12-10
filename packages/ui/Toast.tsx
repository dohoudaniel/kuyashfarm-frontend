"use client";

/**
 * Toasts (DS-5). Absorbs NotificationToast.
 *
 * - `Toaster` is mounted once (in `ClientProviders`, as NotificationToast
 *   was). It is a polite live region that is always in the document, because
 *   a region inserted together with its message is often not announced.
 * - `showToast()` raises one from anywhere. It dispatches the same
 *   `kuyash-notification` window event NotificationToast listened for, so
 *   either way of raising one works.
 * - `Toast` dismisses itself after `duration` (5 s by default), waits while
 *   the pointer or focus is on it, and can carry one action ("View cart").
 */

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle, Info, X } from "lucide-react";

import { cx } from "./cx";
import { TONE_CLASSES, type Tone } from "./tones";

/** The four kinds of toast. The site's `NotificationType` is this type (SA-1). */
export type ToastTone = "success" | "warning" | "error" | "info";

export type ToastAction = { label: string; href: string } | { label: string; onClick: () => void };

export interface ToastProps {
  tone: ToastTone;
  title: string;
  message?: string;
  action?: ToastAction;
  onDismiss: () => void;
  /** Milliseconds before it goes by itself. 0 keeps it until dismissed. */
  duration?: number;
}

const DEFAULT_DURATION = 5000;
const EVENT = "kuyash-notification";

const TONES: Record<ToastTone, { tone: Tone; icon: typeof Info }> = {
  success: { tone: "success", icon: CheckCircle },
  error: { tone: "danger", icon: AlertCircle },
  warning: { tone: "warning", icon: AlertTriangle },
  info: { tone: "info", icon: Info },
};

export function Toast({ tone, title, message, action, onDismiss, duration = DEFAULT_DURATION }: ToastProps) {
  const [paused, setPaused] = useState(false);
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  });

  useEffect(() => {
    if (paused || !duration) return;
    const timer = setTimeout(() => dismiss.current(), duration);
    return () => clearTimeout(timer);
  }, [paused, duration]);

  const { tone: toneName, icon: Icon } = TONES[tone] ?? TONES.info;

  return (
    <div
      data-toast
      className={cx(
        "pointer-events-auto flex animate-rise-in items-start gap-3 rounded-card border border-border py-2 pl-4 pr-1 shadow-dropdown",
        TONE_CLASSES[toneName],
      )}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <Icon className="mt-3 h-5 w-5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 py-2">
        <p className="text-small font-semibold">{title}</p>
        {message && <p className="mt-1 text-small">{message}</p>}
        {action &&
          ("href" in action ? (
            <Link
              href={action.href}
              className="mt-1 inline-flex min-h-11 items-center text-small font-semibold underline underline-offset-4"
            >
              {action.label}
            </Link>
          ) : (
            <button
              type="button"
              onClick={action.onClick}
              className="mt-1 inline-flex min-h-11 items-center text-small font-semibold underline underline-offset-4"
            >
              {action.label}
            </button>
          ))}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-pill transition-opacity hover:opacity-70"
        aria-label="Close notification"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

/** What `showToast` takes, and what the `kuyash-notification` event carries. */
export interface ToastInput {
  id?: string;
  /** `type` is the older name, from `Notification` in lib/types. */
  tone?: ToastTone;
  type?: ToastTone;
  title: string;
  message?: string;
  action?: ToastAction;
  duration?: number;
}

type QueuedToast = ToastInput & { id: string };

let counter = 0;

/** Raise a toast from anywhere; the mounted Toaster shows it. */
export function showToast(input: ToastInput): void {
  counter += 1;
  window.dispatchEvent(new CustomEvent<ToastInput>(EVENT, { detail: { id: `toast-${counter}`, ...input } }));
}

export function Toaster() {
  const [toasts, setToasts] = useState<QueuedToast[]>([]);

  useEffect(() => {
    function onToast(event: Event) {
      const detail = (event as CustomEvent<ToastInput>).detail;
      counter += 1;
      setToasts((current) => [...current, { ...detail, id: detail.id ?? `toast-${counter}` }]);
    }
    window.addEventListener(EVENT, onToast);
    return () => window.removeEventListener(EVENT, onToast);
  }, []);

  const remove = (id: string) => setToasts((current) => current.filter((toast) => toast.id !== id));

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed right-4 top-20 z-50 w-80 max-w-[calc(100vw-2rem)] space-y-3"
    >
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          tone={toast.tone ?? toast.type ?? "info"}
          title={toast.title}
          message={toast.message}
          action={toast.action}
          duration={toast.duration}
          onDismiss={() => remove(toast.id)}
        />
      ))}
    </div>
  );
}
