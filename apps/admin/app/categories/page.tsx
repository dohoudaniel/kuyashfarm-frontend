/**
 * Shop categories (Phase 6, CMS-2). A Client Component throughout: the staff
 * token lives in `apiClient`'s module scope, which a Server Component would
 * share between visitors.
 */

import type { Metadata } from "next";

import CategoriesClient from "@kuyash/backoffice/categories/CategoriesClient";

export const metadata: Metadata = { title: "Categories" };

export default function AdminCategoriesPage() {
  return <CategoriesClient />;
}
