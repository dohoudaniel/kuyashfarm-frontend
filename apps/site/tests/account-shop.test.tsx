import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * The market inside the customer area, `/shop` (design: "Market inside your
 * account"). Categories and search come from the API and live in the URL; the
 * prices are whatever the API says this customer pays; the cart beside the
 * grid (a bar on a phone) is the cart store's, totals from the server.
 */

const auth = vi.hoisted(() => ({
  value: { isAuthenticated: true, isLoading: false, getsBulkPricing: false, user: { account_type: "RETAIL" } } as Record<
    string,
    unknown
  >,
}));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth.value }));

const nav = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/shop",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(nav.search),
}));

const api = vi.hoisted(() => ({ listProducts: vi.fn(), listCategories: vi.fn(), subscribeToRestock: vi.fn() }));
vi.mock("@kuyash/api/catalogue", () => api);

const cart = vi.hoisted(() => ({ add: vi.fn(), state: { cart: null as unknown } }));
vi.mock("@kuyash/site-kit/store/useCartStore", () => ({
  useCartStore: (pick: (state: unknown) => unknown) => pick({ add: cart.add, cart: cart.state.cart, error: null }),
}));
vi.mock("@/lib/store/useWishlistStore", () => ({
  useWishlistStore: (pick: (state: unknown) => unknown) =>
    pick({ load: vi.fn(), toggle: vi.fn(), saved: new Set(), pending: new Set() }),
}));

const { chromeFor } = await import("@/components/layout/chrome");
const { SIDEBAR_GROUPS, TAB_LINKS, isCurrent } = await import("@/components/account/nav");
const { AccountShop } = await import("@/app/shop/AccountShop");
const { InShell } = await import("@/components/account/AccountContext");

function product(name: string, slug: string, extra: Record<string, unknown> = {}) {
  return {
    id: slug,
    sku: slug,
    name,
    slug,
    category: "c",
    category_name: "Grains",
    category_slug: "grains",
    description: "",
    unit: "per kg",
    base_price: "7000.00",
    unit_price: "7000.00",
    primary_image: null,
    available_stock: 10,
    stock_status: "IN_STOCK",
    has_bulk_pricing: false,
    ...extra,
  };
}

const page = (results: unknown[], next: string | null = null) => ({ count: results.length, next, previous: null, results });

const CATEGORIES = [
  { id: "1", name: "Vegetables", slug: "vegetables", description: "", image: null, sort_order: 1, product_count: 3 },
  { id: "2", name: "Grains", slug: "grains", description: "", image: null, sort_order: 2, product_count: 2 },
];

beforeEach(() => {
  nav.search = "";
  window.history.replaceState(null, "", "/shop");
  auth.value = { isAuthenticated: true, isLoading: false, getsBulkPricing: false, user: { account_type: "RETAIL" } };
  api.listCategories.mockReset();
  api.listCategories.mockResolvedValue(CATEGORIES);
  api.listProducts.mockReset();
  api.listProducts.mockResolvedValue(
    page([
      product("Brown Rice", "brown-rice"),
      product("Spinach", "spinach", { unit: "per bunch", unit_price: "3500.00", stock_status: "LOW_STOCK", available_stock: 3 }),
      product("Organic Wheat", "organic-wheat", { stock_status: "OUT_OF_STOCK", available_stock: 0 }),
    ]),
  );
  cart.add.mockReset();
  cart.add.mockResolvedValue(true);
  cart.state.cart = null;
});

function show(inShell = true) {
  return render(
    <InShell.Provider value={inShell}>
      <AccountShop />
    </InShell.Provider>,
  );
}

describe("/shop joins the customer area, alone", () => {
  it("gets the shell when signed in, but the category and product pages keep the public chrome", () => {
    expect(chromeFor("/shop", "in")).toBe("customer");
    expect(chromeFor("/shop", "out")).toBe("public");
    expect(chromeFor("/shop/vegetables", "in")).toBe("public");
    expect(chromeFor("/shop/vegetables/spinach", "in")).toBe("public");
  });

  it("is where the sidebar's and the phone's Shop go", () => {
    const market = SIDEBAR_GROUPS.flatMap((group) => group.links).find((link) => link.id === "market")!;
    const shop = TAB_LINKS.find((link) => link.id === "market")!;
    expect(market.href).toBe("/shop");
    expect(shop.href).toBe("/shop");
    expect(isCurrent(market, "/shop")).toBe(true);
    expect(isCurrent(market, "/shop/vegetables")).toBe(true);
  });
});

describe("the market", () => {
  it("lists the products the API gives, at its prices, with stock", async () => {
    show();
    expect(screen.getByRole("heading", { level: 1, name: "Shop" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Brown Rice" })).toBeInTheDocument();
    expect(api.listProducts).toHaveBeenCalledWith(expect.objectContaining({ page: 1 }));
    expect(screen.getByRole("button", { name: "Add Brown Rice to cart" })).toBeInTheDocument();
    // Sold out: no add button, a way to hear when it is back.
    expect(screen.queryByRole("button", { name: "Add Organic Wheat to cart" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /notify me/i }).length).toBe(1);
  });

  it("adds to the cart through the store", async () => {
    show();
    await userEvent.click(await screen.findByRole("button", { name: "Add Brown Rice to cart" }));
    expect(cart.add).toHaveBeenCalledWith("brown-rice", 1);
  });

  it("filters by category from the API's list, pressed state on the chip, and in the URL", async () => {
    show();
    const group = await screen.findByRole("group", { name: "Category" });
    const all = within(group).getByRole("button", { name: "All" });
    const vegetables = await within(group).findByRole("button", { name: "Vegetables" });
    expect(all).toHaveAttribute("aria-pressed", "true");
    expect(vegetables).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(vegetables);
    expect(vegetables).toHaveAttribute("aria-pressed", "true");
    await waitFor(() =>
      expect(api.listProducts).toHaveBeenLastCalledWith(expect.objectContaining({ category: "vegetables", page: 1 })),
    );
    expect(window.location.search).toBe("?category=vegetables");
  });

  it("starts from the URL", async () => {
    nav.search = "category=grains&search=rice";
    show();
    await waitFor(() =>
      expect(api.listProducts).toHaveBeenCalledWith(expect.objectContaining({ category: "grains", search: "rice" })),
    );
    expect(screen.getByRole("searchbox", { name: "Search the shop" })).toHaveValue("rice");
  });

  it("searches the API as you type, once you pause", async () => {
    show();
    await screen.findByRole("heading", { name: "Brown Rice" });
    await userEvent.type(screen.getByRole("searchbox", { name: "Search the shop" }), "eggs");
    await waitFor(() => expect(api.listProducts).toHaveBeenLastCalledWith(expect.objectContaining({ search: "eggs" })));
    // Not once per letter.
    expect(api.listProducts.mock.calls.filter(([filters]) => filters.search === "e")).toHaveLength(0);
    expect(window.location.search).toBe("?search=eggs");
  });

  it("says when nothing matches, and offers to clear", async () => {
    api.listProducts.mockResolvedValue(page([]));
    nav.search = "search=caviar";
    show();
    expect(await screen.findByText("Nothing matches “caviar”.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show everything" }));
    await waitFor(() => expect(api.listProducts).toHaveBeenLastCalledWith(expect.objectContaining({ search: undefined })));
    expect(screen.getByRole("searchbox", { name: "Search the shop" })).toHaveValue("");
  });

  it("says when the market could not be loaded, and tries again", async () => {
    api.listProducts.mockRejectedValueOnce(new Error("down"));
    show();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("We could not load the shop.");
    await userEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Brown Rice" })).toBeInTheDocument();
  });

  it("shows more when the API has another page", async () => {
    api.listProducts
      .mockResolvedValueOnce(page([product("Brown Rice", "brown-rice")], "next"))
      .mockResolvedValueOnce(page([product("Catfish", "catfish")]));
    show();
    await userEvent.click(await screen.findByRole("button", { name: "Show more" }));
    expect(await screen.findByRole("heading", { name: "Catfish" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Brown Rice" })).toBeInTheDocument();
    expect(api.listProducts).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));
    expect(screen.queryByRole("button", { name: "Show more" })).not.toBeInTheDocument();
  });

  it("ignores more of the last category once another is chosen (A4 FE-21)", async () => {
    let late: (value: unknown) => void = () => undefined;
    api.listProducts.mockImplementation(({ page: number, category }: { page: number; category?: string }) => {
      if (number === 2) return new Promise((resolve) => (late = resolve));
      return Promise.resolve(category ? page([product("Yellow Maize", "yellow-maize")]) : page([product("Tomatoes", "tomatoes")], "next"));
    });
    show();
    await userEvent.click(await screen.findByRole("button", { name: "Show more" }));
    await userEvent.click(screen.getByRole("button", { name: "Grains" }));
    expect(await screen.findByRole("heading", { name: "Yellow Maize" })).toBeInTheDocument();
    await act(async () => late(page([product("Catfish", "catfish")])));
    expect(screen.getByRole("heading", { name: "Yellow Maize" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Catfish" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Tomatoes" })).not.toBeInTheDocument();
  });

  it("tells a retail customer where wholesale prices come from, and a wholesaler that theirs are shown", async () => {
    const { unmount } = show();
    expect(screen.getByText(/wholesale prices show once a wholesale application is approved/i)).toBeInTheDocument();
    unmount();
    auth.value = { ...auth.value, getsBulkPricing: true, user: { account_type: "WHOLESALE_VERIFIED" } };
    show();
    expect(screen.getByText(/Your wholesale prices are shown\./)).toBeInTheDocument();
    expect(screen.queryByText(/application is approved/)).not.toBeInTheDocument();
  });
});

describe("the cart beside the market", () => {
  it("lists what is in it, with the server's totals, and goes to checkout", async () => {
    cart.state.cart = {
      id: "c",
      item_count: 3,
      subtotal: "18000.00",
      updated_at: "",
      items: [
        { id: "i1", product_slug: "brown-rice", product_name: "Brown Rice", image: null, unit: "per kg", quantity: 2, unit_price: "7000.00", line_total: "14000.00", available_stock: 9 },
        { id: "i2", product_slug: "bananas", product_name: "Bananas", image: null, unit: "per bunch", quantity: 1, unit_price: "4000.00", line_total: "4000.00", available_stock: 9 },
      ],
    };
    show();
    const panel = screen.getByRole("complementary", { name: "Your cart" });
    expect(within(panel).getByText("2 × Brown Rice")).toBeInTheDocument();
    expect(within(panel).getByText("₦14,000.00")).toBeInTheDocument();
    expect(within(panel).getByText("₦18,000.00")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Check out" })).toHaveAttribute("href", "/checkout");

    // On a phone, a bar above the tabs says the same in brief.
    const bar = screen.getByRole("link", { name: /3 items in your cart, ₦18,000.00, check out/i });
    expect(bar).toHaveAttribute("href", "/checkout");
  });

  it("says so when the cart is empty, and shows no phone bar", () => {
    show();
    const panel = screen.getByRole("complementary", { name: "Your cart" });
    expect(within(panel).getByText("Your cart is empty.")).toBeInTheDocument();
    expect(within(panel).queryByRole("link", { name: "Check out" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /in your cart/i })).not.toBeInTheDocument();
  });
});

describe("signed out", () => {
  it("still shows the market, under the public header", async () => {
    auth.value = { isAuthenticated: false, isLoading: false, getsBulkPricing: false, user: null };
    const { container } = show(false);
    expect(await screen.findByRole("heading", { name: "Brown Rice" })).toBeInTheDocument();
    // Room for the fixed public header.
    expect(container.firstElementChild).toHaveClass("pt-28");
  });
});

describe("/shop is a page, not a redirect", () => {
  it("is not sent anywhere; the old /shop/all leads to it", async () => {
    vi.resetModules();
    const config = (await import("@/next.config")).default;
    const rules = (await config.redirects!()) as { source: string; destination: string }[];
    expect(rules.find((rule) => rule.source === "/shop")).toBeUndefined();
    expect(rules.find((rule) => rule.source === "/shop/all")?.destination).toBe("/shop");
  });
});

describe("the first products come with the page (A4 UX-13)", () => {
  const initial = (extra: Record<string, unknown> = {}) => ({
    category: "",
    categories: CATEGORIES,
    page: page([product("Fresh Okra", "fresh-okra")]),
    ...extra,
  });
  const showWith = (value: unknown) => render(<AccountShop initial={value as never} />);

  it("shows them at once, without asking again", async () => {
    auth.value = { ...auth.value, isAuthenticated: false, user: null };
    showWith(initial());
    expect(screen.getByRole("heading", { name: "Fresh Okra" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Vegetables" })).toBeInTheDocument();
    await act(async () => {});
    expect(api.listProducts).not.toHaveBeenCalled();
    expect(api.listCategories).not.toHaveBeenCalled();
  });

  it("asks for a wholesaler's own prices once it is known who they are, keeping the page in place", async () => {
    auth.value = { ...auth.value, isAuthenticated: false, user: null };
    const view = showWith(initial());
    api.listProducts.mockResolvedValue(page([product("Fresh Okra", "fresh-okra", { unit_price: "5000.00" })]));
    auth.value = { ...auth.value, isAuthenticated: true, getsBulkPricing: true };
    view.rerender(<AccountShop initial={initial() as never} />);
    expect(screen.queryByText("Loading the shop")).not.toBeInTheDocument();
    expect(await screen.findByText("₦5,000.00")).toBeInTheDocument();
  });

  it("asks as before when the address holds something else", async () => {
    nav.search = "search=rice";
    showWith(initial());
    expect(screen.queryByRole("heading", { name: "Fresh Okra" })).not.toBeInTheDocument();
    await waitFor(() => expect(api.listProducts).toHaveBeenCalledWith(expect.objectContaining({ search: "rice" })));
  });

  it("asks when a category is picked, and when the server had nothing to give", async () => {
    showWith(initial());
    await userEvent.click(screen.getByRole("button", { name: "Vegetables" }));
    await waitFor(() => expect(api.listProducts).toHaveBeenCalledWith(expect.objectContaining({ category: "vegetables" })));
  });

  it("falls back to asking when the server could not load them", async () => {
    showWith(null);
    expect(await screen.findByRole("heading", { name: "Brown Rice" })).toBeInTheDocument();
  });
});
