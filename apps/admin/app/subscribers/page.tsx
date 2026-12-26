import type { Metadata } from "next";

import SubscribersClient from "@kuyash/backoffice/subscribers/SubscribersClient";

export const metadata: Metadata = { title: "Newsletter" };

export default function AdminSubscribersPage() {
  return <SubscribersClient />;
}
