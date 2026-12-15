import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/**
 * P8-A-4: the blog's cards printed the API's `published_at` as it came,
 * "2026-12-09T12:09:14.090485+01:00". They show the date the article page
 * shows, in Lagos time, whatever zone the server or reader is in.
 */

vi.mock("@kuyash/api/newsletter", () => ({ subscribe: vi.fn() }));

const motionTags = new Map<string, (props: Record<string, unknown>) => unknown>();
vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: unknown }) => children,
  motion: new Proxy(
    {},
    {
      get: (_target, tag: string) => {
        if (!motionTags.has(tag)) {
          motionTags.set(tag, (props: Record<string, unknown>) => props.children);
        }
        return motionTags.get(tag);
      },
    },
  ),
}));

const { BlogClient } = await import("@/app/blog/BlogClient");

function post(slug: string, published_at: string, { featured = false, popular = false } = {}) {
  return {
    id: slug,
    title: `Post ${slug}`,
    slug,
    excerpt: "Something useful happened on the farm this week.",
    body: "",
    category: "POULTRY",
    category_label: "Poultry farming",
    cover_image: "https://media.example.test/cover.jpg",
    author_name: "Dr. Chukwuemeka Obi",
    author_role: "",
    read_minutes: 1,
    is_featured: featured,
    is_popular: popular,
    published_at,
  };
}

describe("the blog's cards", () => {
  it("show the publication date, not the raw timestamp", () => {
    const posts = [
      post("lead", "2026-12-09T12:09:14.090485+01:00", { featured: true }),
      post("latest", "2026-12-08T09:00:00Z", { popular: true }),
    ];
    const { container } = render(<BlogClient posts={posts as never} categories={[]} live />);
    expect(container.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
    expect(screen.getAllByText(/^9 December 2026/).length).toBeGreaterThan(0);
    // The latest list and the popular list both carry the second post.
    expect(screen.getAllByText(/^8 December 2026/).length).toBeGreaterThan(1);
  });

  it("date a post by Lagos time, not UTC", () => {
    // 23:30 UTC on 9 December is 00:30 on 10 December in Lagos.
    render(<BlogClient posts={[post("late", "2026-12-09T23:30:00Z", { featured: true })] as never} categories={[]} live />);
    expect(screen.getAllByText(/^10 December 2026/).length).toBeGreaterThan(0);
  });
});
