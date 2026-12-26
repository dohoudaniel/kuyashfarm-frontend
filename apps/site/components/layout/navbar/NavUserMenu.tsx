"use client";

/**
 * The account menu in the public header, for someone signed in.
 *
 * **A flat list in the header's own menu (owner, 17 December 2026: "let's
 * not use a card", then the white panel itself).** It opens like the header's
 * other menus (Our work, About): the same dark surface, plain rows, dividers.
 * Who is signed in, then the four places a customer goes most: Orders (with
 * how many wait for payment), Saved, My classes and Profile. Below them, the
 * way into the customer area and the way out. The names and addresses are the
 * customer area's own (`components/account/nav.ts`), so the menu and the
 * sidebar never disagree.
 *
 * A disclosure, not an ARIA menu: it holds links and a button, which a menu
 * role would hide from the keys people use on links. Escape closes it and
 * puts focus back on its button; a click outside closes it.
 */

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Briefcase, ChevronDown, GraduationCap, Heart, LogOut, Package, ShieldCheck, UserRound } from "lucide-react";
import { m as motion, AnimatePresence, useReducedMotion } from "framer-motion";

import { cn } from "@kuyash/ui/utils";
import { Avatar } from "@kuyash/ui/Avatar";
import { listOrders } from "@kuyash/api/orders";
import { backOfficeHref, configuredAppUrls } from "@kuyash/auth/destination";

import { accountTypeLabel } from "@/components/account/nav";
import { isWaitingForPayment } from "@/components/account/waiting";
import type { NavUserMenuProps } from "./types";

// A row as the header's other menus set it: text on the dark surface, a
// faint fill only under the pointer, a 44px tap area on touch.
const ROW =
  "flex min-h-11 items-center gap-3 rounded-lg px-3 py-1.5 font-sans text-small text-on-dark-body pointer-fine:min-h-9 transition-colors duration-150 hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white";

const PLACES = [
  { id: "orders", label: "Orders", href: "/orders", icon: Package },
  { id: "saved", label: "Saved", href: "/saved", icon: Heart },
  { id: "classes", label: "My classes", href: "/academy/dashboard", icon: GraduationCap },
  { id: "profile", label: "Profile", href: "/profile", icon: UserRound },
] as const;

const DIVIDED = "mt-1 border-t border-white/10 pt-1";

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
          // pt-2 is the bridge, as in the header's other menus.
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 top-full z-50 pt-2"
          >
            <div
              id={panelId}
              data-surface="header-menu"
              className="w-72 overflow-hidden rounded-2xl border border-white/10 bg-dark shadow-2xl"
            >
              <div className="flex items-center gap-3 border-b border-white/10 px-5 pb-3 pt-4">
                <Avatar src={user.avatar} name={user.full_name} email={user.email} size={32} />
                <div className="min-w-0">
                  <p className="truncate font-serif text-small font-semibold text-white">{user.full_name || user.email}</p>
                  <p className="truncate text-caption text-on-dark-label">{accountTypeLabel(type)}</p>
                </div>
              </div>

              <div className="p-2">
                <nav aria-label="Your account">
                  <ul>
                    {PLACES.map(({ id, label, href, icon: Icon }) => {
                      const count = id === "orders" ? (waiting ?? 0) : 0;
                      return (
                        <li key={id}>
                          <Link
                            href={href}
                            onClick={close}
                            aria-label={count > 0 ? `${label}, ${count} waiting for payment` : undefined}
                            className={ROW}
                          >
                            <Icon aria-hidden className="h-4 w-4 shrink-0 text-on-dark-label" />
                            <span className="flex-1">{label}</span>
                            {count > 0 && <span className="text-caption font-semibold text-action-on-dark">{count} to pay</span>}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </nav>

                {(!isBusiness || (isBackOffice && backOffice)) && (
                  <div className={DIVIDED}>
                    {!isBusiness && (
                      <Link href="/profile#business" onClick={close} className={ROW}>
                        <Briefcase aria-hidden className="h-4 w-4 shrink-0 text-on-dark-label" />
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
                      <Link href={backOffice} onClick={close} className={ROW}>
                        <ShieldCheck aria-hidden className="h-4 w-4 shrink-0 text-on-dark-label" />
                        Back office
                      </Link>
                    )}
                  </div>
                )}

                <div className={DIVIDED}>
                  <Link href="/account" onClick={close} className={cn(ROW, "font-semibold text-white")}>
                    <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-action-on-dark" />
                    Go to your account
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      onLogout();
                      close();
                    }}
                    className={cn(ROW, "w-full text-left")}
                  >
                    <LogOut aria-hidden className="h-4 w-4 shrink-0 text-on-dark-label" />
                    Sign out
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
