import type { Metadata } from "next";

import AcademyClient from "@kuyash/backoffice/academy/AcademyClient";

export const metadata: Metadata = { title: "Academy" };

export default function AdminAcademyPage() {
  return <AcademyClient />;
}
