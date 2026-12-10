"use client";

/**
 * The client side of a back-office app's root layout (spec 23, SA-2):
 * sign-in state, where links go, the guard and the shell.
 *
 * The admin app is for administrators; the staff app for anyone with
 * back-office access (an administrator who opens it sees the staff screens).
 * Neither is the security boundary: the API decides (spec 24).
 */

import { MotionConfig } from "framer-motion";

import { AuthProvider } from "@kuyash/auth/AuthContext";
import { NotificationToast } from "@kuyash/ui/NotificationToast";

import { AdminGuard } from "./AdminGuard";
import { AdminShell } from "./AdminShell";
import { screensFor, type BackofficeAppName } from "./apps";
import { BackofficeRoutingProvider } from "./routing";

export function BackofficeApp({
  app,
  siteUrl,
  children,
}: {
  app: BackofficeAppName;
  /** The public site's origin, for sign-in and public pages. */
  siteUrl: string;
  children: React.ReactNode;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BackofficeRoutingProvider value={{ base: "", siteUrl, screens: screensFor(app) }}>
          <AdminGuard administratorsOnly={app === "admin"}>
            <AdminShell>{children}</AdminShell>
          </AdminGuard>
        </BackofficeRoutingProvider>
        <NotificationToast />
      </AuthProvider>
    </MotionConfig>
  );
}
