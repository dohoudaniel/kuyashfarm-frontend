import type { Metadata } from "next";

import { DashboardClient } from "./DashboardClient";

export const metadata: Metadata = {
  title: "Your academy dashboard",
  description: "Your Kuyash Academy classes, registrations and payments.",
  // Personal, and behind authentication. Nothing here should be indexed.
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  return <DashboardClient />;
}
