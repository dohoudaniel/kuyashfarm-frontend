"use client";

/**
 * Where the back office lives, for the app that mounts it (spec 23, SA-2).
 *
 * The same screens run in three places:
 *
 * - the site, under `/admin` (until SA-6 redirects it to the new hosts);
 * - `admin.kuyashfarm.com` and `staff.kuyashfarm.com`, at the root.
 *
 * Screens name each other by their screen path (`/orders`, `/`), never by a
 * full address, and ask this module for the link. Links to the public site
 * (a blog post, a customer's order page, sign-in) go to the site's own host.
 *
 * `screens` is the set of screens the app mounts. The staff app leaves the
 * administrator's screens out entirely, so a link to one is not drawn there.
 *
 * The defaults are the site's, so the site needs no provider.
 */

import { createContext, useContext, useMemo } from "react";

import { SUSPENDED_SCREENS } from "./nav";

export interface BackofficeRouting {
  /** Prefix of every screen: "/admin" on the site, "" in a back-office app. */
  base: string;
  /** The public site's origin, "" when the screens run on the site itself. */
  siteUrl: string;
  /** Screen paths this app mounts; undefined means every screen. */
  screens?: readonly string[];
  /** Screens switched off everywhere; defaults to `SUSPENDED_SCREENS`. Tests of a suspended screen pass []. */
  suspended?: readonly string[];
}

const SITE: BackofficeRouting = { base: "/admin", siteUrl: "" };

const RoutingContext = createContext<BackofficeRouting>(SITE);

export function BackofficeRoutingProvider({
  value,
  children,
}: {
  value: BackofficeRouting;
  children: React.ReactNode;
}) {
  return <RoutingContext.Provider value={value}>{children}</RoutingContext.Provider>;
}

/** The screen path a stored link names, or null when it is a public page. */
export function screenOf(link: string): string | null {
  if (link === "/admin" || link.startsWith("/admin?")) return "/" + link.slice("/admin".length);
  if (link.startsWith("/admin/")) return link.slice("/admin".length);
  return null;
}

function pathOnly(screen: string): string {
  const cut = screen.search(/[?#]/);
  const path = cut === -1 ? screen : screen.slice(0, cut);
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

/** The top-level screen a path belongs to: "/orders/x" → "/orders", "/" → "/". */
export function sectionOf(path: string): string {
  const [, first] = pathOnly(path).split("/");
  return first ? `/${first}` : "/";
}

export function routingHelpers({ base, siteUrl, screens, suspended = SUSPENDED_SCREENS }: BackofficeRouting) {
  const mounted = (screen: string) =>
    !suspended.includes(sectionOf(screen)) && (!screens || screens.includes(sectionOf(screen)));

  /** A screen's address in this app. "/" is the overview. */
  const href = (screen: string) => {
    if (!base) return screen;
    if (screen === "/") return base;
    if (screen.startsWith("/?") || screen.startsWith("/#")) return base + screen.slice(1);
    return base + screen;
  };

  /** A public page's address: the site's own host. */
  const site = (path: string) => siteUrl + path;

  /** The screen path of the current address, or null outside the back office. */
  const screenFor = (pathname: string): string | null => {
    if (!base) return pathOnly(pathname) || "/";
    if (pathname === base || pathname === `${base}/`) return "/";
    if (pathname.startsWith(`${base}/`)) return pathOnly(pathname.slice(base.length));
    return null;
  };

  /**
   * Whether a nav link is the current screen: exact for the overview (or it
   * would be current on every page), the section and below otherwise.
   */
  const isCurrent = (pathname: string, screen: string) => {
    const here = screenFor(pathname);
    if (here === null) return false;
    if (screen === "/") return here === "/";
    return here === screen || here.startsWith(`${screen}/`);
  };

  /**
   * A link stored by the API (a notification's `link`). Back-office links are
   * stored as `/admin/...`; they open here if this app has the screen, and on
   * the site otherwise. Anything else is a public page.
   */
  const fromStored = (link: string) => {
    const screen = screenOf(link);
    if (screen !== null && mounted(screen)) return href(screen);
    return site(link);
  };

  /**
   * Where to send somebody who is signed out. On the site, its own sign-in
   * page and back. In an app, the site's sign-in page with the full address to
   * return to (SA-5 lets the site send them back across hosts).
   */
  const signIn = (here: string) =>
    base ? `/login?next=${base}` : site(`/login?next=${encodeURIComponent(here)}`);

  return { href, site, mounted, isCurrent, fromStored, screenFor, signIn };
}

export function useBackofficeRouting() {
  const value = useContext(RoutingContext);
  return useMemo(() => routingHelpers(value), [value]);
}
