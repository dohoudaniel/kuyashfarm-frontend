import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Cart, CheckoutQuote, DeliveryInfo } from "@kuyash/api/types";

/**
 * The checkout page (Phase 7 step 2, SH-8; audit D-26 and §4 "cart and
 * checkout"): a step indicator for the steps the form has, when and where
 * the farm delivers before the form, thumbnails in the summary, no VAT line
 * at 0 %, and one `main` and one `h1`. What it sends is pinned separately, in
 * `checkout-request.test.tsx`.
 */

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/checkout" }));

const api = vi.hoisted(() => ({
  getQuote: vi.fn(),
  getStoreConfig: vi.fn(),
  placeOrder: vi.fn(),
  startPayment: vi.fn(),
  rememberGuestOrder: vi.fn(),
  listStates: vi.fn(),
  listAddresses: vi.fn(),
}));
vi.mock("@kuyash/api/cart", () => ({
  getQuote: (...a: unknown[]) => api.getQuote(...a),
  getStoreConfig: () => api.getStoreConfig(),
  placeOrder: (...a: unknown[]) => api.placeOrder(...a),
}));
vi.mock("@kuyash/api/orders", () => ({ startPayment: (...a: unknown[]) => api.startPayment(...a) }));
vi.mock("@kuyash/api/guest-order", () => ({ rememberGuestOrder: (...a: unknown[]) => api.rememberGuestOrder(...a) }));
vi.mock("@kuyash/api/applications", () => ({ listStates: () => api.listStates() }));
vi.mock("@kuyash/api/auth", () => ({ listAddresses: () => api.listAddresses() }));
vi.mock("@kuyash/api/uuid", () => ({ randomUUID: () => "key-1" }));

const auth = vi.hoisted(() => ({ value: { user: null as null | { email: string }, isAuthenticated: false } }));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth.value }));

const { useCartStore } = await import("@kuyash/site-kit/store/useCartStore");
const CheckoutClient = (await import("@/app/checkout/CheckoutClient")).default;

const CART: Cart = {
  id: "c1",
  item_count: 2,
  subtotal: "15000.00",
  updated_at: "2026-12-08T00:00:00Z",
  items: [
    {
      id: "i1",
      product_slug: "tomatoes",
      product_name: "Tomatoes",
      image: "https://api.example.invalid/media/tomatoes.jpg",
      unit: "per basket",
      quantity: 2,
      unit_price: "7500.00",
      line_total: "15000.00",
      available_stock: 5,
    },
  ],
};

const QUOTE: CheckoutQuote = {
  lines: [
    {
      product_slug: "tomatoes",
      product_name: "Tomatoes",
      quantity: 2,
      unit_price: "7500.00",
      line_total: "15000.00",
      retail_unit_price: "7500.00",
    },
  ],
  subtotal: "15000.00",
  discount_total: "0.00",
  shipping_total: "2000.00",
  tax_total: "0.00",
  tax_rate: "0.0000",
  grand_total: "17000.00",
  currency: "NGN",
  free_shipping_threshold: "80000.00",
  amount_to_free_shipping: "65000.00",
  delivers: true,
};

function fill(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.value = { user: null, isAuthenticated: false };
  useCartStore.setState({ cart: CART, isLoading: false, error: null, load: async () => {} });
  api.getQuote.mockResolvedValue(QUOTE);
  api.getStoreConfig.mockResolvedValue({ cod_enabled: true, free_shipping_threshold: "80000.00" });
  api.listStates.mockResolvedValue([{ name: "Lagos" }, { name: "Nasarawa" }]);
  api.listAddresses.mockResolvedValue({ results: [] });
  api.placeOrder.mockResolvedValue({ order_number: "KF-1" });
  api.startPayment.mockResolvedValue({ authorization_url: "https://checkout.paystack.com/x" });
});

const DELIVERY: DeliveryInfo = {
  areas: [
    { name: "Nasarawa", state: "Nasarawa", flat_rate: "1500.00", free_threshold: "50000.00" },
    { name: "FCT", state: "FCT", flat_rate: "3000.00", free_threshold: "80000.00" },
  ],
  everywhere_else: { name: "Nationwide", state: "", flat_rate: "6000.00", free_threshold: "80000.00" },
  free_shipping_threshold: "80000.00",
  delivery_days: "Tuesdays and Fridays, 9am to 5pm",
};

async function show(delivery: DeliveryInfo | null = DELIVERY) {
  const view = render(<CheckoutClient delivery={delivery} />);
  await screen.findByRole("heading", { name: "Order summary" });
  await act(async () => {});
  return view;
}

describe("the checkout page", () => {
  it("has one main and one h1, and calls it a cart", async () => {
    const { container } = await show();
    expect(container.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(container.textContent).not.toMatch(/basket(?! of)/i);
  });

  it("shows the steps the form has, starting at delivery", async () => {
    await show();
    const steps = screen.getByRole("navigation", { name: /checkout steps/i });
    const items = within(steps).getAllByRole("listitem");
    expect(items.map((item) => item.textContent?.replace(/^\d+/, "").trim())).toEqual([
      "Delivery details",
      "Payment",
      "Review and place order",
    ]);
    expect(within(steps).getByRole("link", { name: /delivery details/i })).toHaveAttribute("aria-current", "step");
  });

  it("moves the current step on once the delivery details are filled in", async () => {
    await show();
    fill(/^Recipient name/, "Adaeze Okonkwo");
    fill(/^Email/, "ada@example.com");
    fill(/^Street address/, "14 Ikorodu Road");
    fill(/^City/, "Lagos");
    fill(/^State/, "Lagos");
    fill(/^Phone/, "08031234567");

    const steps = screen.getByRole("navigation", { name: /checkout steps/i });
    expect(within(steps).getByRole("link", { name: /delivery details/i })).not.toHaveAttribute("aria-current");
    expect(within(steps).getByRole("link", { name: /review/i })).toHaveAttribute("aria-current", "step");
  });

  it("says when and where the farm delivers, before the form", async () => {
    await show();
    const section = screen.getByRole("region", { name: /when and where we deliver/i });
    expect(within(section).getByText("Tuesdays and Fridays, 9am to 5pm")).toBeInTheDocument();
    expect(within(section).getByText("Nasarawa")).toBeInTheDocument();
    expect(within(section).getByText("₦1,500.00")).toBeInTheDocument();
    expect(within(section).getByText(/everywhere else/i)).toBeInTheDocument();
    expect(within(section).getByText("₦6,000.00")).toBeInTheDocument();

    // Before the form: the section precedes the first field.
    const name = screen.getByLabelText(/^Recipient name/);
    expect(section.compareDocumentPosition(name) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("invents nothing when the delivery information is missing", async () => {
    await show(null);
    expect(screen.queryByRole("region", { name: /when and where we deliver/i })).toBeNull();
  });

  it("invents nothing when the farm has set no areas or days", async () => {
    await show({ areas: [], everywhere_else: null, free_shipping_threshold: "80000.00", delivery_days: "" });
    expect(screen.queryByRole("region", { name: /when and where we deliver/i })).toBeNull();
  });

  it("falls back to the store's delivery days when the delivery list is unavailable", async () => {
    api.getStoreConfig.mockResolvedValue({ cod_enabled: true, delivery_days: "Saturdays" });
    await show(null);
    const section = screen.getByRole("region", { name: /when and where we deliver/i });
    expect(within(section).getByText("Saturdays")).toBeInTheDocument();
  });

  it("shows a photo of each item in the summary", async () => {
    await show();
    const summary = screen.getByRole("complementary", { name: "Order summary" });
    await waitFor(() => expect(within(summary).getByText("Tomatoes")).toBeInTheDocument(), { timeout: 3000 });
    const img = summary.querySelector("img");
    expect(img).not.toBeNull();
    expect(decodeURIComponent(img!.getAttribute("src") ?? "")).toContain("tomatoes.jpg");
  });

  it("hides a VAT line at 0 % (D-26)", async () => {
    await show();
    const summary = screen.getByRole("complementary", { name: "Order summary" });
    await waitFor(() => expect(within(summary).getByText("Subtotal")).toBeInTheDocument(), { timeout: 3000 });
    expect(within(summary).queryByText(/VAT/)).toBeNull();
  });

  it("shows VAT when it is charged", async () => {
    api.getQuote.mockResolvedValue({ ...QUOTE, tax_rate: "0.0750", tax_total: "1125.00" });
    await show();
    const summary = screen.getByRole("complementary", { name: "Order summary" });
    expect(await within(summary).findByText(/VAT \(7\.5%\)/, {}, { timeout: 3000 })).toBeInTheDocument();
  });

  it("offers a next step when the cart is empty", async () => {
    useCartStore.setState({ cart: { ...CART, items: [], item_count: 0 } });
    render(<CheckoutClient delivery={DELIVERY} />);
    expect(screen.getByRole("heading", { level: 1, name: "Your cart is empty" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse the shop" })).toHaveAttribute("href", "/categories");
    expect(screen.queryByRole("button", { name: "Place order" })).toBeNull();
  });
});
