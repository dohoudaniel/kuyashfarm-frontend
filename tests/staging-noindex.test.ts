import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * Only the production site may be indexed by search engines.
 *
 * Staging (`staging.kuyashfarm.com`) is a full copy of the shop, and the old
 * MVP project (`kuyashfarmsmvp.vercel.app`) still builds every push to `main`.
 * Vercel adds `noindex` to preview deployments only, never to a project's own
 * domain, and robots.txt allowed everything: either copy could be listed in
 * Google beside the real shop, with prices, and with checkout pointing at an
 * API that is not production.
 *
 * The rule is explicit: indexable only when the build says, through
 * `NEXT_PUBLIC_SITE_URL`, that it is https://kuyashfarm.com. A build missing
 * the variable is hidden, so a mistake costs search traffic for one deploy,
 * never a public duplicate of the shop.
 */

const PRODUCTION = "https://kuyashfarm.com";

async function fresh() {
  vi.resetModules();
  return {
    site: await import("@/lib/site"),
    robots: (await import("@/app/robots")).default,
    config: (await import("../next.config")).default,
  };
}

async function globalHeaders() {
  const { config } = await fresh();
  const rules = await config.headers!();
  const everything = rules.find((rule) => rule.source === "/:path*")!;
  return Object.fromEntries(everything.headers.map((h) => [h.key, h.value]));
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("isIndexable", () => {
  it.each([PRODUCTION, `${PRODUCTION}/`, "https://www.kuyashfarm.com"])("is true for %s", async (url) => {
    const { site } = await fresh();
    expect(site.isIndexable(url)).toBe(true);
  });

  it.each([
    undefined,
    "",
    "https://staging.kuyashfarm.com",
    "https://kuyashfarmsmvp.vercel.app",
    "http://kuyashfarm.com",
    "https://kuyashfarm.com.evil.example",
    "http://127.0.0.1:3100",
  ])("is false for %s", async (url) => {
    const { site } = await fresh();
    expect(site.isIndexable(url)).toBe(false);
  });
});

describe("off production", () => {
  it.each([undefined, "https://staging.kuyashfarm.com"])("robots.txt shuts every crawler out (%s)", async (url) => {
    if (url) vi.stubEnv("NEXT_PUBLIC_SITE_URL", url);
    else vi.stubEnv("NEXT_PUBLIC_SITE_URL", undefined as unknown as string);
    const { robots } = await fresh();

    const r = robots();

    expect([r.rules].flat()).toEqual([{ userAgent: "*", disallow: "/" }]);
    expect(r.sitemap).toBeUndefined();
  });

  it("every response says noindex, for crawlers that never fetch robots.txt", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://staging.kuyashfarm.com");

    expect((await globalHeaders())["X-Robots-Tag"]).toBe("noindex, nofollow");
  });

  it("the page metadata says noindex too", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://staging.kuyashfarm.com");
    const { site } = await fresh();

    expect(site.robotsMetadata()).toMatchObject({ index: false, follow: false });
  });
});

describe("on production", () => {
  it("robots.txt lets crawlers in", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", PRODUCTION);
    const { robots } = await fresh();

    const rules = [robots().rules].flat();
    expect(rules[0]!.allow).toBe("/");
  });

  it("no site-wide noindex header", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", PRODUCTION);

    expect((await globalHeaders())["X-Robots-Tag"]).toBeUndefined();
  });

  it("the page metadata allows indexing", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", PRODUCTION);
    const { site } = await fresh();

    expect(site.robotsMetadata()).toMatchObject({ index: true, follow: true });
  });
});
