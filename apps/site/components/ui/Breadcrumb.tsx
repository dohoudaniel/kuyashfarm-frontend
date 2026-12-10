/**
 * Breadcrumb trail (DS-5): a labelled `nav` holding an ordered list. The last
 * item is the current page, marked `aria-current="page"` and not a link.
 */

import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { cx } from "./cx";

export interface Crumb {
  label: string;
  href?: string;
}

export interface BreadcrumbProps {
  items: Crumb[];
  onDark?: boolean;
  className?: string;
}

export function Breadcrumb({ items, onDark = false, className }: BreadcrumbProps) {
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-x-1 text-small">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="inline-flex items-center gap-1">
              {last ? (
                <span aria-current="page" className={cx("py-2 font-medium", onDark ? "text-white" : "text-ink")}>
                  {item.label}
                </span>
              ) : (
                <>
                  {item.href ? (
                    <Link
                      href={item.href}
                      className={cx(
                        "inline-flex min-h-11 min-w-11 items-center underline-offset-4 hover:underline",
                        onDark ? "text-on-dark-label" : "text-label",
                      )}
                    >
                      {item.label}
                    </Link>
                  ) : (
                    <span className={cx("py-2", onDark ? "text-on-dark-body" : "text-body")}>{item.label}</span>
                  )}
                  <ChevronRight className={cx("h-4 w-4", onDark ? "text-on-dark-body" : "text-body")} aria-hidden />
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
