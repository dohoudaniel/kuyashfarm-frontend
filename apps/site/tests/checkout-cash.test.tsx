import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Cart, CheckoutQuote } from "@kuyash/api/types";

/**
 * Cash on delivery at checkout (A4 BIZ-5; owner, 27 December 2026): for
 * signed-in customers with a confirmed email, up to a largest order, two open
 * at a time. The API decides and says why; the page shows it before the button
 * is pressed.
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

const refusedFor = (reason: string) => ({ ...QUOTE, cash_on_delivery: { available: false, reason } });
const GUEST = "Sign in to pay cash on delivery, or pay online now.";
const TOO_MUCH = "Cash on delivery is for orders up to ₦50,000. Please pay for this one online.";

async function show() {
  render(<CheckoutClient delivery={null} />);
  await screen.findByRole("button", { name: /₦17,000\.00 with Paystack/ });
  await act(async () => {});
}
const cash = () => screen.getByRole("radio", { name: /Cash on delivery/ });

describe("cash on delivery at checkout", () => {
  it("can be chosen when the API allows it", async () => {
    api.getQuote.mockResolvedValue({ ...QUOTE, cash_on_delivery: { available: true, reason: "" } });
    await show();
    fireEvent.click(cash());
    expect(cash()).toBeChecked();
    expect(screen.getByRole("button", { name: "Place order, pay on delivery" })).toBeEnabled();
  });

  it("cannot be chosen otherwise, and says why", async () => {
    auth.value = { user: { email: "ada@example.com" }, isAuthenticated: true };
    api.getQuote.mockResolvedValue(refusedFor(TOO_MUCH));
    await show();
    expect(cash()).toBeDisabled();
    expect(cash()).toHaveAccessibleName(expect.stringContaining(TOO_MUCH));
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
  });

  it("offers a guest the way to sign in and come back", async () => {
    api.getQuote.mockResolvedValue(refusedFor(GUEST));
    await show();
    expect(cash()).toBeDisabled();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login?next=/checkout");
  });

  it("goes back to paying online when the order grows past the limit", async () => {
    api.getQuote.mockResolvedValue({ ...QUOTE, cash_on_delivery: { available: true, reason: "" } });
    await show();
    fireEvent.click(cash());

    api.getQuote.mockResolvedValue(refusedFor(TOO_MUCH));
    act(() => useCartStore.setState({ cart: { ...CART, updated_at: "2026-12-08T00:01:00Z" } }));

    expect(await screen.findByRole("button", { name: /with Paystack/ })).toBeInTheDocument();
    expect(cash()).not.toBeChecked();
    expect(screen.getByRole("radio", { name: /Pay online now/ })).toBeChecked();
  });

  it("asks for the total only once it is known who is asking", async () => {
    auth.value = { user: null, isAuthenticated: false, isLoading: true } as typeof auth.value;
    render(<CheckoutClient delivery={null} />);
    await act(async () => void (await new Promise((done) => setTimeout(done, 400))));
    expect(api.getQuote).not.toHaveBeenCalled();
  });
});
