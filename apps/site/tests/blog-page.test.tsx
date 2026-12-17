import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/**
 * `/blog` (HN-8, owner decision 8 December 2026).
 *
 * Posts come only from the API. With none, the page says "No articles yet"
 * and offers the newsletter; the sample articles and their banner show only
 * when the API request fails, and the banner sits below the fixed header.
 * One `main`, one `h1` (D-20).
 */

const fetchPosts = vi.fn();
const fetchBlogCategories = vi.fn();
vi.mock("@/lib/api/blog", () => ({
  fetchPosts: () => fetchPosts(),
  fetchBlogCategories: () => fetchBlogCategories(),
}));
vi.mock("@kuyash/api/newsletter", () => ({ subscribe: vi.fn() }));

const motionTags = new Map<string, unknown>();
vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  motion: new Proxy(
    {},
    {
      get: (_target, tag: string) => {
        if (!motionTags.has(tag)) {
          const Tag = tag as "div";
          const Component = (props: Record<string, unknown>) => {
            const rest = { ...props };
            for (const key of ["initial", "animate", "exit", "transition"]) delete rest[key];
            return <Tag {...(rest as object)} />;
          };
          motionTags.set(tag, Component);
        }
        return motionTags.get(tag);
      },
    },
  ),
}));

const { default: BlogPage } = await import("@/app/blog/page");
const { BLOG_POSTS } = await import("@/lib/data/blog");

const post = {
  id: "1",
  title: "Raising broilers through the harmattan",
  slug: "raising-broilers",
  excerpt: "Cold, dry nights change everything about brooding.",
  body: "First paragraph.",
  content: { version: 1 as const, blocks: [{ type: "paragraph" as const, text: [{ text: "First paragraph." }] }] },
  category: "POULTRY",
  category_label: "Poultry farming",
  cover_image: "/images/stock/placeholder.webp",
  author_name: "Ejiro",
  author_role: "Head of Poultry",
  read_minutes: 6,
  is_featured: true,
  is_popular: false,
  published_at: "2026-08-18T09:00:00Z",
  is_demo: false,
};

/** The fallback articles as `fetchPosts` hands them over on failure. */
const samples = BLOG_POSTS.map((p) => ({
  ...post,
  id: p.id,
  slug: p.slug,
  title: p.title,
  excerpt: p.excerpt,
  cover_image: p.image,
  is_featured: Boolean(p.featured),
}));

async function renderPage() {
  render(await BlogPage());
}

const BANNER = /live updates are briefly unavailable/i;

beforeEach(() => {
  vi.clearAllMocks();
  fetchBlogCategories.mockResolvedValue([]);
});

describe("/blog", () => {
  it("with nothing published: says so, offers the newsletter, no samples, no banner", async () => {
    fetchPosts.mockResolvedValue({ posts: [], live: true });
    await renderPage();

    expect(screen.getByText("No articles yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^subscribe$/i })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /email address/i })).toBeInTheDocument();
    expect(screen.queryByText(BLOG_POSTS[0]!.title)).not.toBeInTheDocument();
    expect(screen.queryByText(BANNER)).not.toBeInTheDocument();
    expect(screen.queryByText(/featured article/i)).not.toBeInTheDocument();
  });

  it("when the API fails: the sample articles and the banner", async () => {
    fetchPosts.mockResolvedValue({ posts: samples, live: false });
    await renderPage();

    expect(screen.getAllByText(BLOG_POSTS[0]!.title).length).toBeGreaterThan(0);
    expect(screen.getByText(BANNER)).toBeInTheDocument();
    expect(screen.queryByText("No articles yet")).not.toBeInTheDocument();
  });

  it("with posts: the posts and no banner", async () => {
    fetchPosts.mockResolvedValue({ posts: [post], live: true });
    await renderPage();

    expect(screen.getAllByText("Raising broilers through the harmattan").length).toBeGreaterThan(0);
    expect(screen.queryByText(BANNER)).not.toBeInTheDocument();
    expect(screen.queryByText("No articles yet")).not.toBeInTheDocument();
  });

  it.each([
    ["empty", { posts: [], live: true }],
    ["failing", { posts: samples, live: false }],
    ["with posts", { posts: [post], live: true }],
  ])("has one main and one h1 (%s)", async (_name, result) => {
    fetchPosts.mockResolvedValue(result);
    await renderPage();

    expect(document.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("puts the banner in the hero, below the fixed header, not at the page's top edge", async () => {
    fetchPosts.mockResolvedValue({ posts: samples, live: false });
    await renderPage();

    // The header is fixed over the top 4rem of the page. The banner used to be
    // the page's first element, under the header; it now sits in the hero,
    // past the hero's top padding, beside the h1.
    const banner = screen.getByText(BANNER);
    const hero = screen.getByRole("heading", { level: 1 }).closest("section");
    expect(hero).not.toBeNull();
    expect(hero).toContainElement(banner);
    expect(document.querySelector("main")!.firstElementChild).toBe(hero);
  });
});

describe("/blog/[slug]", () => {
  it("has one main and one h1, and its outage banner sits below the fixed header", async () => {
    const { ArticleClient } = await import("@/app/blog/[slug]/ArticleClient");
    render(<ArticleClient post={post} live={false} />);

    expect(document.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const banner = screen.getByText(/live updates are briefly unavailable/i);
    expect(screen.getByRole("heading", { level: 1 }).closest("header")).toContainElement(banner);
  });
});
