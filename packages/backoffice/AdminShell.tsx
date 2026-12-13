"use client";

/**
 * The back-office frame (spec 23 SA-8b, from the approved SA-7 mockups).
 *
 * A deep-green rail on the left holds the grouped screens, the numbers that
 * need someone (orders to pack, stock running low, applications to review)
 * and who is signed in. Under 1180 px it folds to icons; on a phone it goes,
 * and four tabs and "More" take its place; "More" ends with the account,
 * the way back to the shop and sign-out (P8-F-4). The top bar holds the one
 * search box, the way back to the shop and the notifications.
 *
 * Deliberately not the storefront chrome: a customer wants the shop, a packer
 * wants the queue, and nobody should edit live stock believing they are
 * browsing.
 */

import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { LogOut, Menu, Search, ShieldAlert, Sprout, Store, X } from "lucide-react";

import { NotificationBell } from "@kuyash/site-kit/notifications/NotificationBell";
import { IconButton } from "@kuyash/ui/IconButton";
import { useAuth } from "@kuyash/auth/AuthContext";
import { holds, type Ability } from "@kuyash/auth/abilities";
import { cn } from "@kuyash/ui/utils";

import { PHONE_TABS, abilityFor, navFor, type AdminNavGroup } from "./nav";
import { sectionOf, useBackofficeRouting } from "./routing";
import { BackOfficeSearch } from "./shell/BackOfficeSearch";
import { useNavCounts, type NavCounts } from "./shell/useNavCounts";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** "Ada Obi" → "AO"; an email → its first letter. */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const letters = words.length === 1 ? words[0]!.slice(0, 1) : words[0]!.slice(0, 1) + words.at(-1)!.slice(0, 1);
  return letters.toUpperCase();
}

/** The rail's grouped links. Labels stay in the accessible name when the rail folds to icons. */
function RailLinks({
  groups,
  pathname,
  counts,
}: {
  groups: AdminNavGroup[];
  pathname: string;
  counts: NavCounts;
}) {
  const routing = useBackofficeRouting();
  const idBase = useId();
  return (
    <div className="flex flex-col gap-0.5">
      {groups.map((group) => (
        <section key={group.title} aria-labelledby={`${idBase}-${group.title}`} className="flex flex-col gap-0.5">
          <h2
            id={`${idBase}-${group.title}`}
            className={cn(
              "text-caption font-semibold text-on-dark-label",
              // Folded: a thin divider; the heading stays for screen readers.
              "mx-auto my-2.5 h-px w-10 overflow-hidden bg-white/10 text-transparent",
              "min-[1180px]:mx-0 min-[1180px]:my-0 min-[1180px]:h-auto min-[1180px]:w-auto min-[1180px]:bg-transparent",
              "min-[1180px]:px-3 min-[1180px]:pb-2 min-[1180px]:pt-5 min-[1180px]:text-on-dark-label",
            )}
          >
            {group.title}
          </h2>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const current = routing.isCurrent(pathname, item.href);
              const count = counts[item.href];
              const countId = `${idBase}-count${item.href.replace(/\W/g, "-")}`;
              return (
                <li key={item.href}>
                  <Link
                    href={routing.href(item.href)}
                    aria-current={current ? "page" : undefined}
                    aria-describedby={count && count.count > 0 ? countId : undefined}
                    title={item.label}
                    className={cn(
                      "relative flex min-h-11 items-center gap-3 rounded-input text-small font-medium transition-colors",
                      "mx-auto w-13 justify-center min-[1180px]:mx-0 min-[1180px]:w-auto min-[1180px]:justify-start min-[1180px]:px-3",
                      current
                        ? "bg-action text-white"
                        : "text-white/90 hover:bg-white/[0.07] hover:text-white",
                    )}
                  >
                    <item.icon
                      aria-hidden
                      className={cn("h-5 w-5 shrink-0", current ? "text-wheat" : "text-on-dark-label")}
                    />
                    <span className="sr-only min-[1180px]:not-sr-only">{item.label}</span>
                    {count && count.count > 0 && (
                      <span
                        aria-hidden
                        className={cn(
                          "rounded-pill bg-wheat text-center text-caption font-semibold tabular-nums text-ink",
                          "absolute right-0.5 top-1 min-w-[18px] px-1 leading-[18px]",
                          "min-[1180px]:static min-[1180px]:ml-auto min-[1180px]:min-w-6 min-[1180px]:px-[7px] min-[1180px]:leading-5",
                        )}
                      >
                        {count.count}
                      </span>
                    )}
                  </Link>
                  {/* Outside the link, so it describes it without joining its name. */}
                  {count && count.count > 0 && (
                    <span id={countId} hidden>
                      {count.meaning}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/**
 * The phone's "More": every group in a sheet, a modal dialog, and below them
 * who is signed in, the way back to the shop and sign-out. On a phone the rail
 * is hidden, and it held the only sign-out (P8-F-4): a shared phone in the
 * warehouse could not be signed out.
 */
function MoreSheet({
  groups,
  pathname,
  account,
  onClose,
}: {
  groups: AdminNavGroup[];
  pathname: string;
  account: { name: string; role: string; onSignOut: () => void };
  onClose: () => void;
}) {
  const routing = useBackofficeRouting();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  useModal(panelRef, onClose);

  return (
    <div className="fixed inset-0 z-50 flex items-end min-[760px]:hidden">
      <div className="absolute inset-0 bg-ink/60" aria-hidden onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative max-h-[85vh] w-full animate-rise-in overflow-y-auto rounded-t-card bg-canvas px-4 pb-8 pt-4 shadow-dropdown"
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 id={titleId} className="text-lead font-semibold text-ink">
            All screens
          </h2>
          <IconButton icon={X} label="Close" size="md" onClick={onClose} className="rounded-pill hover:bg-white" />
        </div>
        <div className="space-y-5">
          {groups.map((group) => (
            <section key={group.title} aria-labelledby={`${titleId}-${group.title}`}>
              <h3 id={`${titleId}-${group.title}`} className="mb-1 px-3 text-caption font-semibold text-label">
                {group.title}
              </h3>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const current = routing.isCurrent(pathname, item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={routing.href(item.href)}
                        onClick={onClose}
                        aria-current={current ? "page" : undefined}
                        className={cn(
                          "flex min-h-12 items-center gap-3 rounded-input px-3 text-base",
                          current ? "bg-white font-semibold text-label shadow-card" : "text-ink hover:bg-white",
                        )}
                      >
                        <item.icon aria-hidden className="h-5 w-5 shrink-0 text-label" />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}

          <section aria-label="Your account" className="border-t border-border pt-4">
            <div className="flex items-center gap-3 px-3">
              <span
                aria-hidden
                className="grid h-10 w-10 shrink-0 place-items-center rounded-pill bg-wheat text-small font-bold text-dark2"
              >
                {initials(account.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-semibold text-ink">{account.name}</p>
                <p className="text-caption text-body">{account.role}</p>
              </div>
            </div>
            <ul className="mt-2 space-y-0.5">
              <li>
                <Link
                  href={routing.site("/")}
                  onClick={onClose}
                  className="flex min-h-12 items-center gap-3 rounded-input px-3 text-base text-ink hover:bg-white"
                >
                  <Store aria-hidden className="h-5 w-5 shrink-0 text-label" />
                  View the shop
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={account.onSignOut}
                  className="flex min-h-12 w-full items-center gap-3 rounded-input px-3 text-left text-base text-ink hover:bg-white"
                >
                  <LogOut aria-hidden className="h-5 w-5 shrink-0 text-label" />
                  Sign out
                </button>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

/** The phone's search: the same box, full width, over the page. */
function SearchSheet({ onClose }: { onClose: () => void }) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  useModal(panelRef, onClose);

  return (
    <div className="fixed inset-0 z-50 min-[760px]:hidden">
      <div className="absolute inset-0 bg-ink/60" aria-hidden onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative animate-rise-in bg-canvas px-4 pb-4 pt-3 shadow-dropdown"
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 id={titleId} className="text-lead font-semibold text-ink">
            Search
          </h2>
          <IconButton icon={X} label="Close" size="md" onClick={onClose} className="rounded-pill hover:bg-white" />
        </div>
        <BackOfficeSearch autoFocus shortcut={false} onDone={onClose} />
      </div>
    </div>
  );
}

/** Focus inside, Tab kept inside, Escape closes, the page behind does not scroll. */
function useModal(panelRef: React.RefObject<HTMLDivElement | null>, onClose: () => void) {
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel?.contains(document.activeElement)) {
      panel?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) {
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
  }, [panelRef]);
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  const routing = useBackofficeRouting();
  const { user, logout } = useAuth();
  const [sheet, setSheet] = useState<"more" | "search" | null>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLButtonElement>(null);

  const isAdministrator = user?.role === "ADMIN";
  const roleName = isAdministrator ? "Administrator" : "Staff";
  const name = user?.full_name || user?.email || "";
  // Hiding a link the API would refuse anyway (RB-6). Not a control: the API
  // checks the same abilities on every request.
  const can = (ability: Ability) => holds(user, ability);
  const groups = navFor(can, routing.mounted);
  const tabs = PHONE_TABS.filter((tab) => can(tab.ability) && routing.mounted(tab.href));
  // The screen in the address bar, and whether this role may use it. A typed
  // address or an old bookmark gets a plain answer, not a list that fails.
  const screen = routing.screenFor(pathname);
  const section = screen === null ? null : sectionOf(screen);
  const needed = section === null ? null : abilityFor(section);
  const allowed = needed === null || can(needed);
  const onTab = tabs.some((tab) => routing.isCurrent(pathname, tab.href));
  // Counted again on each new screen, so packing an order lowers the number.
  const counts = useNavCounts(can, section ?? "");

  function closeSheet() {
    const was = sheet;
    setSheet(null);
    (was === "search" ? searchRef : moreRef).current?.focus();
  }

  return (
    <div className="min-h-screen bg-canvas pb-[76px] min-[760px]:grid min-[760px]:grid-cols-[76px_minmax(0,1fr)] min-[760px]:pb-0 min-[1180px]:grid-cols-[256px_minmax(0,1fr)]">
      <nav
        aria-label="Back office"
        className="sticky top-0 hidden h-screen flex-col overflow-y-auto bg-dark2 px-3 pb-3 pt-4 text-white [scrollbar-color:rgba(255,255,255,.2)_transparent] [scrollbar-width:thin] min-[760px]:flex min-[1180px]:pt-5"
      >
        <Link
          href={routing.href("/")}
          className="mb-1 flex min-h-11 items-center justify-center gap-3 rounded-input pb-2 min-[1180px]:justify-start min-[1180px]:px-2"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-input bg-action text-wheat">
            <Sprout aria-hidden className="h-5 w-5" />
          </span>
          <span className="sr-only min-[1180px]:not-sr-only">
            <span className="block text-lead font-bold leading-tight text-white">Kuyash</span>
            <span className="block text-caption font-medium text-on-dark-label">Back office · {isAdministrator ? "Admin" : "Staff"}</span>
          </span>
        </Link>

        <RailLinks groups={groups} pathname={pathname} counts={counts} />

        <div className="mt-auto flex flex-col items-center gap-2.5 border-t border-white/10 px-1 pt-3 min-[1180px]:flex-row">
          <span
            aria-hidden
            className="grid h-10 w-10 shrink-0 place-items-center rounded-pill bg-wheat text-small font-bold text-dark2"
          >
            {initials(name)}
          </span>
          <div className="sr-only min-w-0 flex-1 min-[1180px]:not-sr-only">
            <p className="truncate text-small font-semibold text-white">{name}</p>
            <p className="text-caption text-on-dark-label">{roleName}</p>
          </div>
          <IconButton
            icon={LogOut}
            label="Sign out"
            title="Sign out"
            size="md"
            onClick={() => void logout()}
            className="rounded-pill text-white hover:bg-white/[0.08] hover:text-white"
          />
        </div>
      </nav>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-1 border-b border-border bg-canvas py-2 pl-4 pr-2 min-[760px]:gap-2 min-[760px]:px-6 min-[760px]:py-2.5 min-[1180px]:px-10">
          <Link
            href={routing.href("/")}
            className="flex min-h-11 flex-1 items-center gap-2.5 text-lead font-bold text-ink min-[760px]:hidden"
          >
            <span className="grid h-8 w-8 place-items-center rounded-input bg-action text-wheat">
              <Sprout aria-hidden className="h-[18px] w-[18px]" />
            </span>
            Kuyash
          </Link>
          <BackOfficeSearch className="hidden max-w-[520px] flex-1 min-[760px]:block" />
          <span className="hidden flex-1 min-[760px]:block" />
          <Link
            href={routing.site("/")}
            className="hidden min-h-11 items-center gap-1.5 rounded-pill px-3 text-small font-semibold text-label hover:bg-wash min-[760px]:inline-flex"
          >
            <Store aria-hidden className="h-4 w-4" />
            View the shop
          </Link>
          <button
            ref={searchRef}
            type="button"
            onClick={() => setSheet("search")}
            aria-haspopup="dialog"
            aria-expanded={sheet === "search"}
            className="grid h-11 w-11 place-items-center rounded-pill text-ink hover:bg-ink/[0.06] min-[760px]:hidden"
          >
            <Search aria-hidden className="h-5 w-5" />
            <span className="sr-only">Search</span>
          </button>
          {/* Where the low-stock warnings, new-application alerts and
              failed-delivery notices actually surface. */}
          <div className="text-ink">
            <NotificationBell resolveLink={routing.fromStored} />
          </div>
        </header>

        {/* Scrolls horizontally on its own rather than pushing the page wide:
            these screens hold tables that are genuinely wider than a phone. */}
        <main className="w-full min-w-0 max-w-[1360px] px-4 pb-10 pt-5 min-[760px]:px-6 min-[760px]:pb-16 min-[760px]:pt-8 min-[1180px]:px-10">
          {allowed ? children : <NotForYourRole />}
        </main>
      </div>

      {/* A phone in the warehouse: the four tabs and More (SA-7). */}
      <nav
        aria-label="Back office tabs"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white px-1 pb-[calc(6px+env(safe-area-inset-bottom))] pt-1.5 min-[760px]:hidden"
      >
        <ul className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` }}>
          {tabs.map((tab) => {
            const current = routing.isCurrent(pathname, tab.href);
            return (
              <li key={tab.href}>
                <Link
                  href={routing.href(tab.href)}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-input px-1 text-caption font-semibold",
                    current ? "bg-wash text-label" : "text-body",
                  )}
                >
                  <tab.icon aria-hidden className="h-5 w-5" />
                  {tab.tab}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              ref={moreRef}
              type="button"
              onClick={() => setSheet("more")}
              aria-expanded={sheet === "more"}
              aria-haspopup="dialog"
              aria-current={onTab ? undefined : "page"}
              className={cn(
                "flex min-h-14 w-full flex-col items-center justify-center gap-0.5 rounded-input px-1 text-caption font-semibold",
                onTab ? "text-body" : "bg-wash text-label",
              )}
            >
              <Menu aria-hidden className="h-5 w-5" />
              More
            </button>
          </li>
        </ul>
      </nav>

      {sheet === "more" && (
        <MoreSheet
          groups={groups}
          pathname={pathname}
          account={{ name, role: roleName, onSignOut: () => void logout() }}
          onClose={closeSheet}
        />
      )}
      {sheet === "search" && <SearchSheet onClose={closeSheet} />}
    </div>
  );
}

/**
 * A screen this account's role does not include (spec 24, RB-6). Said plainly
 * inside the shell, so the menu still shows what the role does include.
 */
function NotForYourRole() {
  return (
    <div className="mx-auto max-w-lg rounded-card border border-border bg-white p-8 text-center shadow-card">
      <ShieldAlert aria-hidden className="mx-auto mb-4 h-12 w-12 text-body" />
      <h1 className="mb-2 text-h4 font-semibold text-ink">This page isn&apos;t part of your role</h1>
      <p className="text-base text-body">An administrator can do this. If you need it for your work, ask one.</p>
    </div>
  );
}
