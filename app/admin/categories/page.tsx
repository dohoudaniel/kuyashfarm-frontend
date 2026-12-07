/**
 * Shop categories (Phase 6, CMS-2). A Client Component throughout: the staff
 * token lives in `apiClient`'s module scope, which a Server Component would
 * share between visitors.
 */

import CategoriesClient from "./CategoriesClient";

export default function AdminCategoriesPage() {
  return <CategoriesClient />;
}
