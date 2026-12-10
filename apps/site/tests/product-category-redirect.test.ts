import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * One product, one address (audit F5).
 *
 * The product page ignored its `category` segment, so `/shop/nonsense/bananas`
 * served the same indexable page as `/shop/fruits/bananas`: any typo or old
 * category slug made a duplicate. A product requested under the wrong category
 * now redirects permanently (308) to the category the API says it is in.
 */

const fetchProductPublic = vi.fn();
vi.mock("@kuyash/api/catalogue", () => ({
  fetchProductPublic: (...a: unknown[]) => fetchProductPublic(...a),
  fetchCategoryPublic: vi.fn(),
  fetchProductsPublic: vi.fn(),
}));
vi.mock("@/components/shop/ProductDetailClient", () => ({ ProductDetailClient: () => null }));

const ProductPage = (await import("@/app/shop/[category]/[product]/page")).default;

const bananas = { slug: "bananas", name: "Bananas", category_slug: "fruits", description: "", long_description: "" };

function render(category: string, product = "bananas") {
  return ProductPage({ params: Promise.resolve({ category, product }) });
}

/** What `permanentRedirect()` threw: its target and status. */
async function redirectOf(promise: Promise<unknown>) {
  const error = (await promise.then(
    () => expect.fail("expected a redirect"),
    (e: unknown) => e,
  )) as { digest?: string };
  const parts = String(error.digest).split(";");
  expect(parts[0]).toBe("NEXT_REDIRECT");
  return { url: parts.slice(2, -2).join(";"), status: Number(parts.at(-2)) };
}

beforeEach(() => {
  fetchProductPublic.mockReset();
  fetchProductPublic.mockResolvedValue(bananas);
});

describe("/shop/[category]/[product]", () => {
  it("redirects a product under the wrong category to its real one, permanently", async () => {
    expect(await redirectOf(render("nonsense"))).toEqual({ url: "/shop/fruits/bananas", status: 308 });
  });

  it("renders a product under its own category", async () => {
    await expect(render("fruits")).resolves.toBeTruthy();
  });
});
