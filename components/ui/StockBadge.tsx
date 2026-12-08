/**
 * Stock indicator (DS-5): in stock is success, low is warning, out is danger.
 *
 * Takes the server's `stock_status` verbatim rather than deriving it from a
 * quantity. The threshold that separates "low" from "in stock" is configured
 * per product on the server; duplicating that rule here would let the two
 * disagree.
 */

import type { StockStatus } from "@/lib/api/types";

import { cx } from "./cx";
import { PILL_CLASSES, TONE_CLASSES, type Tone } from "./tones";

interface Props {
  status: StockStatus;
  available: number;
  showQuantity?: boolean;
  className?: string;
}

export const STOCK_TONES: Record<StockStatus, { label: string; tone: Tone }> = {
  IN_STOCK: { label: "In stock", tone: "success" },
  LOW_STOCK: { label: "Low stock", tone: "warning" },
  OUT_OF_STOCK: { label: "Out of stock", tone: "danger" },
};

export function StockBadge({ status, available, showQuantity = true, className }: Props) {
  const { label, tone } = STOCK_TONES[status] ?? STOCK_TONES.OUT_OF_STOCK;
  const showCount = showQuantity && status === "LOW_STOCK" && available > 0;

  return (
    <span className={cx(PILL_CLASSES, TONE_CLASSES[tone], className)}>
      {showCount ? `Only ${available} left` : label}
    </span>
  );
}

export default StockBadge;
