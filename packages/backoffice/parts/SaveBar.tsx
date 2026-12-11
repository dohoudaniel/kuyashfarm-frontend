"use client";

/**
 * The bar that holds a form's unsaved changes (spec 23 mockups): how many
 * there are, Discard and Save. Light inside a panel (the product editor),
 * dark and floating over a long page (settings).
 */

import type { ReactNode } from "react";

import { cn } from "@kuyash/ui/utils";

/** "1 unsaved change", "3 unsaved changes". */
export function unsavedLabel(count: number): string {
  return `${count} unsaved ${count === 1 ? "change" : "changes"}`;
}

interface SaveBarProps {
  /** How many fields differ from what was loaded. */
  changes: number;
  /** Shown when nothing has changed; defaults to nothing. */
  idle?: ReactNode;
  /** The buttons: Discard and Save. */
  children: ReactNode;
  dark?: boolean;
  label?: string;
  className?: string;
}

export function SaveBar({ changes, idle, children, dark = false, label = "Unsaved changes", className }: SaveBarProps) {
  return (
    <div
      role="region"
      aria-label={label}
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 px-4 py-3 min-[760px]:pl-6",
        dark
          ? "rounded-card bg-dark2 text-white shadow-dropdown"
          : "border-t border-border bg-white",
        className,
      )}
    >
      {changes > 0 ? (
        <span
          className={cn(
            "inline-flex items-center gap-2 text-small font-semibold",
            dark ? "text-white" : "text-tone-warning",
          )}
        >
          <span aria-hidden className={cn("h-2 w-2 rounded-pill", dark ? "bg-wheat" : "bg-current")} />
          {unsavedLabel(changes)}
        </span>
      ) : (
        <span className={cn("text-small", dark ? "text-on-dark-body" : "text-body")}>{idle}</span>
      )}
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
