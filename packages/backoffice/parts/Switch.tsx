"use client";

/**
 * An on/off setting with its consequence written under it (spec 23 mockups):
 * "Show on the shop", "Cash on delivery". A button with `role="switch"`, so a
 * screen reader says "on" or "off", and the whole row is the target.
 */

import { cn } from "@kuyash/ui/utils";

interface SwitchProps {
  label: string;
  /** What being on means, under the label. */
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

export function Switch({ label, description, checked, onChange, disabled = false, className }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "flex min-h-16 w-full items-center justify-between gap-4 rounded-input border border-border px-4 py-2.5 text-left",
        "hover:border-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action",
        "disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
    >
      <span className="min-w-0">
        <span className="block text-base font-semibold text-ink">{label}</span>
        {description && <span className="block text-small text-body">{description}</span>}
      </span>
      <span
        aria-hidden
        className={cn(
          "relative h-6.5 w-11 shrink-0 rounded-pill transition-colors duration-200 motion-reduce:transition-none",
          checked ? "bg-action" : "bg-control",
        )}
      >
        <span
          className={cn(
            "absolute left-0.75 top-0.75 h-5 w-5 rounded-pill bg-white shadow-card transition-transform duration-200 motion-reduce:transition-none",
            checked && "translate-x-4.5",
          )}
        />
      </span>
    </button>
  );
}
