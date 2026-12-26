import type { Metadata } from "next";

import ApplicationsClient from "@kuyash/backoffice/applications/ApplicationsClient";

export const metadata: Metadata = { title: "Applications" };

export default function AdminApplicationsPage() {
  return <ApplicationsClient />;
}
