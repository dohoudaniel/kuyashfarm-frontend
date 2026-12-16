import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";

/**
 * P8-A-2: every shop grid asked for saved items on mount, signed in or not.
 * A guest got a 401 in the console on each grid, and each request spent one
 * of the guest's 60 a minute. The grid asks only once someone is signed in.
 */

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/shop/fruits",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

let auth = { isAuthenticated: false, getsBulkPricing: false };
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => auth,
}));

vi.mock("@kuyash/site-kit/store/useCartStore", () => ({
  useCartStore: (select: (s: unknown) => unknown) => select({ add: vi.fn(), error: null }),
}));

const load = vi.fn(async () => {});
vi.mock("@/lib/store/useWishlistStore", () => ({
  useWishlistStore: (select: (s: unknown) => unknown) =>
    select({ load, toggle: vi.fn(), saved: new Set(), pending: new Set() }),
}));

vi.mock("@kuyash/api/catalogue", () => ({
  listProducts: vi.fn(),
  subscribeToRestock: vi.fn(),
  fetchCategoryPublic: vi.fn(),
  fetchProductsPublic: vi.fn(),
}));

const { ProductGrid } = await import("@/components/shop/ProductGrid");

const PRODUCT = {
  id: "mangoes",
  sku: "MANGOES",
  name: "Mangoes",
  slug: "mangoes",
  category: "c1",
  category_name: "Fruits",
  category_slug: "fruits",
  description: "Mangoes, fresh.",
  unit: "per kg",
  base_price: "1500.00",
  unit_price: "1500.00",
  primary_image: null,
  available_stock: 10,
  stock_status: "IN_STOCK",
  has_bulk_pricing: false,
} as const;

function grid() {
  return render(<ProductGrid initialProducts={[PRODUCT]} categorySlug="fruits" categoryName="Fruits" />);
}

describe("a shop grid's saved items", () => {
  beforeEach(() => {
    load.mockClear();
    auth = { isAuthenticated: false, getsBulkPricing: false };
  });

  it("are not asked for when nobody is signed in", () => {
    grid();
    expect(load).not.toHaveBeenCalled();
  });

  it("are asked for when a customer is signed in", () => {
    auth = { isAuthenticated: true, getsBulkPricing: false };
    grid();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("are asked for once a guest signs in", () => {
    const view = grid();
    expect(load).not.toHaveBeenCalled();
    auth = { isAuthenticated: true, getsBulkPricing: false };
    view.rerender(<ProductGrid initialProducts={[PRODUCT]} categorySlug="fruits" categoryName="Fruits" />);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
