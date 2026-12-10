import type { Metadata } from "next";

import AnalyticsClient from "@kuyash/backoffice/analytics/AnalyticsClient";

export const metadata: Metadata = {
  title: "Analytics",
  robots: { index: false, follow: false },
};

export default function AdminAnalyticsPage() {
  return <AnalyticsClient />;
}
