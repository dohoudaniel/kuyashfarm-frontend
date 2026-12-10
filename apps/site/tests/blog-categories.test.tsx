import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * The blog sidebar's categories (Phase 6, CMS-3).
 *
 * The sidebar drew ten hardcoded categories with invented counts ("24",
 * "18", ...), and five of the seven categories posts can actually have never
 * matched any of them, so clicking those links filtered to nothing. It now
 * draws the API's own categories (`GET /blog/categories/`), with the API's
 * labels and live-post counts, and hides the empty ones.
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

const CATEGORIES = [
  { value: "POULTRY", label: "Poultry farming", count: 1 },
  { value: "LIVESTOCK", label: "Livestock", count: 0 },
  { value: "CROPS", label: "Crop production", count: 0 },
  { value: "FISHERIES", label: "Fisheries and aquaculture", count: 1 },
  { value: "SOIL", label: "Soil and plant science", count: 1 },
  { value: "MANAGEMENT", label: "Farm management", count: 0 },
  { value: "AGRIBUSINESS", label: "Agribusiness", count: 0 },
];

function post(slug: string, category: string, label: string, featured = false) {
  return {
    id: slug,
    title: `A post about ${label.toLowerCase()}`,
    slug,
    excerpt: "Something useful happened on the farm this week.",
    body: "",
    category,
    category_label: label,
    cover_image: null,
    author_name: "Farm team",
    author_role: "",
    read_minutes: 4,
    is_featured: featured,
    is_popular: false,
    published_at: "2026-11-01T09:00:00Z",
  };
}

// A featured post in its own category, so the three below all reach the list.
const POSTS = [
  post("featured", "AGRIBUSINESS", "Agribusiness", true),
  post("hens", "POULTRY", "Poultry farming"),
  post("ponds", "FISHERIES", "Fisheries and aquaculture"),
  post("soil", "SOIL", "Soil and plant science"),
];

function sidebar() {
  return within(screen.getByText(/browse categories/i).closest("div")!.parentElement!);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("the blog sidebar's categories", () => {
  it("lists the API's categories with their counts, and only the ones with posts", () => {
    render(<BlogClient posts={POSTS as never} categories={CATEGORIES} live />);

    const side = sidebar();
    expect(side.getByRole("button", { name: /poultry farming\s*1/i })).toBeInTheDocument();
    expect(side.getByRole("button", { name: /fisheries and aquaculture\s*1/i })).toBeInTheDocument();
    expect(side.queryByRole("button", { name: /livestock/i })).not.toBeInTheDocument();
    // None of the hardcoded ones that match nothing.
    expect(side.queryByRole("button", { name: /research & insights/i })).not.toBeInTheDocument();
  });

  it.each([
    ["Poultry farming", "A post about poultry farming"],
    ["Fisheries and aquaculture", "A post about fisheries and aquaculture"],
    ["Soil and plant science", "A post about soil and plant science"],
  ])("filters to the posts in %s", async (label, title) => {
    render(<BlogClient posts={POSTS as never} categories={CATEGORIES} live />);

    await userEvent.click(sidebar().getByRole("button", { name: new RegExp(label, "i") }));

    const others = POSTS.map((p) => p.title).filter((t) => t !== title && !t.includes("agribusiness"));
    expect(screen.getAllByText(title).length).toBeGreaterThan(0);
    for (const other of others) expect(screen.queryByText(other)).not.toBeInTheDocument();
  });

  it("falls back to the categories of the posts shown when the API list is missing", () => {
    render(<BlogClient posts={POSTS as never} live={false} />);

    const side = sidebar();
    expect(side.getByRole("button", { name: /soil and plant science\s*1/i })).toBeInTheDocument();
    expect(side.queryByRole("button", { name: /research & insights/i })).not.toBeInTheDocument();
  });
});
