import { describe, expect, it, vi } from "vitest";

/**
 * A missing product, category or article answers 404, not 200 (audit F4).
 *
 * `app/loading.tsx` wraps every page in a Suspense boundary. A dynamically
 * rendered page that awaits its data inside that boundary streams the
 * skeleton first, and streaming commits the response to `200`; a later
 * `notFound()` can only add a `noindex` tag. Search Console calls that a soft
 * 404 (Next docs: `file-conventions/loading.md`, "Status codes").
 *
 * `/academy/classes/[slug]` never had the problem: it exports
 * `generateStaticParams`, so an unknown slug is rendered on demand as an ISR
 * page, completely, before anything is sent, and `notFound()` sets the
 * status. These routes now do the same. An empty list means "every path at
 * request time" (`functions/generate-static-params.md`, "All paths at
 * runtime"), so the build still needs no API.
 *
 * This pins the route configuration. The status codes themselves need a
 * production server: `e2e/status-codes.spec.ts`.
 */

vi.mock("@kuyash/api/catalogue", () => ({
  fetchCategoryPublic: vi.fn(),
  fetchProductsPublic: vi.fn(),
  fetchProductPublic: vi.fn(),
}));
vi.mock("@/lib/api/blog", () => ({ fetchPost: vi.fn() }));

const ROUTES = {
  "/shop/[category]": () => import("@/app/shop/[category]/page"),
  "/shop/[category]/[product]": () => import("@/app/shop/[category]/[product]/page"),
  "/blog/[slug]": () => import("@/app/blog/[slug]/page"),
};

describe.each(Object.entries(ROUTES))("%s", (_route, load) => {
  it("renders before streaming, so notFound() sets a 404 status", async () => {
    const mod = (await load()) as { generateStaticParams?: () => Promise<unknown[]> };
    expect(mod.generateStaticParams, "exports generateStaticParams").toBeTypeOf("function");
    // An array, never undefined: without one the route renders dynamically.
    expect(Array.isArray(await mod.generateStaticParams!())).toBe(true);
  });
});
