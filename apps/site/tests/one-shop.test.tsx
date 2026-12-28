import { beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { render, screen, within } from "@testing-library/react";

import type { DeliveryInfo, StoreConfig } from "@kuyash/api/types";

/**
 * One shop, at `/shop` (A4 UX-14; owner, 26 December 2026).
 *
 * There were three fronts with three names: the menu's Shop opened `/market`,
 * other links opened `/categories`, and only signed-in customers were sent to
 * `/shop`, the one with a search. Now everybody gets the same page, and the
 * old addresses lead to it. The grid itself is in account-shop.test.tsx.
 */

const api = vi.hoisted(() => ({
  listProducts: vi.fn(), listCategories: vi.fn(), subscribeToRestock: vi.fn(),
  fetchProductsPublic: vi.fn(), fetchCategoriesPublic: vi.fn(),
}));
const fetchDelivery = vi.hoisted(() => vi.fn());
const storeConfig = vi.hoisted(() => vi.fn());
vi.mock("@kuyash/api/catalogue", () => api);
vi.mock("@kuyash/api/delivery", () => ({ fetchDelivery }));
vi.mock("@kuyash/api/store-config", () => ({ storeConfig }));
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ isAuthenticated: false, isLoading: false, getsBulkPricing: false, user: null }),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/shop",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const { default: ShopPage, generateMetadata } = await import("@/app/shop/page");

const category = (slug: string, name: string, image: string | null = null) => ({
  id: slug, slug, name, description: "", image, sort_order: 0, product_count: 3,
});
const OKRA = {
  id: "okra", sku: "OKR", name: "Fresh okra", slug: "fresh-okra", category: "vegetables", category_name: "Vegetables",
  category_slug: "vegetables", description: "", unit: "per kg", base_price: "1500.00", unit_price: "1500.00",
  primary_image: null, available_stock: 10, stock_status: "IN_STOCK", has_bulk_pricing: false,
};
const CONFIG = { cod_enabled: true, delivery_days: "Tuesdays and Fridays" } as StoreConfig;
const DELIVERY: DeliveryInfo = {
  areas: [
    { name: "Abuja", state: "FCT", flat_rate: "3000.00", free_threshold: "50000.00" },
    { name: "Nasarawa", state: "Nasarawa", flat_rate: "1500.00", free_threshold: "50000.00" },
  ],
  everywhere_else: null,
  free_shipping_threshold: "50000.00",
  delivery_days: "Tuesdays and Fridays",
};

beforeEach(() => {
  vi.stubEnv("SITE_PHOTOS_SOURCE", "builtin");
  api.fetchCategoriesPublic.mockResolvedValue([
    category("vegetables", "Vegetables"),
    category("fruits", "Fruits", "https://media.example.test/fruits.jpg"),
    category("honey", "Honey"),
  ]);
  api.fetchProductsPublic.mockResolvedValue({ results: [OKRA], count: 1, page: 1, pages: 1, next: null, previous: null });
  fetchDelivery.mockResolvedValue(DELIVERY);
  storeConfig.mockResolvedValue(CONFIG);
  return () => vi.unstubAllEnvs();
});

const show = async () => render(await ShopPage({ searchParams: Promise.resolve({}) }));
const delivery = () => screen.getByRole("region", { name: "How delivery works" });

describe("the shop", () => {
  it("has one main and one h1, products first and how delivery works after them", async () => {
    await show();
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Shop");
    const product = screen.getByRole("heading", { name: "Fresh okra" });
    expect(product.compareDocumentPosition(delivery()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("can be found by search engines, under one address", async () => {
    const meta = await generateMetadata();
    expect(meta.robots).toBeUndefined();
    expect(meta.alternates?.canonical).toMatch(/\/shop$/);
    expect((meta.title as { absolute: string }).absolute).toBe("Shop | Fresh food from Kuyash Farms");
    expect(meta.description).not.toMatch(/\d|premium|world-class|ecosystem|thriving/i);
  });

  it("is where the old addresses lead", async () => {
    const config = (await import("@/next.config")).default;
    const rules = (await config.redirects!()) as { source: string; destination: string }[];
    for (const old of ["/market", "/categories", "/shop/all"]) {
      expect(rules.find((rule) => rule.source === old)?.destination).toBe("/shop");
    }
    for (const old of ["market", "categories"]) {
      expect(existsSync(join(__dirname, "../app", old, "page.tsx"))).toBe(false);
    }
  });
});

/** Moved from the category tiles of `/categories` (route comparison, 8 December). */
describe("the photograph in a category's button", () => {
  const button = (name: string) =>
    within(screen.getByRole("group", { name: "Category" })).getByRole("button", { name });

  it("is DESIGN's when the category has none of its own", async () => {
    await show();
    const img = button("Vegetables").querySelector("img")!;
    expect(img.getAttribute("src")).toContain("vegetable-salad-bowl");
    expect(img.getAttribute("data-place")).toBe("categories.vegetables");
  });

  it("is the category's own image when it has one", async () => {
    await show();
    const img = button("Fruits").querySelector("img")!;
    expect(decodeURIComponent(img.getAttribute("src")!)).toContain("media.example.test/fruits.jpg");
    // The name is beside it, so the picture adds nothing to the button's name.
    expect(img).toHaveAttribute("alt", "");
  });

  it("is left out for a category with no photograph anywhere, and for All", async () => {
    await show();
    expect(button("Honey").querySelector("img")).toBeNull();
    expect(button("All").querySelector("img")).toBeNull();
  });
});

/** Moved from the market page, unchanged. */
describe("how delivery works", () => {
  it("gives the three steps, the areas, the free-delivery threshold and the payment options", async () => {
    await show();
    const steps = within(delivery()).getByRole("list", { name: "Steps" });
    expect(within(steps).getAllByRole("listitem")).toHaveLength(3);
    expect(steps).toHaveTextContent("We deliver on Tuesdays and Fridays.");
    expect(within(delivery()).getByRole("list", { name: "Areas we deliver to" })).toHaveTextContent("AbujaNasarawa");
    expect(delivery()).toHaveTextContent("Free delivery on orders of ₦50,000.00 or more.");
    expect(delivery()).toHaveTextContent("Pay by card or bank transfer through Paystack, or in cash on delivery.");
  });

  it("says who may pay cash, and up to what (A4 BIZ-5)", async () => {
    storeConfig.mockResolvedValue({ ...CONFIG, cod_max_order: "50000.00" });
    await show();
    expect(delivery()).toHaveTextContent("Cash is for signed-in customers, on orders up to ₦50,000.00.");
  });

  it("offers cash on delivery only when the store has switched it on", async () => {
    storeConfig.mockResolvedValue({ ...CONFIG, cod_enabled: false });
    await show();
    expect(delivery()).toHaveTextContent("Pay by card or bank transfer through Paystack.");
    expect(delivery()).not.toHaveTextContent(/cash/i);
  });

  it("names the nationwide rule when there is one", async () => {
    fetchDelivery.mockResolvedValue({
      ...DELIVERY,
      everywhere_else: { name: "Rest of Nigeria", state: "", flat_rate: "8000.00", free_threshold: "0.00" },
    });
    await show();
    expect(within(delivery()).getByRole("list", { name: "Areas we deliver to" })).toHaveTextContent(
      "Everywhere else in Nigeria",
    );
  });

  it("with no delivery data, shows only the steps and a link to contact", async () => {
    fetchDelivery.mockResolvedValue(null);
    storeConfig.mockResolvedValue(null);
    await show();
    expect(within(delivery()).getAllByRole("listitem")).toHaveLength(3);
    expect(within(delivery()).queryByRole("list", { name: "Areas we deliver to" })).toBeNull();
    expect(delivery()).not.toHaveTextContent(/free delivery|cash|₦/i);
    expect(within(delivery()).getByRole("link", { name: "Ask us about delivery" })).toHaveAttribute("href", "/contact");
  });
});
