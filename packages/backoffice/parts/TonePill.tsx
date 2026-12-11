/**
 * The redesign's status pill (spec 23 SA-7): a dot and a word on its tone's
 * wash. For a status the shared `StatusPill` does not know, such as an
 * order's stage ("To pack") rather than its raw status.
 */

import type { ReactNode } from "react";

import { cn } from "@kuyash/ui/utils";

export type PillTone = "neutral" | "info" | "success" | "warning" | "danger";

const TONES: Record<PillTone, string> = {
  neutral: "bg-tone-neutral-bg text-tone-neutral",
  info: "bg-tone-info-bg text-tone-info",
  success: "bg-tone-success-bg text-tone-success",
  warning: "bg-tone-warning-bg text-tone-warning",
  danger: "bg-tone-danger-bg text-tone-danger",
};

export function TonePill({ tone, children, className }: { tone: PillTone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill px-2.5 text-caption font-semibold before:h-1.5 before:w-1.5 before:rounded-pill before:bg-current",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
