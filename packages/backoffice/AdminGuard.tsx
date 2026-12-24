"use client";

/**
 * Who may see the back office.
 *
 * **This is not the security boundary.** Every `/staff/*` endpoint enforces
 * `IsStaff` or `IsAdmin` server-side, and that is what actually protects the
 * data — anyone can edit what this component decides. What it does is stop a
 * customer who wanders to `/admin` from seeing a broken page full of 403s, and
 * stop the admin chrome rendering for a fraction of a second before the
 * redirect. Treating it as the boundary is how back offices get walked into.
 *
 * The `isLoading` branch matters as much as the other two. `/auth/me/` is one
 * round-trip away on every page load, so a component that renders its
 * signed-out state while that request is in flight bounces a legitimate
 * administrator to the login page on every refresh.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShieldAlert, ShieldCheck } from "lucide-react";

import { TwoFactorSection } from "@kuyash/auth/TwoFactorSection";
import { Button } from "@kuyash/ui/Button";
import { getTwoFactorStatus, type TwoFactorStatus } from "@kuyash/api/auth";
import { useAuth } from "@kuyash/auth/AuthContext";
import { SessionNotice } from "@kuyash/auth/SessionNotice";

import { appOrigin, configuredAppUrls } from "@kuyash/auth/destination";

import { STAFF_APP_SCREENS } from "./apps";
import { sectionOf, useBackofficeRouting } from "./routing";

/**
 * Where an old bookmark should have gone (SA-6). The site's `/admin/*` moves
 * to the admin app whatever the account, so a member of staff lands here with
 * a link to the same screen in the staff app (its overview if that app has no
 * such screen), and a driver with a link to today's round. Null when that app
 * is not configured.
 */
function ownAppLink(apps: string[] | undefined): { href: string; label: string } | null {
  const urls = configuredAppUrls();
  const staff = appOrigin(urls.staff);
  if (apps?.includes("staff") && staff) {
    const here = `${window.location.pathname}${window.location.search}`;
    const screen = STAFF_APP_SCREENS.includes(sectionOf(here)) ? here : "/";
    return { href: `${staff}${screen}`, label: "Open the staff back office" };
  }
  const driver = appOrigin(urls.driver);
  if (apps?.includes("driver") && driver) {
    return { href: `${driver}/`, label: "Open today's round" };
  }
  return null;
}

export function AdminGuard({
  children,
  administratorsOnly = false,
}: {
  children: React.ReactNode;
  /** The admin app (spec 23): staff are pointed to the staff app instead. */
  administratorsOnly?: boolean;
}) {
  const { isLoading, isAuthenticated, isBackOffice, user } = useAuth();
  const router = useRouter();
  const routing = useBackofficeRouting();

  useEffect(() => {
    // Signed out entirely: send them to sign in and come back. In an app the
    // sign-in page is on the site's host, which the router cannot reach.
    if (!isLoading && !isAuthenticated) {
      const target = routing.signIn(window.location.href);
      if (target.startsWith("/")) router.replace(target);
      else window.location.assign(target);
    }
  }, [isLoading, isAuthenticated, router, routing]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-canvas">
        <Loader2 aria-hidden className="h-6 w-6 animate-spin text-body" />
        <span className="sr-only">Loading</span>
        <SessionNotice className="mx-4 max-w-md" />
      </div>
    );
  }

  if (!isAuthenticated) {
    // The redirect above is in flight. Rendering nothing beats flashing the
    // admin chrome at somebody who is about to be sent away from it.
    return null;
  }

  if (!isBackOffice) {
    // Signed in, but a customer. Deliberately not a redirect: silently
    // bouncing them looks like a broken link, and they may have followed one
    // from a colleague. Saying so plainly is more useful and reveals nothing
    // — `is_back_office` is already on their own /auth/me/ response.
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <div className="w-full max-w-md rounded-card bg-white p-8 text-center shadow-card">
          <ShieldAlert aria-hidden className="mx-auto mb-4 h-12 w-12 text-body" />
          <h1 className="mb-2 text-h4 font-semibold text-ink">
            This area is for staff
          </h1>
          <p className="mb-6 text-base text-body">
            Your account does not have back-office access. If it should, ask an administrator to
            invite you.
          </p>
          <RefusalActions own={administratorsOnly ? ownAppLink(user?.apps) : null} shop={routing.site("/")} />
        </div>
      </div>
    );
  }

  if (administratorsOnly && !user?.apps?.includes("admin")) {
    // Back-office access, but not an administrator: this is the admin app.
    // Says where to go rather than showing screens the API would refuse.
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <div className="w-full max-w-md rounded-card bg-white p-8 text-center shadow-card">
          <ShieldAlert aria-hidden className="mx-auto mb-4 h-12 w-12 text-body" />
          <h1 className="mb-2 text-h4 font-semibold text-ink">This back office is for administrators</h1>
          <p className="mb-6 text-base text-body">
            Your account uses the staff back office, which has the screens your role can use.
          </p>
          <RefusalActions own={ownAppLink(user?.apps)} shop={routing.site("/")} />
        </div>
      </div>
    );
  }

  return <SecondFactorGate>{children}</SecondFactorGate>;
}

/**
 * Two-factor before the back office (launch checklist C).
 *
 * The API refuses back-office requests from an account without a confirmed
 * second factor, so letting one in would show a back office where every
 * panel failed. It is shown the set-up instead. Once two-factor is on, the
 * new recovery codes are on screen, so the person continues when ready
 * rather than being moved on mid-copy.
 *
 * If the status cannot be read the back office is shown: the API, not this
 * screen, is what enforces the rule.
 */
function SecondFactorGate({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<TwoFactorStatus | null | "unknown">(null);
  const [needed, setNeeded] = useState<boolean | null>(null);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    getTwoFactorStatus().then(
      (current) => {
        setStatus(current);
        setNeeded(current.required && !current.enabled);
      },
      () => setStatus("unknown"),
    );
  }, []);

  if (status === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <Loader2 aria-hidden className="h-6 w-6 animate-spin text-body" />
        <span className="sr-only">Loading</span>
      </div>
    );
  }

  if (status === "unknown" || !needed || cleared) return <>{children}</>;

  const enabled = status.enabled;
  return (
    <div className="min-h-screen bg-canvas px-4 py-16">
      <div className="mx-auto w-full max-w-xl space-y-6">
        <div className="rounded-card bg-white p-8 shadow-card">
          <ShieldCheck aria-hidden className="mb-4 h-10 w-10 text-action" />
          <h1 className="mb-2 text-h4 font-semibold text-ink">
            Turn on two-factor sign-in
          </h1>
          <p className="text-base text-body">
            Back-office accounts can see every customer&apos;s name, address and order, so they
            sign in with a code from an authenticator app as well as a password. Set it up below
            to use the back office.
          </p>
        </div>

        <TwoFactorSection onStatus={setStatus} />

        {enabled && (
          <Button onClick={() => setCleared(true)} className="w-full">
            Continue to the back office
          </Button>
        )}
      </div>
    </div>
  );
}

/** The way on from a refusal: the person's own app first, when there is one. */
function RefusalActions({ own, shop }: { own: { href: string; label: string } | null; shop: string }) {
  if (!own) return <Button href={shop}>Back to the shop</Button>;
  return (
    <div className="flex flex-col items-center gap-3">
      <Button href={own.href}>{own.label}</Button>
      <Button href={shop} variant="quiet">
        Back to the shop
      </Button>
    </div>
  );
}
