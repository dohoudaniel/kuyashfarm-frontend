/**
 * The head of a section (DS-5): eyebrow, heading, optional lead and action.
 *
 * The heading is Playfair at h2 (28 on phones, 36 from `md`), or h1 when the
 * section opens the page. `onDark` switches every colour to its dark-surface
 * role.
 */

import type { ReactNode } from "react";

import { cx } from "./cx";

export interface SectionHeaderProps {
  title: ReactNode;
  eyebrow?: string;
  lead?: ReactNode;
  /** A link or button beside the heading, e.g. "Shop all". */
  action?: ReactNode;
  as?: "h1" | "h2";
  onDark?: boolean;
  align?: "start" | "center";
  id?: string;
  className?: string;
}

export function SectionHeader({
  title,
  eyebrow,
  lead,
  action,
  as: Heading = "h2",
  onDark = false,
  align = "start",
  id,
  className,
}: SectionHeaderProps) {
  const centred = align === "center";
  return (
    <div
      className={cx(
        "flex flex-col gap-6",
        centred ? "items-center text-center" : "md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className={cx("max-w-2xl", centred && "mx-auto")}>
        {eyebrow && <p className={cx("eyebrow mb-3", onDark ? "text-on-dark-label" : "text-label")}>{eyebrow}</p>}
        <Heading
          id={id}
          className={cx(
            "font-serif font-bold",
            Heading === "h1" ? "text-h2 md:text-h1" : "text-h3 md:text-h2",
            onDark ? "text-white" : "text-ink",
          )}
        >
          {title}
        </Heading>
        {lead && <p className={cx("mt-4 text-lead", onDark ? "text-on-dark-body" : "text-body")}>{lead}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
