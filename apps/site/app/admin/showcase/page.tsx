/**
 * Service and project pages (Phase 6, CMS-7). A Client Component throughout:
 * the staff token lives in `apiClient`'s module scope, which a Server
 * Component would share between visitors.
 */

import ShowcaseClient from "@kuyash/backoffice/showcase/ShowcaseClient";

export default function AdminShowcasePage() {
  return <ShowcaseClient />;
}
