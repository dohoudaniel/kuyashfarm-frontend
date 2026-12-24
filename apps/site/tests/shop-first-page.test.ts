import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * `/shop` builds its first products on the server (A4 UX-13). It fetches only
 * what many people ask for: any search is left to the visitor's own browser,
 * or made-up searches would use up the site server's allowance at the API.
 */

const api = vi.hoisted(() => ({ fetchProductsPublic: vi.fn(), fetchCategoriesPublic: vi.fn() }));
vi.mock("@kuyash/api/catalogue", () => api);

const { firstPage } = await import("@/app/shop/first-page");

const CATEGORIES = [{ slug: "grains", name: "Grains" }];
const PAGE = { results: [{ slug: "rice" }], count: 1, next: null };

beforeEach(() => {
  api.fetchProductsPublic.mockReset().mockResolvedValue(PAGE);
  api.fetchCategoriesPublic.mockReset().mockResolvedValue(CATEGORIES);
});

describe("the market's first page", () => {
  it("is everything, or one category", async () => {
    expect(await firstPage({})).toEqual({ category: "", categories: CATEGORIES, page: PAGE });
    expect(api.fetchProductsPublic).toHaveBeenLastCalledWith({ category: undefined, page: 1, page_size: 24 });
    expect(await firstPage({ category: "grains" })).toMatchObject({ category: "grains" });
    expect(api.fetchProductsPublic).toHaveBeenLastCalledWith({ category: "grains", page: 1, page_size: 24 });
  });

  it.each([{ search: "rice" }, { category: "made-up" }, { category: ["grains", "x"] }])(
    "leaves anything else to the browser (%o)",
    async (params) => {
      expect(await firstPage(params as never)).toBeNull();
      expect(api.fetchProductsPublic).not.toHaveBeenCalled();
    },
  );

  it("never passes off a failure as an empty shop", async () => {
    api.fetchProductsPublic.mockResolvedValue({ results: [], count: 0, next: null });
    expect(await firstPage({})).toBeNull();
    api.fetchProductsPublic.mockRejectedValue(new Error("down"));
    expect(await firstPage({})).toBeNull();
  });
});
