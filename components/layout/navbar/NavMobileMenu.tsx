"use client";

import { useState } from "react";
import Link from "next/link";
import { User, LogOut, Heart, Package, Truck, LayoutDashboard, ChevronDown, ShieldCheck } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/account/Avatar";
import type { NavMobileMenuProps } from "./types";

function MobileLink({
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
      prefetch={false}
      onClick={onClick}
      className={cn(
        "flex items-center gap-2.5 px-2 py-2.5 text-sm font-medium transition-colors",
        accent ? "text-muted" : "text-white/75 hover:text-white"
      )}
    >
      <Icon className="w-4 h-4 shrink-0" />
      <span>{label}</span>
    </Link>
  );
}

/**
 * The panel lives in its own component, mounted only while the menu is open.
 *
 * DESIGN reset the "Our Work" accordion with an effect watching `isOpen`,
 * which sets state synchronously inside an effect (a documented cause of
 * cascading renders, and a lint error here). Unmounting on close resets the
 * accordion for free, and AnimatePresence still plays the exit animation.
 */
export function NavMobileMenu(props: NavMobileMenuProps) {
  return <AnimatePresence>{props.isOpen && <MobilePanel {...props} />}</AnimatePresence>;
}

function MobilePanel({
  user,
  isBackOffice,
  navLinks,
  services,
  projects,
  onClose,
  onLogout,
}: NavMobileMenuProps) {
  const isDistributor =
    user?.account_type === "DISTRIBUTOR_PENDING" || user?.account_type === "DISTRIBUTOR_VERIFIED";
  const [isMobileProjectsOpen, setIsMobileProjectsOpen] = useState(false);

  return (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="md:hidden overflow-hidden border-t border-white/10 bg-dark/97 backdrop-blur-md"
        >
          <div className="px-4 py-5 flex flex-col gap-1">
            {navLinks.map((link) => (
              link.label === "Academy" ? (
                <Link
                  key={link.label}
                  href={link.href}
                  onClick={onClose}
                  className="self-start mt-1 inline-flex items-center border border-gold/60 text-gold px-4 py-2 rounded-full text-sm font-semibold hover:bg-gold/10 transition-colors"
                >
                  {link.label}
                </Link>
              ) : link.label === "Our Work" ? (
                <div key="our-work-mobile" className="border-b border-white/5">
                  <button
                    type="button"
                    aria-expanded={isMobileProjectsOpen}
                    onClick={() => setIsMobileProjectsOpen((v) => !v)}
                    className="w-full flex items-center justify-between px-2 py-2.5 font-sans text-sm font-medium text-white/75 hover:text-white transition-colors"
                  >
                    Our Work
                    <ChevronDown className={cn(
                      "w-3.5 h-3.5 text-white/70 transition-transform duration-200",
                      isMobileProjectsOpen && "rotate-180"
                    )} />
                  </button>
                  <AnimatePresence>
                    {isMobileProjectsOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="pb-3 pl-2">
                          <p className="text-caption font-mono uppercase tracking-[0.22em] text-muted px-2 pt-1 pb-2">Our Services</p>
                          {services.map((p) => (
                            <Link
                              key={p.label}
                              href={p.href}
                              onClick={() => { onClose(); setIsMobileProjectsOpen(false); }}
                              className="block px-2 py-1.5 text-sm text-white/60 hover:text-white transition-colors"
                            >
                              {p.label}
                            </Link>
                          ))}
                          <p className="text-caption font-mono uppercase tracking-[0.22em] text-muted px-2 pt-3 pb-2">Coming Soon</p>
                          {projects.map((p) => (
                            <Link
                              key={p.label}
                              href={p.href}
                              onClick={() => { onClose(); setIsMobileProjectsOpen(false); }}
                              className="block px-2 py-1.5 text-sm text-white/70 hover:text-white/70 transition-colors"
                            >
                              {p.label}
                            </Link>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <Link
                  key={link.label}
                  href={link.href}
                  onClick={onClose}
                  className="px-2 py-2.5 font-sans text-sm font-medium text-white/75 hover:text-white transition-colors border-b border-white/5 last:border-0"
                >
                  {link.label}
                </Link>
              )
            ))}

            <div className="mt-3 pt-3 border-t border-white/10 flex flex-col gap-1">
              {user ? (
                <>
                  <div className="flex items-center gap-3 px-2 py-3 mb-1">
                    <Avatar src={user.avatar} name={user.full_name} email={user.email} size={36} />
                    <div>
                      <p className="text-sm font-semibold text-white">{user.full_name || "Your account"}</p>
                      <p className="text-caption text-white/60">{user.email}</p>
                    </div>
                  </div>

                  <MobileLink href="/profile" icon={User} label="My Profile" onClick={onClose} />
                  <MobileLink href="/saved" icon={Heart} label="Saved Items" onClick={onClose} />
                  <MobileLink href="/orders" icon={Package} label="My Orders" onClick={onClose} />
                  <MobileLink href="/academy/dashboard" icon={LayoutDashboard} label="Academy Dashboard" onClick={onClose} />

                  {!isDistributor && (
                    <MobileLink href="/become-distributor" icon={Truck} label="Become a Distributor" onClick={onClose} accent />
                  )}

                  {user.account_type === "DISTRIBUTOR_PENDING" && (
                    <div className="px-2 py-2 text-xs text-gold/80 bg-white/5 rounded-xl mt-1">
                      Distributor application pending review
                    </div>
                  )}

                  {isBackOffice && user.admin_url && (
                    <MobileLink href={user.admin_url} icon={ShieldCheck} label="Back Office" onClick={onClose} />
                  )}

                  <button
                    type="button"
                    onClick={() => { onLogout(); onClose(); }}
                    className="flex items-center gap-2.5 px-2 py-2.5 text-sm text-red-400 hover:text-red-300 transition-colors mt-1"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </>
              ) : (
                <Link
                  href="/login"
                  onClick={onClose}
                  className="w-full text-center rounded-full border border-white/20 bg-white/10 px-6 py-3 text-white font-semibold text-sm hover:bg-white/15 transition-colors"
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        </motion.div>
  );
}
