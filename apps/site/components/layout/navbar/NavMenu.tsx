"use client";

/**
 * One desktop menu in the header: a disclosure button and its panel (HN-3).
 *
 * A disclosure, not an ARIA `menu`: the panel holds ordinary links, reached
 * with Tab. The button says whether it is open (`aria-expanded`) and which
 * panel it opens (`aria-controls`). Escape closes it and puts focus back on
 * the button; so does a click outside, moving focus elsewhere, and following
 * a link. The open state lives in `Navbar`, so one menu opens at a time and a
 * change of address closes it.
 */

import { useEffect, useId, useRef } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

import { cn } from "@kuyash/ui/utils";
import { linkState, menuIsCurrent, type NavSection } from "./model";
import type { NavMenuProps } from "./types";

export function NavMenu({ id, label, sections, pathname, showActive, isOpen, onToggle, onClose }: NavMenuProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const current = showActive && menuIsCurrent(sections, pathname);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) onClose();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [isOpen, onClose]);

  return (
    <div
      ref={rootRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape" && isOpen) {
          event.stopPropagation();
          onClose();
          buttonRef.current?.focus();
        }
      }}
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null;
        if (isOpen && next && !rootRef.current?.contains(next)) onClose();
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={isOpen}
        aria-controls={id}
        aria-current={current ? "true" : undefined}
        onClick={onToggle}
        className={cn(
          "group relative inline-flex min-h-11 items-center gap-1 px-3 font-sans text-small font-medium transition-colors duration-200",
          isOpen || current ? "text-white" : "text-on-dark-body hover:text-white",
        )}
      >
        {label}
        <ChevronDown
          aria-hidden
          className={cn("h-3.5 w-3.5 transition-transform duration-200", isOpen && "rotate-180")}
        />
        <span
          aria-hidden
          className={cn(
            "absolute bottom-2 left-3 right-3 h-px origin-left bg-muted transition-transform duration-200",
            current ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100",
          )}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            id={id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="absolute left-0 top-full z-50 mt-2 w-72 rounded-2xl border border-white/10 bg-dark p-2 shadow-2xl"
          >
            {sections.map((section, index) => (
              <MenuSection
                key={section.heading ?? index}
                section={section}
                pathname={pathname}
                showActive={showActive}
                onNavigate={onClose}
                divided={index > 0}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MenuSection({
  section,
  pathname,
  showActive,
  onNavigate,
  divided,
}: {
  section: NavSection;
  pathname: string;
  showActive: boolean;
  onNavigate: () => void;
  divided: boolean;
}) {
  const headingId = useId();
  return (
    <div className={cn(divided && "mt-1 border-t border-white/10 pt-1")}>
      {section.heading && (
        <p id={headingId} className="eyebrow px-3 pb-1 pt-2 text-on-dark-label">
          {section.heading}
        </p>
      )}
      <ul aria-labelledby={section.heading ? headingId : undefined}>
        {section.links.map((link) => {
          const isPage = showActive && linkState(link, pathname) === "page";
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                prefetch={false}
                onClick={onNavigate}
                aria-current={isPage ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center rounded-lg px-3 font-sans text-small transition-colors duration-150 hover:bg-white/5",
                  isPage ? "font-semibold text-white" : "text-on-dark-body hover:text-white",
                )}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
