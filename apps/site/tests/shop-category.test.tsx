import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

/**
 * `/shop/[category]` (SH-5, Phase 7 step 2).
 *
 * A Breadcrumb, a SectionHeader and a grid of ProductCard, with search inside
 * the category, sorting and an "In stock only" filter. The controls live in
 * the URL (`q`, `sort`, `stock`), so the back button and a shared link keep
 * them. Filtering is client side over the category's products: the prices a
 * signed-in wholesaler sees are their own, so sorting by price must use them.
 */

let search = "";
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(search),
  usePathname: () => "/shop/fruits",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ isAuthenticated: false, getsBulkPricing: false }),
}));

const add = vi.fn(async () => true);
vi.mock("@kuyash/site-kit/store/useCartStore", () => ({
  useCartStore: (select: (s: unknown) => unknown) => select({ add, error: null }),
}));
vi.mock("@/lib/store/useWishlistStore", () => ({
  useWishlistStore: (select: (s: unknown) => unknown) =>
    select({ load: vi.fn(), toggle: vi.fn(), saved: new Set(), pending: new Set() }),
}));

const fetchCategoryPublic = vi.fn();
const fetchProductsPublic = vi.fn();
vi.mock("@kuyash/api/catalogue", () => ({
  listProducts: vi.fn(),
  subscribeToRestock: vi.fn(),
  fetchCategoryPublic: (...a: unknown[]) => fetchCategoryPublic(...a),
  fetchProductsPublic: (...a: unknown[]) => fetchProductsPublic(...a),
}));

function product(slug: string, name: string, price: string, stock: number) {
  return {
    id: slug,
    sku: slug.toUpperCase(),
    name,
    slug,
    category: "c1",
    category_name: "Fruits",
    category_slug: "fruits",
    description: `${name}, fresh.`,
    unit: "per kg",
    base_price: price,
    unit_price: price,
    primary_image: null,
    available_stock: stock,
    stock_status: stock > 0 ? "IN_STOCK" : "OUT_OF_STOCK",
    has_bulk_pricing: false,
  } as const;
}

const PRODUCTS = [
  product("mangoes", "Mangoes", "1500.00", 10),
  product("bananas", "Bananas", "800.00", 0),
  product("pawpaw", "Pawpaw", "2500.00", 4),
  product("apples", "Apples", "3000.00", 2),
];

const { ProductGrid } = await import("@/components/shop/ProductGrid");
const { default: ShopPage } = await import("@/app/shop/[category]/page");

function grid(products = PRODUCTS) {
  return render(<ProductGrid initialProducts={[...products]} categorySlug="fruits" categoryName="Fruits" />);
}

/** The product names, in the order the grid shows them. */
function names(): string[] {
  return screen.queryAllByRole("heading", { level: 2 }).map((h) => h.textContent ?? "");
}

let pushState: ReturnType<typeof vi.spyOn>;
let replaceState: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  search = "";
  pushState = vi.spyOn(window.history, "pushState");
  replaceState = vi.spyOn(window.history, "replaceState");
});

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

function lastUrl(spy: ReturnType<typeof vi.spyOn>): string {
  return String(spy.mock.calls.at(-1)?.[2] ?? "");
}

describe("category grid controls", () => {
  it("shows every product, in the API's order, by default", () => {
    grid();
    expect(names()).toEqual(["Mangoes", "Bananas", "Pawpaw", "Apples"]);
  });

  it("searches within the category and writes the search into the URL", () => {
    grid();
    fireEvent.change(screen.getByRole("searchbox", { name: /search fruits/i }), { target: { value: "paw" } });
    expect(names()).toEqual(["Pawpaw"]);
    expect(lastUrl(replaceState)).toContain("q=paw");
  });

  it("sorts by price, low to high and high to low, and by name", () => {
    grid();
    const sort = screen.getByRole("combobox", { name: /sort by/i });

    fireEvent.change(sort, { target: { value: "price-asc" } });
    expect(names()).toEqual(["Bananas", "Mangoes", "Pawpaw", "Apples"]);
    expect(lastUrl(pushState)).toContain("sort=price-asc");

    fireEvent.change(sort, { target: { value: "price-desc" } });
    expect(names()).toEqual(["Apples", "Pawpaw", "Mangoes", "Bananas"]);

    fireEvent.change(sort, { target: { value: "name" } });
    expect(names()).toEqual(["Apples", "Bananas", "Mangoes", "Pawpaw"]);
  });

  it("hides sold-out items with 'In stock only' and writes it into the URL", () => {
    grid();
    fireEvent.click(screen.getByRole("checkbox", { name: /in stock only/i }));
    expect(names()).toEqual(["Mangoes", "Pawpaw", "Apples"]);
    expect(lastUrl(pushState)).toContain("stock=1");
  });

  it("restores search, sort and filter from a shared link", () => {
    search = "?q=a&sort=name&stock=1";
    grid();
    expect(screen.getByRole("searchbox", { name: /search fruits/i })).toHaveValue("a");
    expect(screen.getByRole("combobox", { name: /sort by/i })).toHaveValue("name");
    expect(screen.getByRole("checkbox", { name: /in stock only/i })).toBeChecked();
    expect(names()).toEqual(["Apples", "Mangoes", "Pawpaw"]);
  });

  it("says when nothing matches and offers to clear the search and filters", () => {
    search = "?q=durian&stock=1";
    grid();
    expect(names()).toEqual([]);
    expect(screen.getByText(/no products match/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /clear search and filters/i }));
    expect(names()).toHaveLength(4);
    expect(lastUrl(pushState)).not.toContain("q=");
  });

  it("says when the category is empty and points to the other categories", () => {
    grid([]);
    expect(screen.getByText(/nothing in this category yet/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /browse other categories/i })).toHaveAttribute("href", "/categories");
  });

  it("names each add button after its product, so a screen reader can tell them apart (VR-6)", () => {
    // Every card's button used to be called just "Add": in a screen reader's
    // list of buttons, eight identical entries. The visible word stays "Add".
    grid();
    const mangoes = screen.getByRole("heading", { name: "Mangoes" }).closest("article")!;
    const button = within(mangoes).getByRole("button", { name: "Add Mangoes to cart" });
    expect(button).toHaveTextContent(/^Add$/);
  });

  it("adds an in-stock item to the cart and offers 'Notify me' on a sold-out one", async () => {
    grid();
    const mangoes = screen.getByRole("heading", { name: "Mangoes" }).closest("article")!;
    fireEvent.click(within(mangoes).getByRole("button", { name: "Add Mangoes to cart" }));
    expect(add).toHaveBeenCalledWith("mangoes", 1);

    const bananas = screen.getByRole("heading", { name: "Bananas" }).closest("article")!;
    expect(within(bananas).queryByRole("button", { name: /^Add / })).toBeNull();
    // Signed out: the restock alert needs an account, so it asks for one.
    expect(within(bananas).getByRole("link", { name: /notify me/i }).getAttribute("href")).toMatch(/^\/login\?next=/);
  });
});

describe("/shop/[category] page", () => {
  it("has one main, one h1, a breadcrumb back to the shop, and the API's count", async () => {
    fetchCategoryPublic.mockResolvedValue({
      id: "c1",
      name: "Fruits",
      slug: "fruits",
      description: "Seasonal fruit.",
      image: null,
      sort_order: 0,
      product_count: 4,
    });
    fetchProductsPublic.mockResolvedValue({ results: PRODUCTS, count: 4, page: 1, pages: 1, next: null, previous: null });

    render(await ShopPage({ params: Promise.resolve({ category: "fruits" }) }));

    expect(document.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Fruits");
    const crumbs = within(screen.getByRole("navigation", { name: "Breadcrumb" }));
    expect(crumbs.getByRole("link", { name: "Shop" })).toHaveAttribute("href", "/categories");
    expect(crumbs.getByText("Fruits")).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("4 products")).toBeInTheDocument();
  });
});
