import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";

/**
 * "Order these again" says what it did (P8-C-10).
 *
 * It refilled the basket on the server and showed nothing: no message, and
 * no error handling, so a refusal looked like a button that did nothing.
 */

const orders = { getOrder: vi.fn(), getGuestOrder: vi.fn(), startPayment: vi.fn(), cancelOrder: vi.fn(), reorder: vi.fn() };
vi.mock("@kuyash/api/orders", () =>
  Object.fromEntries(
    Object.keys(orders).map((name) => [
      name,
      (...a: unknown[]) => (orders as Record<string, (...x: unknown[]) => unknown>)[name]!(...a),
    ]),
  ),
);
vi.mock("@kuyash/api/guest-order", () => ({ guestEmailFor: () => undefined, rememberGuestOrder: vi.fn() }));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ isLoading: false, isAuthenticated: true }) }));
vi.mock("@/components/orders/BuyAgainButton", () => ({ BuyAgainButton: () => null }));

type Line = { product_slug: string; quantity: number };
const store = vi.hoisted(() => ({ cart: { items: [] as Line[] }, load: vi.fn(async () => {}) }));
vi.mock("@kuyash/site-kit/store/useCartStore", () => {
  const useCartStore = (select?: (state: unknown) => unknown) => (select ? select(store) : store);
  useCartStore.getState = () => store;
  return { useCartStore };
});

const OrderDetailClient = (await import("@/app/orders/[orderNumber]/OrderDetailClient")).default;

const ITEM = { unit_price: "1000.00", line_total: "3000.00", unit_snapshot: "each" };
const ORDER = {
  id: "o1",
  order_number: "KF-1001",
  status: "DELIVERED",
  payment_status: "PAID",
  payment_method: "COD",
  grand_total: "5000.00",
  currency: "NGN",
  item_count: 2,
  placed_at: "2026-12-07T09:00:00Z",
  email: "ada@example.com",
  subtotal: "5000.00",
  discount_total: "0.00",
  shipping_total: "0.00",
  tax_total: "0.00",
  shipping_address: { recipient_name: "Ada Obi", street: "1 Farm Road", city: "Lafia", state: "Nasarawa", phone: "0803" },
  customer_notes: "",
  is_cancellable: false,
  items: [
    { id: "i1", product_slug: "oranges", product_name_snapshot: "Oranges", quantity: 3, ...ITEM },
    { id: "i2", product_slug: "bananas", product_name_snapshot: "Bananas", quantity: 2, ...ITEM },
  ],
  status_events: [],
  shipments: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  store.cart = { items: [{ product_slug: "bananas", quantity: 1 }] };
  orders.getOrder.mockResolvedValue(ORDER);
});

async function orderAgain() {
  render(<OrderDetailClient orderNumber="KF-1001" />);
  await userEvent.click(await screen.findByRole("button", { name: "Order these again" }));
}

describe("Order these again (P8-C-10)", () => {
  it("says the items are in the basket, and refreshes the header's count", async () => {
    orders.reorder.mockResolvedValue({
      items: [
        { product_slug: "bananas", quantity: 3 },
        { product_slug: "oranges", quantity: 3 },
      ],
    });
    await orderAgain();

    expect(await screen.findByRole("status")).toHaveTextContent("Added to your cart.");
    expect(store.load).toHaveBeenCalled();
  });

  it("names what could not be added", async () => {
    // Oranges ran out: the server skipped them.
    orders.reorder.mockResolvedValue({ items: [{ product_slug: "bananas", quantity: 3 }] });
    await orderAgain();

    const message = await screen.findByRole("status");
    expect(message).toHaveTextContent(/Oranges/);
    expect(message).not.toHaveTextContent(/Bananas/);
  });

  it("says why when it is refused", async () => {
    orders.reorder.mockRejectedValue(new ApiError("You can only reorder your own orders.", 403));
    await orderAgain();

    expect(await screen.findByRole("alert")).toHaveTextContent("You can only reorder your own orders.");
    expect(screen.getByRole("button", { name: "Order these again" })).toBeEnabled();
  });
});
