import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * The blog sidebar's Popular Articles (route comparison, 8 December, item 1).
 *
 * The box was fed from `is_featured` and then filtered featured posts out, so
 * it was always empty. Nothing counts reads, so staff pick: `is_popular`.
 * Up to five, never the featured post (DESIGN's rule).
 */

vi.mock("@/lib/api/newsletter", () => ({ subscribe: vi.fn() }));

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


function post(slug: string, { featured = false, popular = false } = {}) {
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
    read_minutes: 4,
    is_featured: featured,
    is_popular: popular,
    published_at: "2026-11-01T09:00:00Z",
  };
}

function popularBox() {
  return within(screen.getByText(/popular articles/i).closest("div")!.parentElement!);
}

describe("the blog sidebar's Popular Articles", () => {
  it("lists the posts staff marked popular", () => {
    const posts = [post("lead", { featured: true }), post("a", { popular: true }), post("b"), post("c", { popular: true })];
    render(<BlogClient posts={posts as never} categories={[]} live />);
    const titles = popularBox().getAllByRole("link").map((link) => link.textContent);
    expect(titles.some((t) => t?.includes("Post a"))).toBe(true);
    expect(titles.some((t) => t?.includes("Post c"))).toBe(true);
    expect(titles.some((t) => t?.includes("Post b"))).toBe(false);
  });

  it("leaves out the featured post and stops at five", () => {
    const posts = [
      post("lead", { featured: true, popular: true }),
      ...["1", "2", "3", "4", "5", "6"].map((n) => post(n, { popular: true })),
    ];
    render(<BlogClient posts={posts as never} categories={[]} live />);
    const links = popularBox().getAllByRole("link");
    expect(links).toHaveLength(5);
    expect(links.some((link) => link.textContent?.includes("Post lead"))).toBe(false);
  });

  it("takes avatar initials from the name, not the title", () => {
    render(<BlogClient posts={[post("lead", { featured: true })] as never} categories={[]} live />);
    expect(screen.getAllByText("CO").length).toBeGreaterThan(0);
    expect(screen.queryByText("DC")).toBeNull();
  });
});

describe("the post form's Popular checkbox", () => {
  it("sends is_popular with the save", async () => {
    const { PostForm } = await import("@/app/admin/blog/PostForm");
    const admin = await import("@/lib/api/admin");
    const update = vi.spyOn(admin, "updatePost").mockResolvedValue({} as never);
    const existing = { ...post("harvest-notes"), cover_image: "", cover_photo: null, cover_url: null, published_at: null };

    render(<PostForm post={existing as never} onSaved={vi.fn()} onCancel={vi.fn()} />);
    const box = screen.getByLabelText(/popular articles/i);
    expect(box).not.toBeChecked();
    await userEvent.click(box);
    await userEvent.click(screen.getByRole("button", { name: /^save( changes)?$/i }));

    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(update.mock.calls[0]![1]).toMatchObject({ is_popular: true });
  });
});

