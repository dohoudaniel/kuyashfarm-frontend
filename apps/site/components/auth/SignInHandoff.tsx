"use client";

/**
 * The moment between signing in and arriving in an app (spec 23 SA-7 mockup,
 * SA-8f).
 *
 * The sign-in page is on the site and the back office is on another host, so
 * a back-office account leaves by a full page load. Without this card the
 * page flashed and a different-looking app appeared; with it, the person sees
 * where they are going and that it is on purpose.
 *
 * Owner decisions (11 December): the card shows for 2.5 seconds, then goes,
 * and "Go now" leaves at once. Below it, each other app the account has that
 * this build has an address for, then always the shop. It covers the whole
 * screen, over the farm photo. Customers never see it: they stay on the site.
 *
 * With reduced motion the bar does not move (the theme cuts every animation
 * to nothing), and the page still goes when the time is up.
 *
 * It is drawn on <body>, and everything else there is made inert while it
 * shows: the site's header and footer are underneath, and a keyboard must not
 * wander into them.
 */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ArrowRight, ChevronRight, LayoutGrid, Store, Truck } from "lucide-react";

import { appOf, otherApps, type AppUrls, type BackofficeApp } from "@kuyash/auth/destination";
import { SitePhoto } from "@kuyash/site-kit/site-photos/SitePhoto";
import { BrandLeaf } from "@kuyash/ui/BrandLeaf";
import { buttonClasses } from "@kuyash/ui/Button";

/** How long the card stays before the page goes. The bar's animation matches it. */
export const HANDOFF_MS = 2500;

/** What each app is, in the words on the card. */
const APPS: Record<BackofficeApp, { lead: string; holds: string; name: string }> = {
  admin: {
    lead: "Taking you to the back office.",
    holds: "Orders, stock, customers and settings",
    name: "Back office",
  },
  staff: {
    lead: "Taking you to the back office.",
    holds: "Orders, stock and deliveries",
    name: "Back office",
  },
  driver: {
    lead: "Taking you to today's run.",
    holds: "Your deliveries for today",
    name: "Driver app",
  },
};

const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

interface Props {
  user: { full_name?: string; apps?: string[] };
  /** The absolute address on the account's app, from `destinationAfterSignIn`. */
  destination: string;
  urls: AppUrls;
}

export function SignInHandoff({ user, destination, urls }: Props) {
  const app = appOf(destination, urls) ?? "admin";
  const about = APPS[app];
  const others = otherApps(user, urls, app);
  const firstName = (user.full_name ?? "").trim().split(/\s+/)[0] ?? "";
  const go = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  /** Where the card is drawn: its own element on <body>, made once. */
  const [layer] = useState<HTMLElement | null>(() =>
    typeof document === "undefined" ? null : document.createElement("div"),
  );

  useEffect(() => {
    if (!layer) return;
    const behind = Array.from(document.body.children).filter(
      (element): element is HTMLElement => element instanceof HTMLElement && !element.inert,
    );
    document.body.appendChild(layer);
    behind.forEach((element) => (element.inert = true));
    return () => {
      behind.forEach((element) => (element.inert = false));
      layer.remove();
    };
  }, [layer]);

  useEffect(() => {
    if (layer) go.current?.focus();
  }, [layer]);

  useEffect(() => {
    timer.current = setTimeout(() => {
      timer.current = null;
      window.location.assign(destination);
    }, HANDOFF_MS);
    return stop;
  }, [destination]);

  const leaveNow = () => {
    stop();
    window.location.assign(destination);
  };

  if (!layer) return null;

  return createPortal(
    <main className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto px-4 py-6">
      <SitePhoto
        place="site.sign-in-handoff"
        decorative
        fill
        priority
        sizes="100vw"
        className="-z-20 object-cover"
      />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-dark2/90 to-ink/90" />

      <div className="flex w-full max-w-[460px] flex-col gap-5 rounded-card bg-white p-6 shadow-dropdown sm:p-8">
        <p className="flex items-center gap-2.5 font-serif text-lead font-bold text-ink">
          <span className="grid h-10 w-10 place-items-center rounded-input bg-action text-white">
            <BrandLeaf className="h-5 w-5" />
          </span>
          Kuyash
        </p>

        <div>
          <h1 className="text-balance font-serif text-h2 font-bold leading-tight text-ink">
            {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
          </h1>
          <p role="status" className="mt-1.5 text-lead text-body">
            {about.lead}
          </p>
        </div>

        <div className="flex items-center gap-3.5 rounded-input border border-wash-edge bg-wash px-4 py-3.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-input border border-wash-edge bg-white text-label">
            {app === "driver" ? <Truck aria-hidden className="h-5 w-5" /> : <LayoutGrid aria-hidden className="h-5 w-5" />}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-base font-semibold text-ink">{hostOf(destination)}</span>
            <span className="block text-small text-body">{about.holds}</span>
          </span>
        </div>

        <div aria-hidden className="-mt-2 h-1 overflow-hidden rounded-pill bg-wash">
          <div className="h-full origin-left animate-handoff-fill rounded-pill bg-action" />
        </div>

        <button ref={go} type="button" onClick={leaveNow} className={buttonClasses({ size: "lg", className: "w-full" })}>
          Go now <ArrowRight aria-hidden className="h-5 w-5" />
        </button>

        <div className="flex flex-col gap-2 border-t border-border pt-4">
          {others.some((other) => other.app === "driver") && (
            <p className="text-small text-body">You also drive for the farm.</p>
          )}
          <ul aria-label="Somewhere else instead" className="flex flex-col gap-2">
            {others.map((other) => (
              <li key={other.app}>
                <a href={`${other.origin}/`} onClick={stop} className={ROW}>
                  {other.app === "driver" ? (
                    <Truck aria-hidden className="h-5 w-5 shrink-0 text-label" />
                  ) : (
                    <LayoutGrid aria-hidden className="h-5 w-5 shrink-0 text-label" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-semibold text-ink">{APPS[other.app].name}</span>
                    <span className="block truncate text-small text-body">{hostOf(other.origin)}</span>
                  </span>
                  <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-body" />
                </a>
              </li>
            ))}
            <li>
              <Link href="/" onClick={stop} className={ROW}>
                <Store aria-hidden className="h-5 w-5 shrink-0 text-label" />
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold text-ink">The shop</span>
                  <span className="block truncate text-small text-body">{window.location.host}</span>
                </span>
                <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-body" />
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </main>,
    layer,
  );
}

const ROW =
  "flex min-h-15 items-center gap-3 rounded-input border border-border px-3 py-2 transition-colors hover:border-wash-edge hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action";
