"use client";

/**
 * The header and footer, mounted once for the whole application.
 *
 * **Why this exists.** `<Navbar />` and `<Footer />` used to be imported and
 * rendered by twenty-four individual pages. In the App Router a component
 * inside a page unmounts and remounts on every client-side navigation, so:
 *
 *  * `Navbar`'s `useEffect` called `loadCart()` **on every page view**. Browse
 *    six products and the app makes six identical cart requests, none of which
 *    can return anything new.
 *  * The scroll-position state reset, so the header's scrolled styling flashed
 *    back to its top-of-page appearance on each navigation.
 *  * The whole header re-animated in, which is the subtle jankiness that reads
 *    as "this site is slow" without anybody being able to point at what.
 *
 * A layout persists across navigations within its subtree. Mounting the chrome
 * here means one cart request per session rather than one per page, and the
 * header simply stays put — which is what a header is supposed to do.
 *
 * **Why a client component rather than route groups.** Route groups
 * (`(marketing)` / `(app)`) are the more idiomatic answer and were rejected:
 * they mean physically moving twenty-four route directories, which breaks
 * every relative import and every `loading.tsx`/`error.tsx` sibling in one
 * commit. This achieves the same result and can be read in one screen.
 */

import { usePathname } from "next/navigation";

import { Suspense, useSyncExternalStore } from "react";

import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import type { ShowcaseSummary } from "@kuyash/api/showcase";
import { RouteProgress } from "@/components/layout/RouteProgress";
import { PageTransition } from "@/components/layout/PageTransition";
import { ApiStatusBanner } from "@/components/layout/ApiStatusBanner";
import type { StoreConfig } from "@kuyash/api/types";
import { hasSessionHint } from "@kuyash/api/client";
import { useAuth } from "@kuyash/auth/AuthContext";
import { SessionNotice } from "@kuyash/auth/SessionNotice";
import { AccountShell } from "@/components/account/AccountShell";
import { chromeFor, inCustomerArea, type Session } from "@/components/layout/chrome";

/*
 * Sections that bring their own chrome (`chrome.ts`): the back office has
 * `AdminShell`, its own sidebar and header, and the driver screen is a
 * single-purpose view used one-handed at a gate. Rendering a storefront header
 * over either would be worse than untidy: on the driver's phone it costs
 * vertical space that the delivery buttons need. The signed-in customer area
 * has `AccountShell`.
 */

const subscribeNothing = () => () => {};

export function SiteChrome({
  children,
  config = null,
  apiDown = false,
  showcase = [],
}: {
  children: React.ReactNode;
  /**
   * Store settings, fetched once by the root layout on the server.
   *
   * Passed down rather than fetched here: this component is a Client
   * Component (it reads `usePathname`), so fetching would mean a request from
   * every visitor's browser on every page load for a value that changes
   * perhaps monthly.
   */
  config?: StoreConfig | null;
  /**
   * Whether the API answered while the server rendered this page.
   *
   * Passed down rather than probed here for the same reason `config` is: this
   * is a Client Component, and asking from the browser would mean a request
   * per visitor per page load for something the server already knows.
   */
  apiDown?: boolean;
  /** Published service and project records for the menu and footer (CMS-7). */
  showcase?: ShowcaseSummary[];
}) {
  const pathname = usePathname();
  const bare = chromeFor(pathname, "out") === "bare";

  // The progress bar rides above *everything*, including the back office and
  // the driver screen — those navigate too, and the reason for it (no feedback
  // between tap and paint) applies there just as much.
  //
  // `Suspense` because `RouteProgress` reads `useSearchParams`, which opts the
  // whole subtree into client rendering without a boundary — and that would
  // turn every static marketing page dynamic.
  const chrome = (
    <>
      <Suspense fallback={null}>
        <RouteProgress />
      </Suspense>
      {/* Above the navbar and inside the bare shells too: the back office and
          the driver screen are *more* affected by a missing API than the
          marketing pages, not less — every screen there is data. */}
      <ApiStatusBanner initiallyDown={Boolean(apiDown)} />
    </>
  );

  if (bare) {
    return (
      <>
        {chrome}
        {children}
      </>
    );
  }

  const site = (
    <>
      {/* WCAG 2.4.1: the first focusable element, so keyboard and switch
          users can pass the header instead of tabbing through every link
          in it on every page. Visible only when focused. */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-primary"
      >
        Skip to main content
      </a>
      {chrome}
      <Navbar showcase={showcase} />
      {/* `tabIndex={-1}` so the skip link moves focus here, not only the
          scroll position. No outline: it is a container, not a control. */}
      <div id="main-content" tabIndex={-1} className="outline-none">
        <PageTransition>{children}</PageTransition>
      </div>
      <Footer config={config} showcase={showcase} />
    </>
  );

  // Only customer pages ask about the session, so the rest of the site
  // (static marketing pages included) renders exactly as before.
  if (inCustomerArea(pathname)) {
    return (
      <CustomerChrome chrome={chrome} site={site}>
        {children}
      </CustomerChrome>
    );
  }

  return site;
}

/**
 * A customer page: the account shell while someone is, or may be, signed in;
 * the public chrome once it is clear nobody is.
 */
function CustomerChrome({
  chrome,
  site,
  children,
}: {
  chrome: React.ReactNode;
  site: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { isAuthenticated, isLoading } = useAuth();
  // `true` on the server, so a signed-in customer's first paint is the shell;
  // in the browser it is read from the readable session cookie at once. The
  // shop is everybody's page: a visitor and a search engine get the public
  // header and footer first, and a customer's browser changes to the shell.
  const mayHaveSession = useSyncExternalStore(subscribeNothing, hasSessionHint, () => pathname !== "/shop");
  const session: Session = isAuthenticated ? "in" : isLoading && mayHaveSession ? "unknown" : "out";

  if (chromeFor(pathname, session) !== "customer") return site;

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-primary"
      >
        Skip to main content
      </a>
      {chrome}
      <AccountShell>
        <SessionNotice className="mx-4 my-4 lg:mx-8" />
        {children}
      </AccountShell>
    </>
  );
}
