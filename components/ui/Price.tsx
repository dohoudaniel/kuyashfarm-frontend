/**
 * A price in naira (DS-5).
 *
 * Formatting is `formatPrice`, the one place money becomes text. `was` shows
 * an earlier price struck through (read as "was ₦…"); `unit` is the product's
 * unit as the API sends it, already worded ("per crate").
 */

import { formatPrice } from "@/lib/utils";

import { cx } from "./cx";

export interface PriceProps {
  /** A decimal string from the API, or a number. */
  amount: number | string;
  was?: number | string;
  unit?: string;
  size?: "sm" | "md" | "lg";
  onDark?: boolean;
  className?: string;
}

const SIZES = { sm: "text-small", md: "text-base", lg: "text-h4" };

export function Price({ amount, was, unit, size = "md", onDark = false, className }: PriceProps) {
  const secondary = onDark ? "text-on-dark-body" : "text-body";
  return (
    <span className={cx("inline-flex flex-wrap items-baseline gap-x-1.5", className)}>
      <span className={cx("font-semibold", SIZES[size], onDark ? "text-white" : "text-ink")}>{formatPrice(amount)}</span>
      {was !== undefined && (
        <span className={cx("text-small", secondary)}>
          <span className="sr-only">was </span>
          <del>{formatPrice(was)}</del>
        </span>
      )}
      {unit && <span className={cx("text-small", secondary)}>{unit}</span>}
    </span>
  );
}
