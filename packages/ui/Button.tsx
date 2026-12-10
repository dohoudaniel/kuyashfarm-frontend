/**
 * Button (DS-5).
 *
 * Five design-system variants (primary, secondary, quiet, destructive and
 * danger-outline, a danger border and text on white for a step towards a
 * destructive act, BF-4) in three sizes, each at least 44 px tall and wide. `onDark` swaps to the dark-surface
 * colours. With `href` it renders as a link. `loading` disables it and sets
 * `aria-busy`.
 *
 * `outline`, `ghost` and `gold` are the variants the pages used before Phase 7;
 * they keep their classes until each page is rebuilt.
 */

import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";
import { Loader2 } from "lucide-react";

import { cx } from "./cx";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "quiet"
  | "destructive"
  | "danger-outline"
  | "outline"
  | "ghost"
  | "gold";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  href?: string;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  external?: boolean;
  /** Disables the button and shows a spinner while work is in flight. */
  loading?: boolean;
  /** Use the colours for ink and dark2 surfaces. */
  onDark?: boolean;
  "aria-label"?: string;
  /** For a button that opens a panel: whether it is open. */
  "aria-expanded"?: boolean;
}

const LIGHT: Record<ButtonVariant, string> = {
  primary: "bg-action text-white hover:bg-action-hover",
  secondary: "border-2 border-action bg-white text-label hover:bg-action hover:text-white",
  quiet: "text-label underline-offset-4 hover:underline",
  destructive: "bg-tone-danger text-white hover:opacity-90",
  "danger-outline": "border border-tone-danger bg-white text-tone-danger hover:bg-tone-danger-bg",
  outline: "border border-white/30 text-white hover:bg-white hover:text-brand",
  ghost: "text-brand hover:bg-brand-bg",
  gold: "bg-gold text-dark hover:opacity-90",
};

const DARK: Partial<Record<ButtonVariant, string>> = {
  primary: "bg-action-on-dark text-ink hover:opacity-90",
  secondary: "border-2 border-control-on-dark text-white hover:bg-white hover:text-ink",
  quiet: "text-on-dark-label underline-offset-4 hover:underline",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "min-h-11 px-5 py-2 text-small gap-1.5",
  md: "min-h-11 px-7 py-3.5 text-small gap-2",
  lg: "min-h-12 px-8 py-4 text-base gap-2",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  onDark = false,
  className,
}: Pick<ButtonProps, "variant" | "size" | "onDark" | "className"> = {}): string {
  return cx(
    "inline-flex min-w-11 items-center justify-center rounded-pill font-sans font-semibold transition-all duration-200",
    "disabled:cursor-not-allowed disabled:opacity-50",
    (onDark && DARK[variant]) || LIGHT[variant],
    SIZES[size],
    className,
  );
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className,
  onClick,
  href,
  type = "button",
  disabled = false,
  external = false,
  loading = false,
  onDark = false,
  "aria-label": ariaLabel,
  "aria-expanded": ariaExpanded,
}: ButtonProps) {
  const classes = buttonClasses({ variant, size, onDark, className });

  if (href && !disabled && !loading) {
    if (external) {
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" className={classes} aria-label={ariaLabel}>
          {children}
        </a>
      );
    }
    return (
      <Link href={href} className={classes} aria-label={ariaLabel}>
        {children}
      </Link>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-label={ariaLabel}
      aria-expanded={ariaExpanded}
      className={classes}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
