import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * The product page (SH-6, Phase 7 step 2).
 *
 * Main block (name as the h1, Price with the unit, StockBadge, quantity and
 * "Add to cart", the full description), the buyer facts that are filled in,
 * a delivery block from `GET /delivery/`, related items (in stock first), the
 * sold-out state with the existing restock subscription, and the "Added to
 * cart" toast whose "View cart" opens the cart drawer.
 */

vi.mock("next/navigation", () => ({
  usePathname: () => "/shop/fish/catfish",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const auth = { isAuthenticated: false, getsBulkPricing: false };
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth }));

let resolveAdd: (ok: boolean) => void = () => {};
const add = vi.fn(() => new Promise<boolean>((resolve) => (resolveAdd = resolve)));
vi.mock("@kuyash/site-kit/store/useCartStore", () => ({
  useCartStore: (select: (s: unknown) => unknown) => select({ add, error: null }),
}));
vi.mock("@/lib/store/useWishlistStore", () => ({
  useWishlistStore: (select: (s: unknown) => unknown) =>
    select({ load: vi.fn(), toggle: vi.fn(), saved: new Set(), pending: new Set() }),
}));

const subscribeToRestock = vi.fn(async () => null);
vi.mock("@kuyash/api/catalogue", () => ({
  getProduct: vi.fn(),
  quoteProduct: vi.fn(() => new Promise(() => {})),
  subscribeToRestock: (...a: unknown[]) => subscribeToRestock(...(a as [])),
}));

// IntersectionObserver is not in jsdom; the sticky bar only needs it to exist.
class NoObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("IntersectionObserver", NoObserver);

const { ProductDetailClient } = await import("@/components/shop/ProductDetailClient");
const { DeliveryInfoBlock } = await import("@/components/shop/DeliveryInfoBlock");
const { RelatedProductsList } = await import("@/components/shop/RelatedProducts");
const { pickRelated } = await import("@/components/shop/related");
const { Toaster } = await import("@kuyash/ui/Toast");
const { useCartDrawer } = await import("@/lib/store/useCartDrawer");

function detail(overrides: Record<string, unknown> = {}) {
  return {
    id: "p1",
    sku: "FISH-01",
    name: "Catfish",
    slug: "catfish",
    category: "c1",
    category_name: "Fish",
    category_slug: "fish",
    description: "Live catfish from our ponds.",
    long_description: "Raised in clean water.\nCleaned on request.",
    unit: "per kg",
    base_price: "4500.00",
    unit_price: "4500.00",
    primary_image: null,
    available_stock: 12,
    stock_status: "IN_STOCK",
    has_bulk_pricing: false,
    images: [],
    bulk_tiers: [],
    low_stock_threshold: 3,
    origin: "Our ponds, Uke Karu",
    size: "",
    freshness: "",
    storage: "Refrigerate; use within 3 days",
    ...overrides,
  } as never;
}

function card(slug: string, stock: number) {
  return {
    id: slug,
    sku: slug,
    name: slug[0]!.toUpperCase() + slug.slice(1),
    slug,
    category: "c1",
    category_name: "Fish",
    category_slug: "fish",
    description: "",
    unit: "per kg",
    base_price: "1000.00",
    unit_price: "1000.00",
    primary_image: null,
    available_stock: stock,
    stock_status: stock > 0 ? "IN_STOCK" : "OUT_OF_STOCK",
    has_bulk_pricing: false,
  } as const;
}

beforeEach(() => {
  auth.isAuthenticated = false;
  add.mockClear();
  subscribeToRestock.mockClear();
  useCartDrawer.setState({ isOpen: false });
});

describe("product main block", () => {
  it("shows the name as the only h1, the price with its unit, stock and the full description", () => {
    render(<ProductDetailClient initialProduct={detail()} categorySlug="fish" />);
    const h1s = screen.getAllByRole("heading", { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent("Catfish");
    expect(screen.getAllByText("₦4,500.00").length).toBeGreaterThan(0);
    expect(screen.getAllByText("per kg").length).toBeGreaterThan(0);
    expect(screen.getByText("In stock")).toBeInTheDocument();
    expect(screen.getByText("Live catfish from our ponds.")).toBeInTheDocument();
    expect(screen.getByText(/Raised in clean water/)).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: /quantity/i })).toHaveValue(1);
  });

  it("words a bulk price as a quantity, then the price per unit (P8-D-4)", () => {
    // "10+ per bunch" read as a unit called "per bunch"; the unit is already
    // worded ("per kg"), so it follows the price.
    render(
      <ProductDetailClient
        initialProduct={detail({
          has_bulk_pricing: true,
          bulk_tiers: [{ min_quantity: 10, price_per_unit: "4000.00", saving_per_unit: "500.00" }],
        })}
        categorySlug="fish"
      />,
    );
    const line = screen.getByText(/10 or more/).closest("li")!;
    expect(line).toHaveTextContent("10 or more: ₦4,000.00 per kg (save ₦500.00 each)");
    expect(line).not.toHaveTextContent("10+");
  });

  it("lists only the buyer facts that are filled in", () => {
    render(<ProductDetailClient initialProduct={detail()} categorySlug="fish" />);
    const facts = screen.getByRole("list", { name: /about this product/i });
    expect(within(facts).getByText("Origin")).toBeInTheDocument();
    expect(within(facts).getByText("Our ponds, Uke Karu")).toBeInTheDocument();
    expect(within(facts).getByText("Storage")).toBeInTheDocument();
    expect(within(facts).queryByText("Size")).toBeNull();
    expect(within(facts).queryByText("Freshness")).toBeNull();
  });

  it("has no facts list when none is filled in", () => {
    render(<ProductDetailClient initialProduct={detail({ origin: "", storage: "" })} categorySlug="fish" />);
    expect(screen.queryByRole("list", { name: /about this product/i })).toBeNull();
  });
});

describe("adding to the cart", () => {
  it("shows the button's state, then an 'Added to cart' toast whose 'View cart' opens the drawer", async () => {
    render(
      <>
        <Toaster />
        <ProductDetailClient initialProduct={detail()} categorySlug="fish" />
      </>,
    );
    fireEvent.change(screen.getByRole("spinbutton", { name: /quantity/i }), { target: { value: "3" } });
    const button = screen.getByRole("button", { name: /add to cart/i });
    fireEvent.click(button);
    expect(add).toHaveBeenCalledWith("catfish", 3);
    expect(button).toHaveAttribute("aria-busy", "true");

    await act(async () => resolveAdd(true));

    const toast = await screen.findByText("Added to cart", { selector: "[data-toast] p" });
    fireEvent.click(within(toast.closest("[data-toast]") as HTMLElement).getByRole("button", { name: "View cart" }));
    expect(useCartDrawer.getState().isOpen).toBe(true);
  });

  it("raises no toast when the cart refuses", async () => {
    render(
      <>
        <Toaster />
        <ProductDetailClient initialProduct={detail()} categorySlug="fish" />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: /add to cart/i }));
    await act(async () => resolveAdd(false));
    expect(document.querySelector("[data-toast]")).toBeNull();
  });
});

describe("choosing a quantity (A4 UX-3)", () => {
  const box = () => screen.getByRole("spinbutton", { name: /quantity/i });
  const show = (stock = 40) =>
    render(<ProductDetailClient initialProduct={detail({ available_stock: stock })} categorySlug="fish" />);
  const addToCart = () => fireEvent.click(screen.getByRole("button", { name: /add to cart/i }));

  it("can be cleared and typed again: 5 is 5, not 15", async () => {
    const user = userEvent.setup();
    show();
    await user.click(box());
    await user.keyboard("{Backspace}");
    expect(box()).toHaveValue(null);
    await user.keyboard("5");
    expect(box()).toHaveValue(5);
    addToCart();
    expect(add).toHaveBeenLastCalledWith("catfish", 5);
  });

  it("replaces the number when somebody taps the box and types", async () => {
    const user = userEvent.setup();
    show();
    await user.click(box());
    await user.keyboard("24");
    expect(box()).toHaveValue(24);
  });

  it("puts a box left empty, or at nought, back to one", async () => {
    const user = userEvent.setup();
    show();
    for (const typed of ["{Backspace}", "0"]) {
      await user.click(box());
      await user.keyboard(typed);
      await user.tab();
      expect(box()).toHaveValue(1);
    }
  });

  it("never asks for more than there is, and says so", async () => {
    const user = userEvent.setup();
    show(12);
    await user.click(box());
    await user.keyboard("500");
    expect(screen.getByText("We have 12 in stock.")).toBeInTheDocument();
    addToCart();
    expect(add).toHaveBeenLastCalledWith("catfish", 12);
    await user.tab();
    expect(box()).toHaveValue(12);
  });

  it("has buttons for one more and one fewer, as the cart has", async () => {
    const user = userEvent.setup();
    show(3);
    const more = screen.getByRole("button", { name: "Increase quantity" });
    const fewer = screen.getByRole("button", { name: "Decrease quantity" });
    expect(fewer).toBeDisabled();
    await user.click(more);
    await user.click(more);
    expect(box()).toHaveValue(3);
    expect(more).toBeDisabled();
    await user.click(fewer);
    expect(box()).toHaveValue(2);
  });
});

describe("sold out", () => {
  const soldOut = () => detail({ available_stock: 0, stock_status: "OUT_OF_STOCK" });

  it("says 'Sold out' and disables the add button", () => {
    render(<ProductDetailClient initialProduct={soldOut()} categorySlug="fish" />);
    expect(screen.getByText("Sold out")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add to cart/i })).toBeDisabled();
  });

  it("subscribes a signed-in customer to the restock alert", async () => {
    auth.isAuthenticated = true;
    render(<ProductDetailClient initialProduct={soldOut()} categorySlug="fish" />);
    fireEvent.click(screen.getByRole("button", { name: /notify me when it's back/i }));
    await waitFor(() => expect(subscribeToRestock).toHaveBeenCalledWith("catfish"));
    expect(await screen.findByText("We'll tell you")).toBeInTheDocument();
  });

  it("sends a signed-out visitor to sign in first, and back", () => {
    render(<ProductDetailClient initialProduct={soldOut()} categorySlug="fish" />);
    expect(screen.getByRole("link", { name: /notify me when it's back/i })).toHaveAttribute(
      "href",
      `/login?next=${encodeURIComponent("/shop/fish/catfish")}`,
    );
  });
});

describe("related items", () => {
  const all = [card("catfish", 4), card("tilapia", 0), card("croaker", 2), card("mackerel", 0), card("prawns", 9), card("snail", 1), card("crab", 3)];

  it("picks up to four from the category, in stock first, never the product itself", () => {
    expect(pickRelated(all, "catfish", false).map((p) => p.slug)).toEqual(["croaker", "prawns", "snail", "crab"]);
    expect(pickRelated(all.slice(0, 4), "catfish", false).map((p) => p.slug)).toEqual(["croaker", "tilapia", "mackerel"]);
  });

  it("suggests only items in stock when the product is sold out", () => {
    expect(pickRelated(all.slice(0, 4), "catfish", true).map((p) => p.slug)).toEqual(["croaker"]);
  });

  it("titles the section for a sold-out product and renders cards with their own actions", () => {
    render(<RelatedProductsList products={[card("croaker", 2)]} categoryName="Fish" soldOut />);
    expect(screen.getByRole("heading", { level: 2, name: /similar items in stock/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Croaker" })).toHaveAttribute("href", "/shop/fish/croaker");
    expect(screen.getByRole("button", { name: "Add Croaker to cart" })).toBeInTheDocument();
  });

  it("renders nothing when there is nothing to suggest", () => {
    const { container } = render(<RelatedProductsList products={[]} categoryName="Fish" soldOut={false} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("delivery block", () => {
  const info = {
    areas: [
      { name: "Abuja", state: "FCT", flat_rate: "1500.00", free_threshold: "20000.00" },
      { name: "Nasarawa", state: "Nasarawa", flat_rate: "2500.00", free_threshold: "20000.00" },
    ],
    everywhere_else: { name: "Rest of Nigeria", state: "", flat_rate: "5000.00", free_threshold: "0.00" },
    free_shipping_threshold: "20000.00",
    delivery_days: "Tuesdays and Fridays, 9am to 5pm",
  };

  it("shows the delivery days, the free-delivery threshold and the areas with their rates", () => {
    render(<DeliveryInfoBlock info={info} />);
    expect(screen.getByRole("heading", { name: "Delivery" })).toBeInTheDocument();
    expect(screen.getByText("Tuesdays and Fridays, 9am to 5pm")).toBeInTheDocument();
    expect(screen.getByText(/free delivery on orders of ₦20,000.00 or more/i)).toBeInTheDocument();
    expect(screen.getByText(/delivery areas and rates/i)).toBeInTheDocument();
    const areas = screen.getByRole("list", { name: /delivery areas/i });
    expect(within(areas).getByText(/Abuja/)).toBeInTheDocument();
    expect(within(areas).getByText("₦1,500.00")).toBeInTheDocument();
    expect(within(areas).getByText(/everywhere else/i)).toBeInTheDocument();
    expect(within(areas).getByText("₦5,000.00")).toBeInTheDocument();
  });

  it("invents nothing: no data, no block; unset parts are left out", () => {
    const { container, rerender } = render(<DeliveryInfoBlock info={null} />);
    expect(container).toBeEmptyDOMElement();

    rerender(<DeliveryInfoBlock info={{ areas: [], everywhere_else: null, free_shipping_threshold: "0.00", delivery_days: "" }} />);
    expect(container).toBeEmptyDOMElement();

    rerender(<DeliveryInfoBlock info={{ ...info, delivery_days: "", free_shipping_threshold: "0.00" }} />);
    expect(screen.queryByText(/free delivery on orders/i)).toBeNull();
    expect(screen.getByText(/delivery areas and rates/i)).toBeInTheDocument();
  });
});
