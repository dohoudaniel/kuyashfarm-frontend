"use client";

/**
 * The account menu in the public header, for someone signed in.
 *
 * **A tile grid, without cards (owner, 17 December 2026).** The four places a customer goes
 * most, as large tiles, under who is signed in: Orders (with how many wait
 * for payment), Saved, My classes and Profile. Below them, the way into the
 * customer area and the way out. The names and addresses are the customer
 * area's own (`components/account/nav.ts`), so the menu and the sidebar
 * never disagree.
 *
 * A disclosure, not an ARIA menu: it holds links and a button, which a menu
 * role would hide from the keys people use on links. Escape closes it and
 * puts focus back on its button; a click outside closes it.
 */

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Briefcase, ChevronDown, GraduationCap, Heart, LogOut, Package, ShieldCheck, UserRound } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";

import { cn } from "@kuyash/ui/utils";
import { Avatar } from "@kuyash/ui/Avatar";
import { listOrders } from "@kuyash/api/orders";
import { backOfficeHref, configuredAppUrls } from "@kuyash/auth/destination";

import { accountTypeLabel } from "@/components/account/nav";
import { isWaitingForPayment } from "@/components/account/waiting";
import type { NavUserMenuProps } from "./types";

// Not cards (owner, 17 December 2026: "let's not use a card"): each place is
// an icon and a name set on the menu itself, with a fill only under the
// pointer or focus. The tap area stays large.
const TILE =
  "flex min-h-22 flex-col justify-between gap-3 rounded-input p-3 text-left transition-colors hover:bg-brand-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action";

const TILES = [
  { id: "orders", label: "Orders", href: "/orders", icon: Package },
  { id: "saved", label: "Saved", href: "/saved", icon: Heart },
  { id: "classes", label: "My classes", href: "/academy/dashboard", icon: GraduationCap },
  { id: "profile", label: "Profile", href: "/profile", icon: UserRound },
] as const;

const ROW =
  "flex min-h-11 items-center gap-2 rounded-input px-2 text-small font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action";

export function NavUserMenu({ user, isBackOffice, onLogout }: NavUserMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  // Orders waiting for payment: asked once, the first time the menu opens.
  const [waiting, setWaiting] = useState<number | null>(null);
  const asked = useRef(false);
  const ref = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const reduceMotion = useReducedMotion();

  const firstName = user.full_name?.split(" ")[0];
  // The person's own app once it is live, else the site's /admin (SA-6).
  const backOffice = backOfficeHref(user, configuredAppUrls());
  const type = user.account_type;
  const isBusiness = Boolean(type && (type.startsWith("DISTRIBUTOR") || type.startsWith("WHOLESALE")));

  const close = () => setIsOpen(false);

  useEffect(() => {
    const onPointer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setIsOpen(false);
      button.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || asked.current) return;
    asked.current = true;
    listOrders(1, ["PENDING"])
      .then((page) => setWaiting(page.results.filter(isWaitingForPayment).length))
      // A count is not worth an error in a menu; Orders says it properly.
      .catch(() => setWaiting(null));
  }, [isOpen]);

  return (
    <div className="relative" ref={ref}>
      <button
        ref={button}
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        aria-controls={panelId}
        className="flex min-h-11 items-center gap-2.5 rounded-full border border-white/15 bg-white/8 px-3 py-1.5 backdrop-blur-sm transition-colors duration-200 hover:bg-white/14 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <Avatar src={user.avatar} name={user.full_name} email={user.email} size={24} />
        <span className="max-w-[100px] truncate font-sans text-sm font-medium text-white">
          {firstName || "Account"}
        </span>
        <ChevronDown
          aria-hidden
          className={cn("h-3.5 w-3.5 text-white/60 transition-transform duration-200", isOpen && "rotate-180")}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            id={panelId}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 z-50 mt-2 w-80 rounded-card border border-border bg-white p-3 shadow-dropdown"
          >
            <div className="flex items-center gap-3 px-1 pb-3">
              <Avatar src={user.avatar} name={user.full_name} email={user.email} size={40} />
              <div className="min-w-0">
                <p className="truncate text-small font-semibold text-ink">{user.full_name || user.email}</p>
                <p className="truncate text-caption text-body">{accountTypeLabel(type)}</p>
              </div>
            </div>

            <nav aria-label="Your account">
              <ul className="grid grid-cols-2 gap-2">
                {TILES.map(({ id, label, href, icon: Icon }) => {
                  const count = id === "orders" ? (waiting ?? 0) : 0;
                  return (
                    <li key={id}>
                      <Link
                        href={href}
                        onClick={close}
                        aria-label={count > 0 ? `${label}, ${count} waiting for payment` : undefined}
                        className={TILE}
                      >
                        <span className="flex items-start justify-between gap-2">
                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-bg text-label">
                            <Icon aria-hidden className="h-5 w-5" />
                          </span>
                          {count > 0 && (
                            <span className="rounded-pill bg-tone-warning-bg px-2 py-0.5 text-caption font-semibold text-tone-warning">
                              {count} to pay
                            </span>
                          )}
                        </span>
                        <span className="text-small font-semibold text-ink">{label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            {(!isBusiness || (isBackOffice && backOffice)) && (
              <div className="mt-2 flex flex-col">
                {!isBusiness && (
                  <Link href="/profile#business" onClick={close} className={cn(ROW, "text-body hover:bg-canvas")}>
                    <Briefcase aria-hidden className="h-4 w-4 text-label" />
                    Buying for a business?
                  </Link>
                )}
                {/*
                  The back-office path is served from /auth/me/ as `admin_url`
                  and is null for anybody who is not staff. It must never become
                  a NEXT_PUBLIC_* variable: that would ship the path to every
                  anonymous visitor.
                */}
                {isBackOffice && backOffice && (
                  <Link href={backOffice} onClick={close} className={cn(ROW, "text-body hover:bg-canvas")}>
                    <ShieldCheck aria-hidden className="h-4 w-4 text-label" />
                    Back office
                  </Link>
                )}
              </div>
            )}

            <div className="mt-2 flex items-center justify-between gap-2 border-t border-border pt-2">
              <Link href="/account" onClick={close} className={cn(ROW, "text-primary hover:bg-brand-bg")}>
                Go to your account
                <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  close();
                }}
                className={cn(ROW, "text-tone-danger hover:bg-tone-danger-bg")}
              >
                <LogOut aria-hidden className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
