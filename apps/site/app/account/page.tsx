/**
 * Home in the signed-in customer area (owner, 16 December 2026). Signing in
 * lands here; `SiteChrome` wraps it in the account shell.
 */

import type { Metadata } from "next";

import { AccountHome } from "./AccountHome";

export const metadata: Metadata = {
  title: "Your account",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return <AccountHome />;
}
