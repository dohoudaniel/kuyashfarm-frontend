import type { Metadata } from "next";

import StaffClient from "@kuyash/backoffice/staff/StaffClient";

export const metadata: Metadata = { title: "Staff" };

export default function AdminStaffPage() {
  return <StaffClient />;
}
