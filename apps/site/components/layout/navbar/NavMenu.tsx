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
 *
 * Like DESIGN's menu, it also opens when a mouse moves over it and closes
 * when the mouse leaves; touch and pens open it with a tap only. The panel
 * hangs from padding, not a margin, so the pointer never crosses a gap on
 * its way down. A menu with a description opens with a short header, and
 * two groups sit side by side (DESIGN's "Our Work" panel).
 */

import { useEffect, useId, useRef, type PointerEvent } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { m as motion, AnimatePresence } from "framer-motion";

import { cn } from "@kuyash/ui/utils";
import { linkState, menuIsCurrent, type NavSection } from "./model";
import type { NavMenuProps } from "./types";

export function NavMenu({
  id,
  label,
  description,
  sections,
  pathname,
  showActive,
  isOpen,
  onToggle,
  onOpen,
  onClose,
}: NavMenuProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const current = showActive && menuIsCurrent(sections, pathname);
  // Set when the mouse opened the menu, so the click that usually follows
  // keeps it open instead of closing it again.
  const openedByHover = useRef(false);
  const columns = sections.length > 1 && sections.every((section) => section.heading) ? 2 : 1;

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
      onPointerEnter={(event: PointerEvent) => {
        if (event.pointerType !== "mouse" || isOpen) return;
        openedByHover.current = true;
        onOpen();
      }}
      onPointerLeave={(event: PointerEvent) => {
        if (event.pointerType !== "mouse") return;
        openedByHover.current = false;
        if (isOpen) onClose();
      }}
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
        onClick={() => {
          if (isOpen && openedByHover.current) {
            openedByHover.current = false;
            return;
          }
          openedByHover.current = false;
          onToggle();
        }}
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
          // pt-2 is the bridge: the pointer stays inside the menu on its way down.
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="absolute left-0 top-full z-50 pt-2"
          >
            <div
              id={id}
              className={cn(
                "overflow-hidden rounded-2xl border border-white/10 bg-dark shadow-2xl",
                columns === 2 ? "w-[30rem]" : "w-80",
              )}
            >
              {description && (
                <div className="border-b border-white/10 px-5 pb-3 pt-4">
                  <p className="font-serif text-small font-semibold text-white">{label}</p>
                  <p className="mt-0.5 text-caption text-on-dark-label">{description}</p>
                </div>
              )}
              <div
                data-columns={columns}
                className={cn("p-2", columns === 2 && "grid grid-cols-2 divide-x divide-white/10")}
              >
                {sections.map((section, index) => (
                  <MenuSection
                    key={section.heading ?? index}
                    section={section}
                    pathname={pathname}
                    showActive={showActive}
                    onNavigate={onClose}
                    divided={columns === 1 && index > 0}
                    inColumn={columns === 2}
                  />
                ))}
              </div>
            </div>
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
  inColumn,
}: {
  section: NavSection;
  pathname: string;
  showActive: boolean;
  onNavigate: () => void;
  divided: boolean;
  inColumn: boolean;
}) {
  const headingId = useId();
  return (
    <div className={cn(divided && "mt-1 border-t border-white/10 pt-1", inColumn && "px-1 first:pr-2 last:pl-2")}>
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
                  "flex min-h-11 items-center rounded-lg px-3 py-1.5 font-sans text-small pointer-fine:min-h-9 transition-colors duration-150 hover:bg-white/5",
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
