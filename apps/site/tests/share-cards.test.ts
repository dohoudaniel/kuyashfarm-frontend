/**
 * A4 FSEC-10: what a link to each page looks like when it is shared.
 *
 * WhatsApp shows the page's own name and a picture, or nothing worth tapping.
 * The legal pages, the wholesale page and others said "Kuyash Integrated Farm"
 * and gave the home page's address; the blog and some services had no picture.
 *
 * Next fills in a page's card from its title and description, unless the site's
 * own defaults already name one: that was the mistake. And a page that sets a
 * card of its own loses the site's picture, so it must bring one.
 */
import { join } from "node:path";

import type { Metadata } from "next";
import { beforeEach, expect, it, vi } from "vitest";

import { BUILT_IN_SERVICES } from "@kuyash/site-kit/lib/showcase";

const fetchCategoryPublic = vi.fn();
const fetchProductPublic = vi.fn();
const fetchClassPublic = vi.fn();
const fetchPost = vi.fn();

vi.mock("next/font/google", () => ({
  Inter: () => ({ variable: "" }),
  Playfair_Display: () => ({ variable: "" }),
}));
vi.mock("@kuyash/api/catalogue", async (original) => ({
  ...(await original<typeof import("@kuyash/api/catalogue")>()),
  fetchCategoryPublic: () => fetchCategoryPublic(),
  fetchProductPublic: () => fetchProductPublic(),
}));
vi.mock("@kuyash/api/academy", async (original) => ({
  ...(await original<typeof import("@kuyash/api/academy")>()),
  fetchClassPublicOrNull: () => fetchClassPublic(),
  fetchProgramsPublic: async () => [],
}));
vi.mock("@/lib/api/blog", async (original) => ({
  ...(await original<typeof import("@/lib/api/blog")>()),
  fetchPost: () => fetchPost(),
}));
vi.stubEnv("SITE_PHOTOS_SOURCE", "builtin");

type Module = { metadata?: Metadata; generateMetadata?: (props: unknown) => Promise<Metadata> };

async function own(file: string, params: Record<string, string> = {}): Promise<Metadata> {
  const mod = (await import(join(__dirname, "..", "app", file))) as Module;
  return mod.metadata ?? (await mod.generateMetadata?.({ params: Promise.resolve(params) })) ?? {};
}

const pictures = (metadata: Metadata) => JSON.stringify(metadata.openGraph?.images ?? null);

beforeEach(() => vi.clearAllMocks());

it("the site's defaults give every page a picture and leave its name to the page", async () => {
  const site = await own("layout.tsx");

  expect(pictures(site)).toContain("/images/");
  expect(site.openGraph).not.toHaveProperty("title");
  expect(site.openGraph).not.toHaveProperty("description");
  expect(site.openGraph).not.toHaveProperty("url");
  expect(site.twitter).toEqual({ card: "summary_large_image" });
});

it.each(["page.tsx", "shop/page.tsx", "blog/page.tsx", "about/layout.tsx", "contact/layout.tsx"])(
  "%s sets its own card, so it brings a picture",
  async (file) => expect(pictures(await own(file))).toContain("/images/"),
);

it.each(["become-wholesaler", "become-distributor", "projects", "privacy", "terms", "cookies"])(
  "/%s has a name for its card, and leaves the rest to the site",
  async (route) => {
    const metadata = await own(`${route}/page.tsx`);

    expect(metadata.title).toBeTruthy();
    expect(metadata.description).toBeTruthy();
    expect(metadata.openGraph).toBeUndefined();
    expect(metadata.twitter).toBeUndefined();
  },
);

it.each(BUILT_IN_SERVICES.map((service) => service.href.split("/").pop()!))(
  "/services/%s has a picture",
  async (slug) => expect(pictures(await own("services/[slug]/page.tsx", { slug }))).toContain("/images/"),
);

it("a product, a category, a class and an article without a picture use the farm's", async () => {
  fetchCategoryPublic.mockResolvedValue({ slug: "fruits", name: "Fruits", description: "", image: null });
  fetchProductPublic.mockResolvedValue({
    slug: "bananas", name: "Bananas", category_slug: "fruits", description: "Sweet.", long_description: "", primary_image: null,
  });
  fetchClassPublic.mockResolvedValue({ slug: "poultry", title: "Poultry basics", description: "Birds.", image: null });
  fetchPost.mockResolvedValue({
    post: { slug: "a", title: "Raising broilers", excerpt: "", published_at: "2026-08-18", author_name: "", cover_image: null },
    live: true,
  });

  for (const [file, params] of [
    ["shop/[category]/page.tsx", { category: "fruits" }],
    ["shop/[category]/[product]/page.tsx", { category: "fruits", product: "bananas" }],
    ["academy/classes/[slug]/page.tsx", { slug: "poultry" }],
    ["blog/[slug]/page.tsx", { slug: "a" }],
  ] as const) {
    expect(pictures(await own(file, params)), file).toContain("/images/");
  }
});
