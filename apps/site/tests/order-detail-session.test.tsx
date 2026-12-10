import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/**
 * Opening an order page fresh (the link in the order email, a reload) while
 * signed in shows the order (Phase 5, found by the journey e2e).
 *
 * The access token lives in memory, so a fresh page load is anonymous until
 * the session is restored from the refresh cookie. The order page asked for
 * the order at once; anonymously the API answers 403 (an order is only shown
 * to its owner, or to a guest who gives its email), which is not a 401, so
 * nothing refreshed, and a signed-in customer was told "This order belongs
 * to another account". The orders list and the booking page already waited
 * for the session check; now the order page and its receipt (opened in a new
 * tab, so always a fresh load) do too.
 */

const auth = { isLoading: true, isAuthenticated: false };
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth }));

const orders = { getOrder: vi.fn(), getGuestOrder: vi.fn(), startPayment: vi.fn(), cancelOrder: vi.fn(), reorder: vi.fn() };
vi.mock("@kuyash/api/orders", () =>
  Object.fromEntries(
    Object.keys(orders).map((name) => [
      name,
      (...a: unknown[]) => (orders as Record<string, (...x: unknown[]) => unknown>)[name]!(...a),
    ]),
  ),
);
vi.mock("@kuyash/api/guest-order", () => ({ guestEmailFor: () => undefined }));
vi.mock("@kuyash/site-kit/store/useCartStore", () => ({ useCartStore: () => vi.fn() }));
vi.mock("@/components/orders/BuyAgainButton", () => ({ BuyAgainButton: () => null }));
vi.mock("@kuyash/api/cart", () => ({ getStoreConfig: () => Promise.reject(new Error("not needed")) }));

const OrderDetailClient = (await import("@/app/orders/[orderNumber]/OrderDetailClient")).default;
const ReceiptClient = (await import("@/app/orders/[orderNumber]/receipt/ReceiptClient")).default;

const ORDER = {
  id: "o1",
  order_number: "KF-1001",
  status: "CONFIRMED",
  payment_status: "UNPAID",
  grand_total: "12500.00",
  currency: "NGN",
  item_count: 1,
  placed_at: "2026-12-07T09:00:00Z",
  email: "ada@example.com",
  subtotal: "12500.00",
  discount_total: "0.00",
  shipping_total: "0.00",
  tax_total: "0.00",
  shipping_address: { full_name: "Ada Obi", phone: "", line1: "", line2: "", city: "", state: "", postal_code: "", country: "NG" },
  billing_address: { full_name: "Ada Obi", phone: "", line1: "", line2: "", city: "", state: "", postal_code: "", country: "NG" },
  customer_notes: "",
  is_cancellable: true,
  items: [],
  status_events: [],
  shipments: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  auth.isLoading = true;
  auth.isAuthenticated = false;
});

describe("a fresh load of an order page while signed in", () => {
  it("waits for the session before asking for the order", async () => {
    orders.getOrder.mockResolvedValue(ORDER);
    const view = render(<OrderDetailClient orderNumber="KF-1001" />);
    expect(orders.getOrder).not.toHaveBeenCalled();

    auth.isLoading = false;
    auth.isAuthenticated = true;
    view.rerender(<OrderDetailClient orderNumber="KF-1001" />);

    expect(await screen.findByRole("button", { name: "Cancel order" })).toBeInTheDocument();
    expect(orders.getOrder).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/belongs to another account/i)).not.toBeInTheDocument();
  });

  it("still asks once the check ends signed out (a guest's own order)", async () => {
    auth.isLoading = false;
    orders.getOrder.mockResolvedValue(ORDER);
    render(<OrderDetailClient orderNumber="KF-1001" />);

    // The order is fetched and shown. (A signed-out viewer is not offered
    // "Cancel order", which needs an account: order-detail-guest.test.tsx.)
    expect(await screen.findByRole("heading", { name: "KF-1001" })).toBeInTheDocument();
    expect(orders.getOrder).toHaveBeenCalledTimes(1);
  });
});

describe("a fresh load of a receipt while signed in", () => {
  it("waits for the session before asking for the order", async () => {
    orders.getOrder.mockResolvedValue(ORDER);
    const view = render(<ReceiptClient orderNumber="KF-1001" />);
    expect(orders.getOrder).not.toHaveBeenCalled();

    auth.isLoading = false;
    auth.isAuthenticated = true;
    view.rerender(<ReceiptClient orderNumber="KF-1001" />);

    expect(await screen.findAllByText(/KF-1001/)).not.toHaveLength(0);
    expect(orders.getOrder).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/belongs to another account/i)).not.toBeInTheDocument();
  });
});
