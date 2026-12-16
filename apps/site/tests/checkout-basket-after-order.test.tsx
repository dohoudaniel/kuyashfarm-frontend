import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@kuyash/api/client";
import type { Cart } from "@kuyash/api/types";

/**
 * The basket after an order is placed (P8-C-2).
 *
 * Placing an order empties the basket on the server. The page used to leave
 * the cart store as it was, so the header still counted the items until a
 * reload, after a cash order and after a card start that failed.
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

// Untyped on purpose: P8-C-1 adds `delivers` to CheckoutQuote, and this file
// must type-check with and without it.
const QUOTE = {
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

async function fillForm() {
  render(<CheckoutClient delivery={null} />);
  await screen.findByRole("heading", { name: "Your order" });
  await act(async () => {});

  fill(/^Recipient name/, "Adaeze Okonkwo");
  if (!auth.value.isAuthenticated) fill(/^Email/, "ada@example.com");
  fill(/^Street address/, "14 Ikorodu Road");
  fill(/^City/, "Lagos");
  fill(/^State/, "Lagos");
  fill(/^Phone/, "08031234567");
  fireEvent.click(screen.getByLabelText(/I accept the/));
  // The quote is debounced by 300 ms; the submit button waits for it.
  await waitFor(() => expect(screen.getByRole("button", { name: /Place order|with Paystack/ })).toBeEnabled(), {
    timeout: 3000,
  });
}

/** The server's basket once an order took everything in it; before that, as it was. */
const EMPTIED: Cart = { ...CART, item_count: 0, subtotal: "0.00", items: [], updated_at: "2026-12-08T00:05:00Z" };

const load = vi.fn(async () => {
  if (api.placeOrder.mock.calls.length > 0) useCartStore.setState({ cart: EMPTIED });
});

beforeEach(() => {
  vi.clearAllMocks();
  auth.value = { user: null, isAuthenticated: false };
  useCartStore.setState({ cart: CART, isLoading: false, error: null, load });
  api.getQuote.mockResolvedValue(QUOTE);
  api.getStoreConfig.mockResolvedValue({ cod_enabled: true, free_shipping_threshold: "80000.00" });
  api.listStates.mockResolvedValue([{ name: "Lagos" }, { name: "Nasarawa" }]);
  api.listAddresses.mockResolvedValue({ results: [] });
  api.placeOrder.mockResolvedValue({ order_number: "KF-1" });
});

describe("the basket after an order (P8-C-2)", () => {
  it("is fetched again after a cash-on-delivery order, before the order page opens", async () => {
    await fillForm();
    load.mockClear();
    fireEvent.click(screen.getByRole("radio", { name: /Cash on delivery/ }));
    fireEvent.click(screen.getByRole("button", { name: "Place order, pay on delivery" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/orders/KF-1?placed=1"));
    expect(load).toHaveBeenCalledTimes(1);
    expect(load.mock.invocationCallOrder[0]).toBeLessThan(push.mock.invocationCallOrder[0]!);
    // The emptied basket does not flash "Your cart is empty" on the way out.
    expect(screen.queryByText("Your cart is empty")).toBeNull();
  });

  it("is fetched again after a card start fails, and the form stays to pay another way", async () => {
    api.startPayment.mockRejectedValue(new ApiError("Card payment is not available right now.", 503));
    await fillForm();
    load.mockClear();
    api.getQuote.mockClear();
    fireEvent.click(screen.getByRole("button", { name: /with Paystack/ }));

    await screen.findByText(/Card payment is not available right now/);
    expect(load).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Your cart is empty")).toBeNull();
    // The placed order's totals stand; the emptied basket is not quoted.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
    });
    expect(api.getQuote).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /with Paystack|Place order/ })).toBeEnabled();
  });
});
