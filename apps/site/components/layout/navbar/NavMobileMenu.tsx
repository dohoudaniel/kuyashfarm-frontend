"use client";

import { Fragment, useId } from "react";
import Link from "next/link";
import { House, User, LogOut, Heart, Package, Truck, LayoutDashboard, ShieldCheck } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

import { cn } from "@kuyash/ui/utils";
import { Avatar } from "@kuyash/ui/Avatar";
import { backOfficeHref, configuredAppUrls } from "@kuyash/auth/destination";
import { linkState, menuIsCurrent, type NavSection } from "./model";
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
        "flex min-h-11 items-center gap-2.5 px-2 text-small font-medium transition-colors",
        accent ? "text-on-dark-label" : "text-on-dark-body hover:text-white"
      )}
    >
      <Icon className="w-4 h-4 shrink-0" aria-hidden />
      <span>{label}</span>
    </Link>
  );
}

const LINK = "flex min-h-11 items-center px-2 font-sans text-small transition-colors";

/**
 * The phone menu (HN-3): the header's groups as headed lists, then the
 * account. Mounted only while open, so its id exists only then; `Navbar`
 * closes it on Escape (focus back on the menu button) and on navigation.
 */
export function NavMobileMenu(props: NavMobileMenuProps) {
  return <AnimatePresence>{props.isOpen && <MobilePanel {...props} />}</AnimatePresence>;
}

function MobilePanel({
  id,
  user,
  isBackOffice,
  entries,
  pathname,
  showActive,
  onClose,
  onLogout,
}: NavMobileMenuProps) {
  const isDistributor =
    user?.account_type === "DISTRIBUTOR_PENDING" || user?.account_type === "DISTRIBUTOR_VERIFIED";
  // The person's own app once it is live, else the site's /admin (SA-6).
  const backOffice = user ? backOfficeHref(user, configuredAppUrls()) : null;

  return (
    <motion.div
      id={id}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="lg:hidden max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-white/10 bg-dark"
    >
      <div className="flex flex-col gap-1 px-4 py-5">
        <ul className="flex flex-col gap-2">
          {entries.map((entry) => {
            if (entry.kind === "link") {
              const state = showActive ? linkState(entry, pathname) : null;
              return (
                <li key={entry.href} className="border-b border-white/5 pb-2">
                  <Link
                    href={entry.href}
                    onClick={onClose}
                    aria-current={state === "page" ? "page" : state === "section" ? "true" : undefined}
                    className={cn(LINK, "font-semibold", state ? "text-white" : "text-on-dark-body hover:text-white")}
                  >
                    {entry.label}
                  </Link>
                </li>
              );
            }
            return (
              <li key={entry.id} className="border-b border-white/5 pb-2">
                <MobileGroup
                  label={entry.label}
                  sections={entry.sections}
                  pathname={pathname}
                  showActive={showActive}
                  onClose={onClose}
                />
              </li>
            );
          })}
        </ul>

        <div className="mt-3 pt-3 border-t border-white/10 flex flex-col gap-1">
          {user ? (
            <>
              <div className="flex items-center gap-3 px-2 py-3 mb-1">
                <Avatar src={user.avatar} name={user.full_name} email={user.email} size={36} />
                <div>
                  <p className="text-small font-semibold text-white">{user.full_name || "Your account"}</p>
                  <p className="text-caption text-white/60">{user.email}</p>
                </div>
              </div>

              <MobileLink href="/account" icon={House} label="Your account" onClick={onClose} />
              <MobileLink href="/profile" icon={User} label="My profile" onClick={onClose} />
              <MobileLink href="/saved" icon={Heart} label="Saved items" onClick={onClose} />
              <MobileLink href="/orders" icon={Package} label="My orders" onClick={onClose} />
              <MobileLink href="/academy/dashboard" icon={LayoutDashboard} label="Academy dashboard" onClick={onClose} />

              {!isDistributor && (
                <MobileLink href="/become-distributor" icon={Truck} label="Become a distributor" onClick={onClose} accent />
              )}

              {user.account_type === "DISTRIBUTOR_PENDING" && (
                <div className="px-2 py-2 text-caption text-gold/80 bg-white/5 rounded-xl mt-1">
                  Distributor application pending review
                </div>
              )}

              {isBackOffice && backOffice && (
                <MobileLink href={backOffice} icon={ShieldCheck} label="Back office" onClick={onClose} />
              )}

              <button
                type="button"
                onClick={() => { onLogout(); onClose(); }}
                className="flex min-h-11 items-center gap-2.5 px-2 text-small text-error-on-dark/80 hover:text-error-on-dark transition-colors mt-1"
              >
                <LogOut className="w-4 h-4" aria-hidden />
                <span>Sign out</span>
              </button>
            </>
          ) : (
            <Link
              href="/login"
              onClick={onClose}
              className="flex min-h-11 w-full items-center justify-center rounded-full border border-white/20 bg-white/10 px-6 text-white font-semibold text-small hover:bg-white/15 transition-colors"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </motion.div>
  );
}

/** One menu as a headed list; a sub-list ("Coming soon") nests inside it. */
function MobileGroup({
  label,
  sections,
  pathname,
  showActive,
  onClose,
}: {
  label: string;
  sections: NavSection[];
  pathname: string;
  showActive: boolean;
  onClose: () => void;
}) {
  const headingId = useId();
  const current = showActive && menuIsCurrent(sections, pathname);

  const links = (section: NavSection) =>
    section.links.map((link) => {
      const isPage = showActive && linkState(link, pathname) === "page";
      return (
        <li key={link.href}>
          <Link
            href={link.href}
            onClick={onClose}
            aria-current={isPage ? "page" : undefined}
            className={cn(LINK, "pl-4", isPage ? "font-semibold text-white" : "text-on-dark-body hover:text-white")}
          >
            {link.label}
          </Link>
        </li>
      );
    });

  return (
    <>
      <p id={headingId} className={cn("eyebrow px-2 pb-1 pt-2", current ? "text-white" : "text-on-dark-label")}>
        {label}
      </p>
      <ul aria-labelledby={headingId}>
        {sections.map((section, index) =>
          section.heading ? (
            <li key={section.heading}>
              <SubList heading={section.heading}>{links(section)}</SubList>
            </li>
          ) : (
            <Fragment key={index}>{links(section)}</Fragment>
          ),
        )}
      </ul>
    </>
  );
}

function SubList({ heading, children }: { heading: string; children: React.ReactNode }) {
  const headingId = useId();
  return (
    <>
      <p id={headingId} className="px-2 pl-4 pb-1 pt-2 text-caption font-semibold text-on-dark-label">
        {heading}
      </p>
      <ul aria-labelledby={headingId} className="pl-2">
        {children}
      </ul>
    </>
  );
}
