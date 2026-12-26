import type { ReactElement } from "react";
import { expect, it, vi } from "vitest";

import type { BlogPost } from "@/lib/api/blog";

/**
 * The list does not carry the articles (A4 FSEC-9). `/blog` handed every
 * post's whole text, twice over, to a page that shows a title and a summary:
 * a hundred articles were a hundred articles' download on a phone.
 */
const post: BlogPost = {
  id: "1",
  title: "Raising broilers",
  slug: "raising-broilers",
  excerpt: "From day-old chicks to market weight.",
  body: "THE WHOLE ARTICLE",
  content: { version: 1, blocks: [{ type: "paragraph", spans: [{ text: "THE WHOLE ARTICLE" }] }] } as never,
  category: "POULTRY",
  category_label: "Poultry farming",
  cover_image: null,
  author_name: "Ada",
  author_role: "",
  read_minutes: 4,
  is_featured: false,
  is_popular: false,
  published_at: "2026-08-18",
  is_demo: false,
};
vi.mock("@/lib/api/blog", async (original) => ({
  ...(await original<typeof import("@/lib/api/blog")>()),
  fetchPosts: async () => ({ posts: [post], live: true }),
  fetchBlogCategories: async () => [],
}));

it("sends the browser what the cards show, and not the article", async () => {
  const { default: BlogPage } = await import("@/app/blog/page");
  const sent = JSON.stringify(((await BlogPage()) as ReactElement).props);

  expect(sent).toContain("From day-old chicks to market weight.");
  expect(sent).not.toContain("THE WHOLE ARTICLE");
});
