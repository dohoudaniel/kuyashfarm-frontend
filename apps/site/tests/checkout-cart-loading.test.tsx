import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Cart } from "@kuyash/api/types";

/**
 * Checkout before the basket has loaded (P8-C-5).
 *
 * `cart?.items ?? []` read "not loaded yet" as empty, so opening /checkout
 * with something in the basket showed "Your cart is empty" and "Browse the
 * shop" for about a second, then the form.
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

const auth = vi.hoisted(() => ({
  value: { user: null, isAuthenticated: false } as {
    user: null | { email: string };
    isAuthenticated: boolean;
    isLoading?: boolean;
  },
}));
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

beforeEach(() => {
  vi.clearAllMocks();
  auth.value = { user: null, isAuthenticated: false };
  api.getStoreConfig.mockResolvedValue({ cod_enabled: true, free_shipping_threshold: "80000.00" });
  api.listStates.mockResolvedValue([{ name: "Lagos" }]);
  api.listAddresses.mockResolvedValue({ results: [] });
  api.getQuote.mockReturnValue(new Promise(() => {}));
});

describe("checkout before the basket loads (P8-C-5)", () => {
  it("does not call a basket empty before it knows whose it is (A4 AUTH-4)", async () => {
    // The API could not check the session, so the basket it gave is a guest's.
    auth.value = { user: null, isAuthenticated: false, isLoading: true };
    useCartStore.setState({
      cart: { ...CART, items: [], item_count: 0 },
      isLoading: false,
      error: null,
      load: async () => {},
    });
    render(<CheckoutClient delivery={null} />);
    await act(async () => {});

    expect(screen.queryByText("Your cart is empty")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(/loading your cart/i);
  });

  it("says it is loading, not that the basket is empty", async () => {
    useCartStore.setState({ cart: null, isLoading: true, error: null, load: () => new Promise(() => {}) });
    render(<CheckoutClient delivery={null} />);
    await act(async () => {});

    expect(screen.queryByText("Your cart is empty")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(/loading your cart/i);
  });

  it("does not say empty on the first paint either, before the load has started", () => {
    useCartStore.setState({ cart: null, isLoading: false, error: null, load: () => new Promise(() => {}) });
    render(<CheckoutClient delivery={null} />);

    expect(screen.queryByText("Your cart is empty")).toBeNull();
  });

  it("says the basket could not be loaded, and tries again", async () => {
    const load = vi.fn(async () => {});
    useCartStore.setState({ cart: null, isLoading: false, error: "Could not reach the server.", load });
    render(<CheckoutClient delivery={null} />);
    await act(async () => {});

    expect(screen.queryByText("Your cart is empty")).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent(/could not load your cart/i);
    load.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("still says empty once a loaded basket is empty", async () => {
    useCartStore.setState({ cart: { ...CART, items: [], item_count: 0 }, isLoading: false, error: null, load: async () => {} });
    render(<CheckoutClient delivery={null} />);
    await act(async () => {});

    expect(screen.getByText("Your cart is empty")).toBeInTheDocument();
  });
});
