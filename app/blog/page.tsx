import type { Metadata } from "next";

import { fetchBlogCategories, fetchPosts } from "@/lib/api/blog";
import { BlogClient } from "./BlogClient";
import { canonical } from "@/lib/canonical";

export const metadata: Metadata = {
  alternates: canonical("/blog"),
  title: "Blog",
  description:
    "Research, practical guides and field-tested insights to help you farm better, smarter and sustainably.",
  openGraph: {
    title: "Kuyash Integrated Farm Journal",
    description: "Practical knowledge for modern Nigerian agriculture.",
    type: "website",
  },
};

/**
 * The blog.
 *
 * A Server Component so posts are fetched before the page paints — a blog that
 * arrives empty and fills in a moment later is a blog that looks broken on a
 * slow connection.
 *
 * `Navbar` and `Footer` are deliberately absent: they are mounted once in the
 * root layout by `SiteChrome`. The ported version rendered them here, which is
 * what made the header remount on every navigation.
 *
 * Posts come from the database. `fetchPosts` falls back to the articles in
 * `lib/data/blog.ts` when the API is unreachable, and reports which it used —
 * so an outage degrades the page to stale-but-present rather than blank, and
 * the page can be honest about it rather than passing old content off as new.
 */
export default async function BlogPage() {
  const [{ posts, live }, categories] = await Promise.all([fetchPosts(), fetchBlogCategories()]);

  // The API's counts describe the API's posts; with the fallback articles on
  // screen they would count posts nobody can see, so the page derives its own.
  return <BlogClient posts={posts} categories={live ? categories : undefined} live={live} />;
}
