import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

/**
 * The blog's empty state and demo posts (owner decision "Empty state + demo
 * env", 17 December 2026).
 *
 * With nothing published, `/blog` keeps DESIGN's layout (hero, main column,
 * sidebar) and says so honestly: a heading, one sentence, the newsletter and
 * a link to the market. No invented articles, no guide cards promising
 * guides that do not exist.
 *
 * On local and staging the API may serve demo posts (`is_demo`, backend
 * `BLOG_DEMO_POSTS`). Each is labelled "Demo post" on its card and its page,
 * the page is noindex, and the sitemap leaves it out.
 */

const fetchPosts = vi.fn();
const fetchBlogCategories = vi.fn();
const fetchPost = vi.fn();
vi.mock("@/lib/api/blog", () => ({
  fetchPosts: () => fetchPosts(),
  fetchBlogCategories: () => fetchBlogCategories(),
  fetchPost: (slug: string) => fetchPost(slug),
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
const { ArticleClient } = await import("@/app/blog/[slug]/ArticleClient");
const { generateMetadata } = await import("@/app/blog/[slug]/page");

function post(slug: string, overrides: Record<string, unknown> = {}) {
  return {
    id: slug,
    title: `Demo: Post ${slug}`,
    slug,
    excerpt: "Shade, airflow and clean water do most of the work.",
    body: "This is a demo post.",
    content: { version: 1 as const, blocks: [{ type: "paragraph" as const, text: [{ text: "This is a demo post." }] }] },
    category: "POULTRY",
    category_label: "Poultry farming",
    cover_image: null,
    author_name: "Kuyash Farm",
    author_role: "Demo content",
    read_minutes: 1,
    is_featured: false,
    is_popular: false,
    published_at: "2026-12-10T09:00:00Z",
    is_demo: true,
    ...overrides,
  };
}

const demos = [
  post("lead", { is_featured: true }),
  post("soil", { is_popular: true, category: "SOIL", category_label: "Soil and plant science" }),
  post("pond", { is_popular: true, category: "FISHERIES", category_label: "Fisheries and aquaculture" }),
];

beforeEach(() => {
  vi.clearAllMocks();
  fetchBlogCategories.mockResolvedValue([]);
});

describe("/blog with nothing published", () => {
  beforeEach(() => fetchPosts.mockResolvedValue({ posts: [], live: true }));

  it("keeps DESIGN's layout: the main column and the sidebar with the newsletter", async () => {
    render(await BlogPage());

    const sidebar = screen.getByRole("complementary");
    expect(within(sidebar).getByRole("button", { name: /^subscribe$/i })).toBeInTheDocument();
    expect(screen.getByText("No articles yet")).toBeInTheDocument();
    expect(sidebar).not.toContainElement(screen.getByText("No articles yet"));
  });

  it("says what to do next: the newsletter, or the market", async () => {
    render(await BlogPage());

    expect(screen.getByText(/newsletter/i, { selector: "p" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /browse the market/i })).toHaveAttribute("href", "/market");
  });

  it("asks the newsletter box for its empty-blog wording", async () => {
    render(await BlogPage());

    expect(screen.getByText(/first article/i, { selector: "aside p" })).toBeInTheDocument();
    expect(screen.queryByText(/get the latest agricultural insights/i)).not.toBeInTheDocument();
  });

  it("promises nothing that is not there: no guide cards, no popular list, no categories", async () => {
    render(await BlogPage());

    expect(screen.queryByText(/explore guides/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/popular articles/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/browse categories/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/demo post/i)).not.toBeInTheDocument();
  });
});

describe("/blog with demo posts", () => {
  beforeEach(() => fetchPosts.mockResolvedValue({ posts: demos, live: true }));

  it("labels every demo post, wherever it appears", async () => {
    render(await BlogPage());

    // Featured, two cards, and two in Popular articles.
    expect(screen.getAllByText("Demo post")).toHaveLength(5);
  });

  it("says in the hero that these are demo posts", async () => {
    render(await BlogPage());

    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;
    expect(within(hero).getByRole("status")).toHaveTextContent(/demo posts/i);
  });

  it("shows no label and no note for real posts", async () => {
    fetchPosts.mockResolvedValue({ posts: demos.map((p) => ({ ...p, is_demo: false })), live: true });
    render(await BlogPage());

    expect(screen.queryByText("Demo post")).not.toBeInTheDocument();
    expect(screen.queryByText(/demo posts/i)).not.toBeInTheDocument();
  });
});

describe("/blog/[slug] for a demo post", () => {
  it("shows the label in the header", () => {
    render(<ArticleClient post={demos[0]!} live />);

    const header = screen.getByRole("heading", { level: 1 }).closest("header")!;
    expect(within(header).getByText("Demo post")).toBeInTheDocument();
  });

  it("shows no label on a real post", () => {
    render(<ArticleClient post={{ ...demos[0]!, is_demo: false }} live />);

    expect(screen.queryByText("Demo post")).not.toBeInTheDocument();
  });

  it("is noindex", async () => {
    fetchPost.mockResolvedValue({ post: demos[0], live: true });
    const metadata = await generateMetadata({ params: Promise.resolve({ slug: "lead" }) });

    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("a real post is not", async () => {
    fetchPost.mockResolvedValue({ post: { ...demos[0], is_demo: false }, live: true });
    const metadata = await generateMetadata({ params: Promise.resolve({ slug: "lead" }) });

    expect(metadata.robots).toBeUndefined();
  });
});
