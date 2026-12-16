"use client";

/**
 * The customer area's sidebar, on wide screens (design: "Sidebar (shared
 * component)" on the Claude Design canvas).
 *
 * Every place a customer goes is one click away, grouped the way they think
 * about them: shopping, learning, business, their account. The public site is
 * a link at the foot, beside who is signed in and a way out.
 */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ExternalLink, LogOut } from "lucide-react";

import { BrandLeaf, cx } from "@kuyash/ui";
import { Avatar } from "@kuyash/ui/Avatar";
import { useAuth } from "@kuyash/auth/AuthContext";

import { ordersLinkName, useAccountArea } from "./AccountContext";
import { SIDEBAR_GROUPS, accountTypeLabel, isCurrent } from "./nav";

const LINK =
  "flex min-h-11 items-center gap-3 rounded-input px-3 text-small font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action";

export function AccountSidebar({ className }: { className?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { waiting } = useAccountArea();
  const waitingCount = waiting?.length ?? 0;

  return (
    <nav
      aria-label="Your account"
      className={cx(
        "sticky top-0 h-dvh w-66 shrink-0 flex-col overflow-y-auto border-r border-border bg-white px-4 py-5",
        className,
      )}
    >
      <Link href="/account" className="mb-5 flex items-center gap-2.5 rounded-input px-2 py-1 focus-visible:outline-2 focus-visible:outline-action">
        <span className="flex h-8 w-8 items-center justify-center rounded-icon bg-primary text-white">
          <BrandLeaf className="h-4.5 w-4.5" />
        </span>
        <span className="flex flex-col">
          <span className="font-serif text-lead font-bold leading-tight text-ink">Kuyash</span>
          <span className="text-caption text-body">Your account</span>
        </span>
      </Link>

      {SIDEBAR_GROUPS.map((group) => (
        <div key={group.heading ?? "top"} className={group.heading ? "mt-5" : undefined}>
          {group.heading && <p className="mb-1.5 px-3 text-caption font-semibold text-body">{group.heading}</p>}
          <ul className="flex flex-col gap-0.5">
            {group.links.map((link) => {
              const current = isCurrent(link, pathname);
              const Icon = link.icon;
              const badge = link.id === "orders" && waitingCount > 0;
              return (
                <li key={link.id}>
                  <Link
                    href={link.href}
                    aria-current={current ? "page" : undefined}
                    className={cx(LINK, current ? "bg-brand-bg text-label" : "text-ink hover:bg-brand-bg")}
                  >
                    <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden />
                    {badge ? (
                      <>
                        <span className="sr-only">{ordersLinkName(link.label, waitingCount)}</span>
                        <span aria-hidden className="flex-1">
                          {link.label}
                        </span>
                        <span aria-hidden className="rounded-pill bg-tone-warning px-2 py-0.5 text-caption font-semibold text-white">
                          {waitingCount}
                        </span>
                      </>
                    ) : (
                      link.label
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      <div className="flex-1" />

      <Link href="/" className={cx(LINK, "mt-6 text-label hover:bg-brand-bg")}>
        <ExternalLink className="h-4.5 w-4.5 shrink-0" aria-hidden />
        View the public site
      </Link>

      <div className="mt-3 flex items-center gap-3 border-t border-border px-2 pt-4">
        {user && <Avatar src={user.avatar} name={user.full_name} email={user.email} size={36} />}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-small font-semibold text-ink">{user?.full_name || "Your account"}</span>
          <span className="truncate text-caption text-body">{accountTypeLabel(user?.account_type)}</span>
        </span>
        <button
          type="button"
          onClick={() => {
            // Signed out, the customer area has nothing to show: back to the
            // public site rather than a sign-in prompt.
            void logout();
            router.push("/");
          }}
          aria-label="Sign out"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-input text-body transition-colors hover:bg-tone-danger-bg hover:text-tone-danger focus-visible:outline-2 focus-visible:outline-action"
        >
          <LogOut className="h-4.5 w-4.5" aria-hidden />
        </button>
      </div>
    </nav>
  );
}
