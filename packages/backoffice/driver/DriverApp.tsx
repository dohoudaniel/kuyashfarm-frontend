"use client";

/**
 * The driver app's root (spec 23, SA-2): sign-in state and a guard around
 * today's round. On the site, /driver mounts DriverClient directly.
 *
 * Signed out: sent to sign in on the site and back. Signed in without an
 * active driver profile: told so, plainly. The API scopes every driver
 * request to the caller's own runs (`delivery.drive`, spec 24); this guard
 * only spares a non-driver a screen of refusals.
 */

import { useEffect } from "react";
import { Loader2, Truck } from "lucide-react";

import { AuthProvider, useAuth } from "@kuyash/auth/AuthContext";
import { Button } from "@kuyash/ui/Button";
import { NotificationToast } from "@kuyash/ui/NotificationToast";

import { BackofficeRoutingProvider, useBackofficeRouting } from "../routing";
import DriverClient from "./DriverClient";

function DriverGuard({ children }: { children: React.ReactNode }) {
  const { isLoading, isAuthenticated, user } = useAuth();
  const routing = useBackofficeRouting();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) window.location.assign(routing.signIn(window.location.href));
  }, [isLoading, isAuthenticated, routing]);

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

export function DriverApp({ siteUrl }: { siteUrl: string }) {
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
