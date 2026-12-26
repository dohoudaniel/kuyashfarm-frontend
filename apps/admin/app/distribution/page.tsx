/**
 * Distributor tiers and states (Phase 6, CMS-5). Administrators only; a
 * Client Component because the staff token lives in `apiClient`'s module scope.
 */

import type { Metadata } from "next";

import DistributionClient from "@kuyash/backoffice/distribution/DistributionClient";

export const metadata: Metadata = { title: "Tiers and states" };

export default function AdminDistributionPage() {
  return <DistributionClient />;
}
