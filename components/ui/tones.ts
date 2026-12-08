/**
 * The five status tones (DS-1), as class pairs a badge or pill can use.
 *
 * Written out in full rather than built from the tone name, so Tailwind's
 * scanner sees every class.
 */

export type Tone = "neutral" | "info" | "success" | "warning" | "danger";

export const TONE_CLASSES: Record<Tone, string> = {
  neutral: "bg-tone-neutral-bg text-tone-neutral",
  info: "bg-tone-info-bg text-tone-info",
  success: "bg-tone-success-bg text-tone-success",
  warning: "bg-tone-warning-bg text-tone-warning",
  danger: "bg-tone-danger-bg text-tone-danger",
};

/** The shared shape of StockBadge and StatusPill. */
export const PILL_CLASSES = "inline-flex items-center rounded-pill px-2.5 py-0.5 text-caption font-medium";
