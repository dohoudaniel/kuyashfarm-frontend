/**
 * The driver's round.
 *
 * Outside `/admin` on purpose: a driver is not staff, and the back-office
 * guard would turn them away. `noindex` for the same reason as the back
 * office — it is behind a permission check, but an indexed URL advertises it.
 */

import type { Metadata, Viewport } from "next";

import DriverClient from "@kuyash/backoffice/driver/DriverClient";

export const metadata: Metadata = {
  title: "My round",
  robots: { index: false, follow: false },
};

/** The keyboard shrinks the page instead of covering the sheet's button (see apps/driver). */
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export default function DriverPage() {
  return <DriverClient />;
}
