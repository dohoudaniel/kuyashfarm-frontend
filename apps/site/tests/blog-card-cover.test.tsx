import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/**
 * P8-A-5: a post with no cover photograph reached `<Image src="">`, and the
 * browser drew its broken-image icon on the featured card, the latest
 * article's card and the popular list. Such a post shows the "No photograph
 * yet" placeholder other screens use instead.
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

function post(slug: string, cover: string | null, { featured = false, popular = false } = {}) {
  return {
    id: slug,
    title: `Post ${slug}`,
    slug,
    excerpt: "Something useful happened on the farm this week.",
    body: "",
    category: "POULTRY",
    category_label: "Poultry farming",
    cover_image: cover,
    author_name: "Dr. Chukwuemeka Obi",
    author_role: "",
    read_minutes: 1,
    is_featured: featured,
    is_popular: popular,
    published_at: "2026-12-09T12:09:14+01:00",
  };
}

describe("a blog post without a cover", () => {
  it("renders no image with an empty source on any card", () => {
    const posts = [
      post("lead", null, { featured: true }),
      post("bare", "", { popular: true }),
      post("pictured", "https://media.example.test/cover.jpg"),
    ];
    const { container } = render(<BlogClient posts={posts as never} categories={[]} live />);
    const empty = [...container.querySelectorAll("img")].filter((img) => !img.getAttribute("src"));
    expect(empty).toHaveLength(0);
    // The featured card, the bare post's card and its popular-list thumbnail.
    expect(screen.getAllByRole("img", { name: /no photo of post (lead|bare)/i })).toHaveLength(3);
  });

  it("still shows the photograph a post has", () => {
    render(<BlogClient posts={[post("pictured", "https://media.example.test/cover.jpg", { featured: true })] as never} categories={[]} live />);
    expect(screen.getByRole("img", { name: "Post pictured" })).toBeInTheDocument();
  });
});
