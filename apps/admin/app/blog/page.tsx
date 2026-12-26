/**
 * Writing the blog. A Client Component throughout: `apiClient` holds its token
 * in module scope, which is shared across concurrent server requests, so a
 * staff token used from a Server Component would leak between visitors.
 */

import type { Metadata } from "next";

import BlogAdminClient from "@kuyash/backoffice/blog/BlogAdminClient";

export const metadata: Metadata = { title: "Blog" };

export default function AdminBlogPage() {
  return <BlogAdminClient />;
}
