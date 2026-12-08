import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * robots.txt and sitemap.xml (A1 section 8, A3 section 10).
 *
 * Both were 404. The sitemap lists what a search engine should find — the
 * marketing pages, and the shop, classes and articles as the API has them —
 * and robots.txt points at it.
 *
 * robots.txt deliberately does not name `/admin` or `/driver`. Those pages
 * are `noindex` already, and listing them in a public file would advertise
 * the very paths `e2e/disclosure.spec.ts` keeps out of the browser bundle.
 */

const fetchProductsPublic = vi.fn();
const fetchCategoriesPublic = vi.fn();
const fetchClassesPublic = vi.fn();
const fetchPosts = vi.fn();

vi.mock("@/lib/api/catalogue", () => ({
  fetchProductsPublic: (...a: unknown[]) => fetchProductsPublic(...a),
  fetchCategoriesPublic: () => fetchCategoriesPublic(),
}));
vi.mock("@/lib/api/academy", () => ({ fetchClassesPublic: () => fetchClassesPublic() }));
vi.mock("@/lib/api/blog", () => ({ fetchPosts: () => fetchPosts() }));
// Project records (SP-3): none here; tests/showcase-projects.test.tsx covers them.
vi.mock("@/lib/api/showcase", () => ({ fetchShowcaseList: async () => [] }));

const robots = (await import("@/app/robots")).default;
const sitemap = (await import("@/app/sitemap")).default;

const SITE = "https://kuyashfarm.com";

function page<T>(results: T[], n: number, pages: number) {
  return { results, count: results.length, page: n, pages, next: null, previous: null };
}

beforeEach(() => {
  vi.clearAllMocks();
  fetchCategoriesPublic.mockResolvedValue([{ slug: "vegetables" }]);
  fetchProductsPublic.mockResolvedValue(
    page([{ slug: "tomatoes", category_slug: "vegetables" }], 1, 1),
  );
  fetchClassesPublic.mockResolvedValue([{ slug: "poultry-basics" }]);
  fetchPosts.mockResolvedValue({ posts: [{ slug: "raising-broilers", published_at: "2026-08-18T09:00:00Z" }], live: true });
});

describe("robots.txt", () => {
  // Production's robots.txt. Every other build shuts crawlers out entirely
  // (tests/staging-noindex.test.ts).
  beforeAll(() => vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE));
  afterAll(() => vi.unstubAllEnvs());

  it("lets crawlers in and points them at the sitemap", () => {
    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    expect(rules[0]!.allow).toBe("/");
    expect(r.sitemap).toBe(`${SITE}/sitemap.xml`);
  });

  it("keeps account and checkout pages out", () => {
    const rules = [robots().rules].flat();
    const disallow = [rules[0]!.disallow].flat();
    for (const path of ["/checkout", "/orders", "/profile", "/saved"]) {
      expect(disallow).toContain(path);
    }
  });

  it("does not advertise the back office", () => {
    expect(JSON.stringify(robots())).not.toMatch(/admin|driver/);
  });
});

describe("sitemap.xml", () => {
  it("lists the marketing pages, the shop, classes and articles", async () => {
    const urls = (await sitemap()).map((entry) => entry.url);

    for (const path of ["", "/about", "/contact", "/categories", "/academy", "/blog", "/services/poultry", "/projects/water-factory", "/privacy", "/terms"]) {
      expect(urls).toContain(`${SITE}${path}`);
    }
    expect(urls).toContain(`${SITE}/shop/vegetables`);
    expect(urls).toContain(`${SITE}/shop/vegetables/tomatoes`);
    expect(urls).toContain(`${SITE}/academy/classes/poultry-basics`);
    expect(urls).toContain(`${SITE}/blog/raising-broilers`);
  });

  it("lists no account, checkout or back-office page", async () => {
    const urls = (await sitemap()).map((entry) => entry.url).join(" ");
    expect(urls).not.toMatch(/\/(admin|driver|checkout|orders|profile|saved|login|register)\b/);
  });

  it("walks every page of products", async () => {
    fetchProductsPublic.mockImplementation(async ({ page: n }: { page: number }) =>
      page([{ slug: `p${n}`, category_slug: "vegetables" }], n, 3),
    );
    const urls = (await sitemap()).map((entry) => entry.url);

    expect(urls).toContain(`${SITE}/shop/vegetables/p1`);
    expect(urls).toContain(`${SITE}/shop/vegetables/p3`);
    expect(fetchProductsPublic).toHaveBeenCalledWith(expect.objectContaining({ page_size: 100 }));
  });

  it("leaves out the fallback articles when the API is down", async () => {
    fetchPosts.mockResolvedValue({ posts: [{ slug: "fallback-article" }], live: false });
    const urls = (await sitemap()).map((entry) => entry.url);

    expect(urls).not.toContain(`${SITE}/blog/fallback-article`);
  });

  it("still lists the static pages when the API cannot be reached", async () => {
    fetchProductsPublic.mockRejectedValue(new Error("ECONNREFUSED"));
    fetchCategoriesPublic.mockRejectedValue(new Error("ECONNREFUSED"));
    fetchClassesPublic.mockRejectedValue(new Error("ECONNREFUSED"));
    fetchPosts.mockRejectedValue(new Error("ECONNREFUSED"));

    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls).toContain(`${SITE}/about`);
  });
});
