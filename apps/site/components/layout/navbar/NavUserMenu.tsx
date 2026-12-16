"use client";

import { useRef, useEffect, useState } from "react";
import Link from "next/link";
import { House, User, LogOut, Heart, Package, Truck, LayoutDashboard, ChevronDown, ShieldCheck } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@kuyash/ui/utils";
import { Avatar } from "@kuyash/ui/Avatar";
import { backOfficeHref, configuredAppUrls } from "@kuyash/auth/destination";
import type { NavUserMenuProps } from "./types";

function DropdownLink({
  href, icon: Icon, label, onClick, accent,
}: {
  href: string;
  icon: React.ElementType;
  label: string;
  onClick: () => void;
  accent?: boolean;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "flex items-center gap-2.5 px-4 py-2 text-sm transition-colors duration-150",
        accent ? "text-brand hover:bg-brand-bg" : "text-body hover:bg-canvas"
      )}
    >
      <Icon className="w-4 h-4 shrink-0" />
      <span>{label}</span>
    </Link>
  );
}

export function NavUserMenu({ user, isBackOffice, onLogout }: NavUserMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const firstName = user.full_name?.split(" ")[0];
  // The person's own app once it is live, else the site's /admin (SA-6).
  const backOffice = backOfficeHref(user, configuredAppUrls());
  const isDistributor =
    user.account_type === "DISTRIBUTOR_PENDING" || user.account_type === "DISTRIBUTOR_VERIFIED";

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="flex min-h-11 items-center gap-2.5 rounded-full border border-white/15 bg-white/8 hover:bg-white/14 backdrop-blur-sm px-3 py-1.5 transition-all duration-200"
      >
        <Avatar src={user.avatar} name={user.full_name} email={user.email} size={24} />
        <span className="font-sans text-sm font-medium text-white max-w-[100px] truncate">
          {firstName || "Account"}
        </span>
        <ChevronDown className={cn(
          "w-3.5 h-3.5 text-white/60 transition-transform duration-200",
          isOpen && "rotate-180"
        )} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-border overflow-hidden py-1.5 z-50"
          >
            <div className="px-4 py-3 border-b border-border">
              <p className="text-xs font-semibold text-ink truncate">{user.full_name || "Your account"}</p>
              <p className="text-caption text-body truncate mt-0.5">{user.email}</p>
            </div>

            <div className="py-1">
              <DropdownLink href="/account" icon={House} label="Your account" onClick={() => setIsOpen(false)} />
              <DropdownLink href="/profile" icon={User} label="My profile" onClick={() => setIsOpen(false)} />
              <DropdownLink href="/saved" icon={Heart} label="Saved items" onClick={() => setIsOpen(false)} />
              <DropdownLink href="/orders" icon={Package} label="My orders" onClick={() => setIsOpen(false)} />
              <DropdownLink href="/academy/dashboard" icon={LayoutDashboard} label="Academy dashboard" onClick={() => setIsOpen(false)} />
            </div>

            {!isDistributor && (
              <>
                <div className="h-px bg-border mx-3" />
                <div className="py-1">
                  <DropdownLink href="/become-distributor" icon={Truck} label="Become a distributor" onClick={() => setIsOpen(false)} accent />
                </div>
              </>
            )}

            {user.account_type === "DISTRIBUTOR_PENDING" && (
              <div className="mx-3 my-1.5 px-3 py-2 bg-gold/20 border border-gold/40 rounded-xl">
                <p className="text-caption font-semibold text-dark2">Application pending review</p>
              </div>
            )}

            {user.account_type === "DISTRIBUTOR_VERIFIED" && (
              <div className="mx-3 my-1.5 px-3 py-2 bg-brand-bg border border-brand-border rounded-xl">
                <p className="text-caption font-semibold text-brand">✓ Verified distributor</p>
              </div>
            )}

            <div className="h-px bg-border mx-3" />
            <div className="py-1">
              {/*
                The back-office path is served from /auth/me/ as `admin_url`
                and is null for anybody who is not staff. It must never become
                a NEXT_PUBLIC_* variable — that would ship the path to every
                anonymous visitor.
              */}
              {isBackOffice && backOffice && (
                <DropdownLink href={backOffice} icon={ShieldCheck} label="Back office" onClick={() => setIsOpen(false)} />
              )}
              <button
                type="button"
                onClick={() => { onLogout(); setIsOpen(false); }}
                className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-tone-danger hover:bg-tone-danger-bg transition-colors duration-150"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Sign out</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
