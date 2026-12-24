"use client";

/**
 * The driver app's root (spec 23, SA-2): sign-in state and a guard around
 * today's round. On the site, /driver mounts DriverClient directly.
 *
 * Signed out: sent to sign in on the site and back, unless today's run is
 * saved on this phone and there is no way to sign in (no signal, or the API
 * does not answer). Then the run opens from the phone and the taps queue
 * there, and the session is tried again when the signal returns (SA-8e).
 * Signed in without an active driver profile: told so, plainly. The API scopes every driver
 * request to the caller's own runs (`delivery.drive`, spec 24); this guard
 * only spares a non-driver a screen of refusals.
 */

import { useEffect, useState } from "react";
import { Loader2, Truck } from "lucide-react";

import { apiReachable } from "@kuyash/api/client";
import { AuthProvider, useAuth } from "@kuyash/auth/AuthContext";
import { Button } from "@kuyash/ui/Button";
import { NotificationToast } from "@kuyash/ui/NotificationToast";

import { BackofficeRoutingProvider, useBackofficeRouting } from "../routing";
import DriverClient from "./DriverClient";
import { farmToday, loadRound } from "./offline";

/** Signed out: "checking" whether to open the saved run, then one of the two. */
type SignedOut = "checking" | "saved" | "sign-in";

function DriverGuard({ children }: { children: React.ReactNode }) {
  const { isLoading: checking, sessionUnconfirmed, isAuthenticated, user, refresh } = useAuth();
  // Out of signal the session cannot be checked, and the saved round must open.
  const isLoading = checking && !sessionUnconfirmed;
  const routing = useBackofficeRouting();
  const [signedOut, setSignedOut] = useState<SignedOut>("checking");
  /** Bumped to look again after the session was retried and is still gone. */
  const [recheck, setRecheck] = useState(0);

  useEffect(() => {
    if (isLoading || isAuthenticated) return;
    const signIn = () => window.location.assign(routing.signIn(window.location.href));
    // Nothing saved for today: nothing to open, so straight to sign in.
    if (!loadRound(null, farmToday())) return signIn();
    let live = true;
    const decide = async () => {
      const reachable = navigator.onLine && (await apiReachable());
      if (!live) return;
      setSignedOut(reachable ? "sign-in" : "saved");
      if (reachable) signIn();
    };
    void decide();
    return () => {
      live = false;
    };
  }, [isLoading, isAuthenticated, routing, recheck]);

  // Back in signal with the saved run open: try the session again. If it is
  // gone for good, the effect above sends them to sign in.
  useEffect(() => {
    if (isAuthenticated || signedOut !== "saved") return;
    const backOnline = () => void refresh().finally(() => setRecheck((count) => count + 1));
    window.addEventListener("online", backOnline);
    return () => window.removeEventListener("online", backOnline);
  }, [isAuthenticated, signedOut, refresh]);

  if (!isLoading && !isAuthenticated && signedOut === "saved") return <>{children}</>;

  if (isLoading || !isAuthenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas">
        <Loader2 aria-hidden className="h-6 w-6 animate-spin text-body" />
        <span className="sr-only">Loading</span>
      </main>
    );
  }

  if (!user?.is_driver) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <div className="w-full max-w-md rounded-card bg-white p-8 text-center shadow-card">
          <Truck aria-hidden className="mx-auto mb-4 h-12 w-12 text-body" />
          <h1 className="mb-2 text-h4 font-semibold text-ink">This app is for drivers</h1>
          <p className="mb-6 text-base text-body">
            Your account has no delivery round. If it should, ask an administrator to link your
            account to a driver.
          </p>
          <Button href={routing.site("/")}>Back to the shop</Button>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}

/**
 * The service worker that lets the app open with no signal (apps/driver/public/sw.js).
 * Production only: in development it would serve yesterday's build.
 */
function useServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Without it the app still works with signal; the run and taps are kept regardless.
    });
  }, []);
}

export function DriverApp({ siteUrl }: { siteUrl: string }) {
  useServiceWorker();
  return (
    <AuthProvider>
      <BackofficeRoutingProvider value={{ base: "", siteUrl, screens: [] }}>
        <DriverGuard>
          <DriverClient />
        </DriverGuard>
      </BackofficeRoutingProvider>
      <NotificationToast />
    </AuthProvider>
  );
}
