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
const fetchShowcaseList = vi.fn();

vi.mock("@kuyash/api/catalogue", () => ({
  fetchProductsPublic: (...a: unknown[]) => fetchProductsPublic(...a),
  fetchCategoriesPublic: () => fetchCategoriesPublic(),
}));
vi.mock("@kuyash/api/academy", () => ({ fetchClassesPublic: () => fetchClassesPublic() }));
vi.mock("@/lib/api/blog", () => ({ fetchPosts: () => fetchPosts() }));
vi.mock("@kuyash/api/showcase", () => ({ fetchShowcaseList: () => fetchShowcaseList() }));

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
  fetchShowcaseList.mockResolvedValue([]);
});

describe("robots.txt", () => {
  // Production's robots.txt. Every other build shuts crawlers out entirely
  // (tests/staging-noindex.test.ts).
  beforeAll(() => vi.stubEnv("SITE_URL", SITE));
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

    for (const path of ["", "/market", "/about", "/contact", "/categories", "/academy", "/blog", "/services/poultry", "/projects/water-factory", "/privacy", "/terms"]) {
      expect(urls).toContain(`${SITE}${path}`);
    }
    expect(urls).toContain(`${SITE}/shop/vegetables`);
    expect(urls).toContain(`${SITE}/shop/vegetables/tomatoes`);
    expect(urls).toContain(`${SITE}/academy/classes/poultry-basics`);
    expect(urls).toContain(`${SITE}/blog/raising-broilers`);
  });

  it("lists the seven built-in service pages and a published service with a new slug (SP-3)", async () => {
    fetchShowcaseList.mockResolvedValue([
      { kind: "SERVICE", slug: "honey", title: "Honey", summary: "", hero_image: null, show_in_nav: true, sort_order: 7, project_status: "", project_target: "" },
    ]);
    const urls = (await sitemap()).map((entry) => entry.url);
    const services = urls.filter((url) => url.startsWith(`${SITE}/services/`));

    expect(services).toHaveLength(8);
    expect(services).toContain(`${SITE}/services/crop-vegetable-production`);
    expect(services).toContain(`${SITE}/services/paper-crate-manufacturing`);
    expect(services).toContain(`${SITE}/services/honey`);
  });

  it("still lists the built-in service pages when the records cannot be read", async () => {
    fetchShowcaseList.mockRejectedValue(new Error("ECONNREFUSED"));
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls.filter((url) => url.startsWith(`${SITE}/services/`))).toHaveLength(7);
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

  it("leaves out demo posts (staging's BLOG_DEMO_POSTS) and keeps real ones", async () => {
    fetchPosts.mockResolvedValue({
      posts: [
        { slug: "demo-planning-a-small-fish-pond", published_at: "2026-12-01T09:00:00Z", is_demo: true },
        { slug: "raising-broilers", published_at: "2026-08-18T09:00:00Z", is_demo: false },
      ],
      live: true,
    });
    const urls = (await sitemap()).map((entry) => entry.url);

    expect(urls).not.toContain(`${SITE}/blog/demo-planning-a-small-fish-pond`);
    expect(urls).toContain(`${SITE}/blog/raising-broilers`);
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
