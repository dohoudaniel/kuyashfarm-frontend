import { existsSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

import type { Metadata } from "next";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { canonical } from "@/lib/canonical";

/**
 * Every indexable page names its canonical URL (audit F5).
 *
 * None did. Filters, sort and paging in the query string, `www.` and the bare
 * domain, and (until F5's redirect) any category in a product's path all made
 * copies of one page, and without a canonical a search engine picks which
 * copy ranks. Each page declares its own address on `SITE_URL`, path only.
 *
 * Static pages are found by walking `app/`, so a page added later without a
 * canonical fails here. Pages that are `noindex` (their own metadata or a
 * parent layout's) are skipped: they ask not to be listed at all.
 */

const SITE = "https://kuyashfarm.com";
const APP = join(__dirname, "..", "app");

const fetchCategoryPublic = vi.fn();
const fetchProductPublic = vi.fn();
const fetchClassPublic = vi.fn();
const fetchPost = vi.fn();

vi.mock("@kuyash/api/catalogue", async (original) => ({
  ...(await original<typeof import("@kuyash/api/catalogue")>()),
  fetchCategoryPublic: (...a: unknown[]) => fetchCategoryPublic(...a),
  fetchProductPublic: (...a: unknown[]) => fetchProductPublic(...a),
}));
vi.mock("@kuyash/api/academy", async (original) => ({
  ...(await original<typeof import("@kuyash/api/academy")>()),
  fetchClassPublic: (...a: unknown[]) => fetchClassPublic(...a),
  // The class page reads through this since P8-A-1.
  fetchClassPublicOrNull: (...a: unknown[]) => fetchClassPublic(...a),
}));
vi.mock("@/lib/api/blog", async (original) => ({
  ...(await original<typeof import("@/lib/api/blog")>()),
  fetchPost: (...a: unknown[]) => fetchPost(...a),
}));

/** Every static route with a page, as `/about`, `/services/poultry`, `/`. */
function staticRoutes(dir = APP): string[] {
  const routes: string[] = [];
  if (existsSync(join(dir, "page.tsx"))) {
    const path = relative(APP, dir).split(sep).join("/");
    routes.push(`/${path}`);
  }
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith("[") || entry.name.startsWith("_")) continue;
    routes.push(...staticRoutes(join(dir, entry.name)));
  }
  return routes;
}

// Share cards read their site photograph (CMS-8): the built-in file, no API.
vi.stubEnv("SITE_PHOTOS_SOURCE", "builtin");

/** A file's static `metadata`, or what its `generateMetadata()` returns. */
async function metadataIn(file: string): Promise<Metadata | undefined> {
  if (!existsSync(file)) return undefined;
  const mod = (await import(file)) as { metadata?: Metadata; generateMetadata?: () => Promise<Metadata> };
  return mod.metadata ?? (await mod.generateMetadata?.());
}

function noindex(metadata: Metadata | undefined): boolean {
  const robots = metadata?.robots;
  return typeof robots === "object" && robots !== null && robots.index === false;
}

/** The page's metadata (its own over its layout's), and whether it is noindex. */
async function resolve(route: string) {
  const segments = route.split("/").filter(Boolean);
  let hidden = false;
  // Parent layouts, not the root: its robots depend on the build's site URL.
  for (let i = 1; i < segments.length; i++) {
    hidden ||= noindex(await metadataIn(join(APP, ...segments.slice(0, i), "layout.tsx")));
  }
  const dir = join(APP, ...segments);
  const layout = segments.length ? await metadataIn(join(dir, "layout.tsx")) : undefined;
  const page = await metadataIn(join(dir, "page.tsx"));
  hidden ||= noindex(layout) || noindex(page);
  return { hidden, alternates: page?.alternates ?? layout?.alternates };
}

describe("canonical()", () => {
  it("is absolute on the site URL, and drops the query string", () => {
    expect(canonical("/about")).toEqual({ canonical: `${SITE}/about` });
    expect(canonical("/")).toEqual({ canonical: `${SITE}/` });
    expect(canonical("/blog?category=POULTRY&page=2")).toEqual({ canonical: `${SITE}/blog` });
  });
});

describe("static pages", () => {
  const routes = staticRoutes();

  it("finds the pages", () => {
    expect(routes).toEqual(expect.arrayContaining(["/", "/about", "/blog", "/contact"]));
  });

  it.each(routes)("%s declares its canonical, unless noindex", { timeout: 60_000 }, async (route) => {
    const { hidden, alternates } = await resolve(route);
    if (hidden) return;
    expect(alternates?.canonical, `${route} canonical`).toBe(`${SITE}${route}`);
  });
});

describe("dynamic pages", () => {
  beforeEach(() => vi.clearAllMocks());

  // The seven service pages are one route since Phase 7 step 4 (SP-3).
  it.each(["poultry", "livestock", "groundnut-oil-production"])("/services/%s", async (slug) => {
    const { generateMetadata } = await import("@/app/services/[slug]/page");
    const metadata = await generateMetadata({ params: Promise.resolve({ slug }) });
    expect(metadata.alternates?.canonical).toBe(`${SITE}/services/${slug}`);
  });

  it("/shop/[category]", async () => {
    fetchCategoryPublic.mockResolvedValue({ slug: "fruits", name: "Fruits", description: "", image: null });
    const { generateMetadata } = await import("@/app/shop/[category]/page");
    const metadata = await generateMetadata({ params: Promise.resolve({ category: "fruits" }) });
    expect(metadata.alternates?.canonical).toBe(`${SITE}/shop/fruits`);
  });

  it("/shop/[category]/[product] names the product's real category", async () => {
    fetchProductPublic.mockResolvedValue({
      slug: "bananas",
      name: "Bananas",
      category_slug: "fruits",
      description: "Sweet.",
      long_description: "",
      primary_image: null,
    });
    const { generateMetadata } = await import("@/app/shop/[category]/[product]/page");
    const metadata = await generateMetadata({
      params: Promise.resolve({ category: "nonsense", product: "bananas" }),
    });
    expect(metadata.alternates?.canonical).toBe(`${SITE}/shop/fruits/bananas`);
  });

  it("/blog/[slug]", async () => {
    fetchPost.mockResolvedValue({
      post: { slug: "raising-broilers", title: "Raising broilers", excerpt: "", published_at: "2026-08-18", author_name: "", cover_image: null },
      live: true,
    });
    const { generateMetadata } = await import("@/app/blog/[slug]/page");
    const metadata = await generateMetadata({ params: Promise.resolve({ slug: "raising-broilers" }) });
    expect(metadata.alternates?.canonical).toBe(`${SITE}/blog/raising-broilers`);
  });

  it("/academy/classes/[slug]", async () => {
    fetchClassPublic.mockResolvedValue({ slug: "poultry-basics", title: "Poultry basics", description: "", image: null });
    const { generateMetadata } = await import("@/app/academy/classes/[slug]/page");
    const metadata = await generateMetadata({ params: Promise.resolve({ slug: "poultry-basics" }) });
    expect(metadata.alternates?.canonical).toBe(`${SITE}/academy/classes/poultry-basics`);
  });
});
