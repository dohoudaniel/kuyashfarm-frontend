"use client";

/**
 * The customer area on a phone: five tabs at the bottom, where a thumb is
 * (design: "Phone tab bar (shared component)"). It stands in for the sidebar
 * below the large breakpoint.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cx } from "@kuyash/ui";

import { ordersLinkName, useAccountArea } from "./AccountContext";
import { TAB_LINKS, isCurrent } from "./nav";

export function AccountTabBar({ className }: { className?: string }) {
  const pathname = usePathname();
  const { waiting } = useAccountArea();
  const waitingCount = waiting?.length ?? 0;

  return (
    <nav
      aria-label="Your account, quick links"
      className={cx(
        "fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white px-1 pt-1.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]",
        className,
      )}
    >
      <ul className="flex">
        {TAB_LINKS.map((link) => {
          const current = isCurrent(link, pathname);
          const Icon = link.icon;
          const badge = link.id === "orders" && waitingCount > 0;
          return (
            <li key={link.id} className="flex-1">
              <Link
                href={link.href}
                aria-current={current ? "page" : undefined}
                className={cx(
                  "flex min-h-13 flex-col items-center justify-center gap-1 rounded-input text-caption font-semibold focus-visible:outline-2 focus-visible:outline-action",
                  current ? "text-label" : "text-body",
                )}
              >
                <span
                  aria-hidden
                  className={cx(
                    "relative flex h-6.5 w-11 items-center justify-center rounded-pill",
                    current && "bg-brand-bg",
                  )}
                >
                  <Icon className="h-5 w-5" />
                  {badge && (
                    <span className="absolute -top-1 right-0.5 min-w-4 rounded-pill bg-tone-warning px-1 text-center text-caption leading-4 text-white">
                      {waitingCount}
                    </span>
                  )}
                </span>
                {badge ? (
                  <>
                    <span aria-hidden>{link.label}</span>
                    <span className="sr-only">{ordersLinkName(link.label, waitingCount)}</span>
                  </>
                ) : (
                  link.label
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
