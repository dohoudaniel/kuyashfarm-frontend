import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * A guest's order page (local testing, 7 December 2026).
 *
 * 1. The "Track your order" link in a guest's confirmation email opens
 *    /orders/{number} in a new tab: no session, and the email remembered at
 *    checkout lives in the old tab's sessionStorage. The API answers 403 and
 *    the page said "This order belongs to another account. Sign in…" to
 *    somebody who has no account, with no way to give the email.
 * 2. Guests were offered "Cancel order" and "Order these again". Both call
 *    endpoints that need a session (401 for a guest). "Buy these again" only
 *    fills the basket, which guests have, so it stays.
 */

const auth = { isLoading: false, isAuthenticated: false };
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth }));

const orders = {
  getOrder: vi.fn(),
  getGuestOrder: vi.fn(),
  startPayment: vi.fn(),
  cancelOrder: vi.fn(),
  reorder: vi.fn(),
};
vi.mock("@kuyash/api/orders", () =>
  Object.fromEntries(
    Object.keys(orders).map((name) => [
      name,
      (...a: unknown[]) => (orders as Record<string, (...x: unknown[]) => unknown>)[name]!(...a),
    ]),
  ),
);

const guest = { email: undefined as string | undefined, remember: vi.fn() };
vi.mock("@kuyash/api/guest-order", () => ({
  guestEmailFor: () => guest.email,
  rememberGuestOrder: (...a: unknown[]) => guest.remember(...a),
}));
vi.mock("@kuyash/site-kit/store/useCartStore", () => ({ useCartStore: () => vi.fn() }));
vi.mock("@/components/orders/BuyAgainButton", () => ({
  BuyAgainButton: () => <button type="button">Buy these again</button>,
}));

const { ApiError } = await import("@kuyash/api/client");
const OrderDetailClient = (await import("@/app/orders/[orderNumber]/OrderDetailClient")).default;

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

const FORBIDDEN = new ApiError("Sign in, or supply the email the order was placed with.", 403);

beforeEach(() => {
  vi.clearAllMocks();
  auth.isLoading = false;
  auth.isAuthenticated = false;
  guest.email = undefined;
});

describe("a guest opening the order link from their email", () => {
  it("asks for the order's email instead of telling them to sign in", async () => {
    orders.getOrder.mockRejectedValue(FORBIDDEN);
    orders.getGuestOrder.mockResolvedValue(ORDER);

    render(<OrderDetailClient orderNumber="KF-1001" />);

    const box = await screen.findByLabelText(/email you ordered with/i);
    expect(screen.queryByText(/belongs to another account/i)).not.toBeInTheDocument();

    await userEvent.type(box, "Ada@Example.com ");
    await userEvent.click(screen.getByRole("button", { name: /show my order/i }));

    expect(await screen.findByText("KF-1001")).toBeInTheDocument();
    expect(orders.getGuestOrder).toHaveBeenCalledWith("KF-1001", "ada@example.com");
    // Remembered for this tab, so paying from here works too.
    expect(guest.remember).toHaveBeenCalledWith("KF-1001", "ada@example.com");
  });

  it("says so when the email does not match, and lets them try again", async () => {
    orders.getOrder.mockRejectedValue(FORBIDDEN);
    orders.getGuestOrder.mockRejectedValue(FORBIDDEN);

    render(<OrderDetailClient orderNumber="KF-1001" />);

    await userEvent.type(await screen.findByLabelText(/email you ordered with/i), "wrong@example.com");
    await userEvent.click(screen.getByRole("button", { name: /show my order/i }));

    expect(await screen.findByText(/no order KF-1001 placed with that email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email you ordered with/i)).toBeInTheDocument();
  });

  it("still tells a signed-in customer the order is not theirs", async () => {
    auth.isAuthenticated = true;
    orders.getOrder.mockRejectedValue(FORBIDDEN);

    render(<OrderDetailClient orderNumber="KF-1001" />);

    expect(await screen.findByText(/belongs to another account/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/email you ordered with/i)).not.toBeInTheDocument();
  });
});

describe("what a guest is offered on their order", () => {
  it("offers no actions that need an account", async () => {
    guest.email = "ada@example.com";
    orders.getGuestOrder.mockResolvedValue(ORDER);

    render(<OrderDetailClient orderNumber="KF-1001" />);

    expect(await screen.findByText("KF-1001")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel order" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /order these again/i })).not.toBeInTheDocument();
    // This one fills the basket, which a guest has, so it stays.
    expect(screen.getByRole("button", { name: /buy these again/i })).toBeInTheDocument();
  });

  it("still offers them to the signed-in owner", async () => {
    auth.isAuthenticated = true;
    orders.getOrder.mockResolvedValue(ORDER);

    render(<OrderDetailClient orderNumber="KF-1001" />);

    expect(await screen.findByRole("button", { name: "Cancel order" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /order these again/i })).toBeInTheDocument();
  });

  it("offers the signed-in owner one way to fill the cart, not two", async () => {
    // Both buttons stood side by side (owner, 26 December 2026: keep this one).
    auth.isAuthenticated = true;
    orders.getOrder.mockResolvedValue(ORDER);

    render(<OrderDetailClient orderNumber="KF-1001" />);

    expect(await screen.findByRole("button", { name: /order these again/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /buy these again/i })).not.toBeInTheDocument();
  });
});
