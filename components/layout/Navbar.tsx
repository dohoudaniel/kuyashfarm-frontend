"use client";

/**
 * Site header.
 *
 * The look is DESIGN's (ejirocastro/kuyashfarm): wordmark, the "Our Work"
 * mega-menu, the gold Academy pill, a brand rule that appears once scrolled.
 * The data is ours:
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

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";

import { cn } from "@/lib/utils";
import { NAV_LINKS } from "@/lib/constants";
import { useAuth } from "@/lib/context/AuthContext";
import { useCartStore } from "@/lib/store/useCartStore";
import CartButton from "@/components/cart/CartButton";
import CartDrawer from "@/components/cart/CartDrawer";
import { useCartDrawer } from "@/lib/store/useCartDrawer";
import { BrandLeaf } from "@/components/ui";
import { NavWorkMenu } from "./navbar/NavWorkMenu";
import { NavUserMenu } from "./navbar/NavUserMenu";
import { NavMobileMenu } from "./navbar/NavMobileMenu";
import type { ShowcaseSummary } from "@/lib/api/showcase";
import { BUILT_IN_PROJECTS, BUILT_IN_SERVICES, navLinks } from "@/lib/showcase";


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
  // "Our Work": published service and project records, or the built-in lists (CMS-7).
  const work = navLinks(showcase);
  const { user, isAuthenticated, isBackOffice, logout } = useAuth();
  const loadCart = useCartStore((state) => state.load);
  const pathname = usePathname();

  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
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
    const handler = () => { if (window.innerWidth >= 768) setIsMobileMenuOpen(false); };
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  // The cart follows the session; see the file comment.
  useEffect(() => {
    void loadCart();
  }, [isAuthenticated, loadCart]);

  const handleLogout = () => {
    void logout();
  };

  /** `#anchor` entries point at homepage sections; off the homepage, go there first. */
  const resolve = (href: string) => (href.startsWith("#") && pathname !== "/" ? `/${href}` : href);
  const resolvedLinks = NAV_LINKS.map((link) => ({ label: link.label, href: resolve(link.href) }));

  const navDark = isScrolled || !opensOnDarkHero(pathname);

  return (
    <>
      <nav className={cn(
        // Below the API-down banner when it is shown; see ApiStatusBanner.
        "fixed top-[var(--api-banner-h,0px)] left-0 right-0 z-40 transition-all duration-500",
        navDark
          ? "bg-dark/95 backdrop-blur-md shadow-[0_1px_0_rgba(255,255,255,0.06)]"
          : "bg-transparent"
      )}>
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

            {/* Desktop nav links */}
            <div className="hidden md:flex md:items-center md:gap-1">
              {resolvedLinks.map((link) => {
                const isActive = !link.href.includes("#") && pathname === link.href;

                if (link.label === "Academy") {
                  return (
                    <Link
                      key={link.label}
                      href={link.href}
                      className="ml-2 inline-flex min-h-11 items-center gap-1.5 border border-gold/60 text-gold px-4 rounded-full text-sm font-semibold hover:bg-gold/10 transition-colors duration-200"
                    >
                      {link.label}
                    </Link>
                  );
                }

                if (link.label === "Our Work") {
                  return (
                    <NavWorkMenu
                      key="our-work"
                      pathname={pathname}
                      services={work.services}
                      projects={work.projects}
                    />
                  );
                }

                return (
                  <Link
                    key={link.label}
                    href={link.href}
                    className={cn(
                      "relative inline-flex min-h-11 items-center px-3 font-sans text-sm font-medium transition-colors duration-200 group",
                      isActive ? "text-white" : "text-white/75 hover:text-white"
                    )}
                  >
                    {link.label}
                    <span className={cn(
                      "absolute bottom-2 left-3 right-3 h-px bg-muted transition-transform duration-200 origin-left",
                      isActive ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                    )} />
                  </Link>
                );
              })}
            </div>

            {/* Desktop right side */}
            <div className="hidden md:flex items-center gap-3">
              <CartButton onClick={openCart} />
              {isAuthenticated && user ? (
                <NavUserMenu user={user} isBackOffice={isBackOffice} onLogout={handleLogout} />
              ) : (
                <Link
                  href="/login"
                  className="inline-flex min-h-11 items-center rounded-full border border-white/20 bg-white/10 hover:bg-white/20 backdrop-blur-sm px-5 font-sans text-sm font-semibold text-white transition-all duration-200"
                >
                  Sign In
                </Link>
              )}
            </div>

            {/* Mobile: cart + hamburger */}
            <div className="md:hidden flex items-center gap-2">
              <CartButton onClick={openCart} />
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen((v) => !v)}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-white hover:bg-white/10 transition-colors"
                aria-label="Toggle menu"
                aria-expanded={isMobileMenuOpen}
              >
                <div className="w-5 h-4 flex flex-col justify-between">
                  <span className={cn("block h-0.5 bg-white rounded-full transition-all duration-300", isMobileMenuOpen && "rotate-45 translate-y-[7px]")} />
                  <span className={cn("block h-0.5 bg-white rounded-full transition-all duration-300", isMobileMenuOpen && "opacity-0 scale-x-0")} />
                  <span className={cn("block h-0.5 bg-white rounded-full transition-all duration-300", isMobileMenuOpen && "-rotate-45 -translate-y-[9px]")} />
                </div>
              </button>
            </div>
          </div>
        </div>

        <NavMobileMenu
          isOpen={isMobileMenuOpen}
          user={isAuthenticated ? user : null}
          isBackOffice={isBackOffice}
          navLinks={resolvedLinks}
          services={work.services}
          projects={work.projects}
          onClose={() => setIsMobileMenuOpen(false)}
          onLogout={handleLogout}
        />
      </nav>

      <CartDrawer isOpen={isCartOpen} onClose={closeCart} />
    </>
  );
}
