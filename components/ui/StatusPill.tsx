/**
 * A status as a coloured pill (DS-5). Tones come from `STATUS_TONES`.
 *
 *   <StatusPill kind="order" status={order.status} />
 */

import { cx } from "./cx";
import { statusText, statusTone, type StatusByKind, type StatusKind } from "./status";
import { PILL_CLASSES, TONE_CLASSES } from "./tones";

export type StatusPillProps = {
  [K in StatusKind]: { kind: K; status: StatusByKind[K]; label?: string; className?: string };
}[StatusKind];

export function StatusPill({ kind, status, label, className }: StatusPillProps) {
  const tone = statusTone(kind, status as never);
  return <span className={cx(PILL_CLASSES, TONE_CLASSES[tone], className)}>{label ?? statusText(kind, status as never)}</span>;
}
