/**
 * Distributor tiers and states (Phase 6, CMS-5). Administrators only; a
 * Client Component because the staff token lives in `apiClient`'s module scope.
 */

import DistributionClient from "@kuyash/backoffice/distribution/DistributionClient";

export default function AdminDistributionPage() {
  return <DistributionClient />;
}
