"use client";

/**
 * The back-office frame: navigation, identity, and the sign-out
 * (Phase 7 step 6, BO-1; `product-docs/14_BACK_OFFICE_SPEC.md`).
 *
 * Deliberately not the storefront `Navbar` and `Footer`. The two audiences
 * want opposite things — a customer wants the shop, a warehouse hand wants the
 * order queue — and sharing the chrome means every change to one has to be
 * checked against the other. It also keeps the back office visually distinct,
 * so nobody edits live stock believing they are browsing.
 *
 * A quiet work tool: white panels on the canvas, Inter, brand green only for
 * actions and the current link. On a computer, a sidebar of headed groups; on
 * a phone, four tabs and "More", which opens every group in a sheet (D-19:
 * it used to be all 17 links in a sideways-scrolling bar).
 */

import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { LogOut, Menu, ShieldAlert, X } from "lucide-react";

import { NotificationBell } from "@kuyash/site-kit/notifications/NotificationBell";
import { IconButton } from "@kuyash/ui/IconButton";
import { useAuth } from "@kuyash/auth/AuthContext";
import { holds, type Ability } from "@kuyash/auth/abilities";
import { cn } from "@kuyash/ui/utils";

import { PHONE_TABS, abilityFor, navFor, type AdminNavGroup } from "./nav";
import { sectionOf, useBackofficeRouting } from "./routing";

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** The grouped links, for the sidebar and for the phone's sheet. */
function GroupedLinks({
  groups,
  pathname,
  onFollow,
}: {
  groups: AdminNavGroup[];
  pathname: string;
  onFollow?: () => void;
}) {
  const routing = useBackofficeRouting();
  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.title} aria-labelledby={`admin-nav-${group.title}`}>
          <h2 id={`admin-nav-${group.title}`} className="eyebrow mb-2 px-3 text-label">
            {group.title}
          </h2>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const current = routing.isCurrent(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={routing.href(item.href)}
                    onClick={onFollow}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-input px-3 text-small transition-colors",
                      current
                        ? "bg-white font-semibold text-action shadow-card"
                        : "text-body hover:bg-white hover:text-ink",
                    )}
                  >
                    <item.icon aria-hidden className="h-4 w-4 shrink-0" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** "More" on a phone: every group in a sheet, a modal dialog. */
function MoreSheet({
  groups,
  pathname,
  onClose,
}: {
  groups: AdminNavGroup[];
  pathname: string;
  onClose: () => void;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });

  useEffect(() => {
    panelRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        latest.current();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end lg:hidden">
      <div className="absolute inset-0 bg-ink/60" aria-hidden onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative max-h-[85vh] w-full animate-rise-in overflow-y-auto rounded-t-card bg-canvas px-4 pb-8 pt-4 shadow-dropdown"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id={titleId} className="text-lead font-semibold text-ink">
            All screens
          </h2>
          <IconButton
            icon={X}
            label="Close"
            size="md"
            onClick={onClose}
            className="rounded-pill hover:bg-white"
          />
        </div>
        <GroupedLinks groups={groups} pathname={pathname} onFollow={onClose} />
      </div>
    </div>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  const routing = useBackofficeRouting();
  const { user, logout } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLButtonElement>(null);

  const isAdministrator = user?.role === "ADMIN";
  // Hiding a link the API would refuse anyway (RB-6). Not a control: the API
  // checks the same abilities on every request.
  const can = (ability: Ability) => holds(user, ability);
  const groups = navFor(can, routing.mounted);
  const tabs = PHONE_TABS.filter((tab) => can(tab.ability) && routing.mounted(tab.href));
  // The screen in the address bar, and whether this role may use it. A typed
  // address or an old bookmark gets a plain answer, not a list that fails.
  const screen = routing.screenFor(pathname);
  const needed = screen === null ? null : abilityFor(sectionOf(screen));
  const allowed = needed === null || can(needed);
  const onTab = tabs.some((tab) => routing.isCurrent(pathname, tab.href));

  function closeMore() {
    setMoreOpen(false);
    moreRef.current?.focus();
  }

  return (
    <div className="min-h-screen bg-canvas">
      <header className="sticky top-0 z-40 bg-dark2">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 2xl:max-w-[1720px]">
          <Link href={routing.href("/")} className="flex min-h-11 items-center gap-2 font-serif text-lead font-bold text-white">
            Kuyash
            <span className="font-sans text-caption font-normal text-on-dark-body">back office</span>
          </Link>

          <div className="flex items-center gap-3 sm:gap-4">
            <span className="hidden items-center gap-2 text-small text-on-dark-body sm:flex">
              <span>{user?.full_name || user?.email}</span>
              <span className="rounded-pill bg-white/10 px-2 py-0.5 text-caption text-white">
                {isAdministrator ? "Administrator" : "Staff"}
              </span>
            </span>
            {/* Where the low-stock warnings, new-application alerts and
                failed-delivery notices actually surface. */}
            <NotificationBell resolveLink={routing.fromStored} />
            {/* Back to the site, because staff are customers too. */}
            <Link
              href={routing.site("/")}
              className="flex min-h-11 items-center text-small text-on-dark-body hover:text-white"
            >
              View site
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              className="flex min-h-11 items-center gap-1.5 rounded-pill bg-white/10 px-3 text-small text-white hover:bg-white/20"
            >
              <LogOut aria-hidden className="h-4 w-4" /> Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl gap-6 px-4 pb-28 pt-6 sm:px-6 lg:pb-10 2xl:max-w-[1720px] 2xl:gap-8">
        <nav className="hidden w-60 shrink-0 lg:block" aria-label="Back office">
          <GroupedLinks groups={groups} pathname={pathname} />
        </nav>

        {/* Scrolls horizontally on its own rather than pushing the page wide:
            these screens hold tables that are genuinely wider than a phone. */}
        <main className="min-w-0 flex-1">{allowed ? children : <NotForYourRole />}</main>
      </div>

      {/* A phone in the warehouse: four tabs and More (D-19). */}
      <nav
        aria-label="Back office tabs"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white lg:hidden"
      >
        <ul className="grid grid-cols-5">
          {tabs.map((tab) => {
            const current = routing.isCurrent(pathname, tab.href);
            return (
              <li key={tab.href}>
                <Link
                  href={routing.href(tab.href)}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-caption",
                    current ? "font-semibold text-action" : "text-body",
                  )}
                >
                  <tab.icon aria-hidden className="h-5 w-5" />
                  {tab.label}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              ref={moreRef}
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-expanded={moreOpen}
              aria-haspopup="dialog"
              aria-current={onTab ? undefined : "page"}
              className={cn(
                "flex min-h-14 w-full flex-col items-center justify-center gap-1 px-1 text-caption",
                onTab ? "text-body" : "font-semibold text-action",
              )}
            >
              <Menu aria-hidden className="h-5 w-5" />
              More
            </button>
          </li>
        </ul>
      </nav>

      {moreOpen && <MoreSheet groups={groups} pathname={pathname} onClose={closeMore} />}
    </div>
  );
}

/**
 * A screen this account's role does not include (spec 24, RB-6). Said plainly
 * inside the shell, so the menu still shows what the role does include.
 */
function NotForYourRole() {
  return (
    <div className="mx-auto max-w-lg rounded-card bg-white p-8 text-center shadow-card">
      <ShieldAlert aria-hidden className="mx-auto mb-4 h-12 w-12 text-body" />
      <h1 className="mb-2 text-h4 font-semibold text-ink">This page isn&apos;t part of your role</h1>
      <p className="text-base text-body">
        An administrator can do this. If you need it for your work, ask one.
      </p>
    </div>
  );
}
