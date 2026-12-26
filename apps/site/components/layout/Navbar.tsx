"use client";

/**
 * Site header.
 *
 * Shop · Our work · Academy · For businesses · About, then the cart and
 * "Sign in" or the account menu (HN-3, owner decision 8 December 2026). The
 * three menus are disclosure buttons (`navbar/NavMenu.tsx`); on a phone the
 * same groups are headed lists in one panel. The current section carries
 * `aria-current`, never on a 404 (D-28, `NotFoundSignal`). The data is ours:
 *
 * - The user comes from `useAuth` (`/auth/me/`), not a localStorage key, and
 *   signing out calls the API so the refresh token is actually revoked.
 * - "Sign in" goes to `/login`. DESIGN's AuthModal faked sign-in locally.
 * - The cart reloads whenever `isAuthenticated` changes, because a signed-in
 *   user's basket is keyed to their account and an anonymous visitor's to
 *   their session id. `afterSignIn` merges the guest basket *before* flipping
 *   that flag, so this reload sees the merged basket (OI-1).
 *
 * Mounted once by `SiteChrome` in the root layout, never inside a page: a
 * header mounted per page remounts on every navigation and re-fetches the
 * cart each time.
 */

import { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";

import { cn } from "@kuyash/ui/utils";
import { useAuth } from "@kuyash/auth/AuthContext";
import { useCartStore } from "@kuyash/site-kit/store/useCartStore";
import CartButton from "@/components/cart/CartButton";
import CartDrawer from "@/components/cart/CartDrawer";
import { useCartDrawer } from "@/lib/store/useCartDrawer";
import { BrandLeaf } from "@kuyash/ui";
import { NavMenu } from "./navbar/NavMenu";
import { NavUserMenu } from "./navbar/NavUserMenu";
import { NavMobileMenu } from "./navbar/NavMobileMenu";
import { buildNav, linkState } from "./navbar/model";
import { useHydrated } from "@/lib/use-hydrated";
import { useIsNotFound } from "./NotFoundSignal";
import type { ShowcaseSummary } from "@kuyash/api/showcase";
import { BUILT_IN_PROJECTS, BUILT_IN_SERVICES, navLinks } from "@kuyash/site-kit/lib/showcase";

const MOBILE_MENU_ID = "site-mobile-menu";
/** The width from which the desktop links show (Tailwind `lg`). */
const DESKTOP_MIN = 1024;

/**
 * Where the header may sit transparent over the top of the page.
 *
 * DESIGN's pages open on a dark hero, so white header text reads over them;
 * DESIGN listed the exceptions that open light. Every other route — the shop,
 * checkout, account, admin, driver screens — opens on white, where a
 * transparent header with white text is invisible, so it starts solid there.
 */
// Exact addresses, never prefixes (D-03, design audit 7 December 2026). A
// prefix such as "/services/" also matched every address that does not exist,
// so a mistyped link rendered the cream 404 page under white header text
// (1.04:1, the menu button invisible on a phone). /about is not here: it opens
// on a cream hero. The groundnut-oil page opens light too.
const LIGHT_TOP_PAGES = ["/services/groundnut-oil-production"];
const DARK_HERO_PAGES = new Set([
  "/",
  "/academy",
  "/blog",
  ...[...BUILT_IN_SERVICES, ...BUILT_IN_PROJECTS]
    .map((link) => link.href)
    .filter((href) => !LIGHT_TOP_PAGES.includes(href)),
]);

/** True only for a page known to open on a dark full-bleed photo. */
export function opensOnDarkHero(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return DARK_HERO_PAGES.has(path);
}

export function Navbar({ showcase = [] }: { showcase?: ShowcaseSummary[] } = {}) {
  // "Our services" and "Coming soon": published service and project
  // records, or the built-in lists (CMS-7).
  const work = navLinks(showcase);
  const entries = buildNav(work.services, work.projects);
  const { user, isAuthenticated, isLoading: sessionLoading, isBackOffice, logout } = useAuth();
  const loadCart = useCartStore((state) => state.load);
  const pathname = usePathname();

  // Nothing is marked current on a 404 (D-28), nor in the server's HTML,
  // which cannot know yet whether the page under the header is one.
  const isNotFound = useIsNotFound();
  const showActive = useHydrated() && !isNotFound;

  const [isScrolled, setIsScrolled] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  // A change of address closes the menus, whatever caused it (a link, the
  // back button). Adjusted during render rather than in an effect, as React's
  // "You might not need an effect" describes.
  const [menusPath, setMenusPath] = useState(pathname);
  if (menusPath !== pathname) {
    setMenusPath(pathname);
    setOpenMenuId(null);
    setIsMobileMenuOpen(false);
  }
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const isCartOpen = useCartDrawer((state) => state.isOpen);
  const openCart = useCartDrawer((state) => state.open);
  const closeCart = useCartDrawer((state) => state.close);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 24);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handler = () => { if (window.innerWidth >= DESKTOP_MIN) setIsMobileMenuOpen(false); };
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  // The cart follows the session; see the file comment. Not before it is
  // known whose it is: that fetched a guest's basket, then merged it (A4
  // FE-19). A visitor who is not signed in is known at once.
  useEffect(() => {
    if (sessionLoading) return;
    void loadCart();
  }, [isAuthenticated, sessionLoading, loadCart]);

  const handleLogout = () => {
    void logout();
  };

  const closeMenu = () => setOpenMenuId(null);
  const closeMobileMenu = () => setIsMobileMenuOpen(false);

  // A 404 always gets the solid header: its page is cream, not a dark photo.
  const navDark = isScrolled || isNotFound || !opensOnDarkHero(pathname);

  return (
    <>
      <nav
        aria-label="Main"
        onKeyDown={(event) => {
          if (event.key === "Escape" && isMobileMenuOpen) {
            closeMobileMenu();
            menuButtonRef.current?.focus();
          }
        }}
        className={cn(
          // Below the API-down banner when it is shown; see ApiStatusBanner.
          "fixed top-[var(--api-banner-h,0px)] left-0 right-0 z-40 transition-all duration-500",
          navDark
            ? "bg-dark/95 backdrop-blur-md shadow-[0_1px_0_rgba(255,255,255,0.06)]"
            : // Transparent over a dark hero, with a scrim of its own so white
              // text never sits on a pale patch of photo (D-03).
              "bg-linear-to-b from-dark/60 to-transparent"
        )}
      >
        {/* brand accent line */}
        <div className={cn(
          "absolute top-0 left-0 right-0 h-0.5 bg-brand transition-opacity duration-500",
          navDark ? "opacity-100" : "opacity-0"
        )} />

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">

            {/* Logo */}
            <Link href="/" className="flex min-h-11 items-center gap-2.5 group">
              <div className="w-7 h-7 rounded-lg bg-brand flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
                <BrandLeaf className="w-4 h-4 text-white" />
              </div>
              <div className="flex flex-col leading-none">
                <span className="font-serif text-lg font-bold text-white tracking-tight">Kuyash</span>
                <span className="font-sans text-caption font-semibold uppercase tracking-[0.2em] text-white/60 mt-0.5">Integrated Farm</span>
              </div>
            </Link>

            {/* Desktop links */}
            <ul id="site-nav-links" className="hidden lg:flex lg:items-center lg:gap-1">
              {entries.map((entry) => {
                if (entry.kind === "menu") {
                  return (
                    <li key={entry.id}>
                      <NavMenu
                        id={entry.id}
                        label={entry.label}
                        description={entry.description}
                        sections={entry.sections}
                        pathname={pathname}
                        showActive={showActive}
                        isOpen={openMenuId === entry.id}
                        onToggle={() => setOpenMenuId(openMenuId === entry.id ? null : entry.id)}
                        onOpen={() => setOpenMenuId(entry.id)}
                        onClose={closeMenu}
                      />
                    </li>
                  );
                }

                const state = showActive ? linkState(entry, pathname) : null;
                return (
                  <li key={entry.href}>
                    <Link
                      href={entry.href}
                      aria-current={state === "page" ? "page" : state === "section" ? "true" : undefined}
                      className={cn(
                        "group relative inline-flex min-h-11 items-center px-3 font-sans text-small font-medium transition-colors duration-200",
                        state ? "text-white" : "text-on-dark-body hover:text-white"
                      )}
                    >
                      {entry.label}
                      <span aria-hidden className={cn(
                        "absolute bottom-2 left-3 right-3 h-px bg-muted transition-transform duration-200 origin-left",
                        state ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                      )} />
                    </Link>
                  </li>
                );
              })}
            </ul>

            {/* Desktop right side */}
            <div className="hidden lg:flex items-center gap-3">
              <CartButton onClick={openCart} />
              {isAuthenticated && user ? (
                <NavUserMenu user={user} isBackOffice={isBackOffice} onLogout={handleLogout} />
              ) : (
                <Link
                  href="/login"
                  className="inline-flex min-h-11 items-center rounded-full border border-white/20 bg-white/10 hover:bg-white/20 backdrop-blur-sm px-5 font-sans text-small font-semibold text-white transition-all duration-200"
                >
                  Sign in
                </Link>
              )}
            </div>

            {/* Phone and tablet: cart + menu button */}
            <div className="lg:hidden flex items-center gap-2">
              <CartButton onClick={openCart} />
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setIsMobileMenuOpen((open) => !open)}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-white hover:bg-white/10 transition-colors"
                aria-label="Menu"
                aria-expanded={isMobileMenuOpen}
                aria-controls={MOBILE_MENU_ID}
              >
                <div aria-hidden className="w-5 h-4 flex flex-col justify-between">
                  <span className={cn("block h-0.5 bg-white rounded-full transition-all duration-300", isMobileMenuOpen && "rotate-45 translate-y-[7px]")} />
                  <span className={cn("block h-0.5 bg-white rounded-full transition-all duration-300", isMobileMenuOpen && "opacity-0 scale-x-0")} />
                  <span className={cn("block h-0.5 bg-white rounded-full transition-all duration-300", isMobileMenuOpen && "-rotate-45 -translate-y-[9px]")} />
                </div>
              </button>
            </div>
          </div>
        </div>

        <NavMobileMenu
          id={MOBILE_MENU_ID}
          isOpen={isMobileMenuOpen}
          user={isAuthenticated ? user : null}
          isBackOffice={isBackOffice}
          entries={entries}
          pathname={pathname}
          showActive={showActive}
          onClose={closeMobileMenu}
          onLogout={handleLogout}
        />
      </nav>

      <CartDrawer isOpen={isCartOpen} onClose={closeCart} />
    </>
  );
}
