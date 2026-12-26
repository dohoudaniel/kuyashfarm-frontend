import type { Metadata } from "next";

import AdminOverviewClient from "@kuyash/backoffice/AdminOverviewClient";

// In full: the layout's "%s | Kuyash back office" does not reach its own page.
export const metadata: Metadata = { title: { absolute: "Overview | Kuyash back office" } };

export default function AdminOverviewPage() {
  return <AdminOverviewClient />;
}
