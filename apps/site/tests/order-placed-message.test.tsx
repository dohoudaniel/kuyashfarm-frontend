import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/**
 * The order page straight after checkout (P8-C-3).
 *
 * A cash-on-delivery order goes from checkout to `/orders/<number>?placed=1`.
 * Nothing read `placed`, so the page was the plain order page: nothing
 * thanked the customer, said a confirmation was emailed, or said what happens
 * next.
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
vi.mock("@kuyash/api/guest-order", () => ({ guestEmailFor: () => "ada@example.com", rememberGuestOrder: vi.fn() }));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ isLoading: false, isAuthenticated: false }) }));
vi.mock("@kuyash/site-kit/store/useCartStore", () => ({ useCartStore: () => vi.fn() }));
vi.mock("@/components/orders/BuyAgainButton", () => ({ BuyAgainButton: () => null }));

const OrderDetailClient = (await import("@/app/orders/[orderNumber]/OrderDetailClient")).default;
const OrderDetailPage = (await import("@/app/orders/[orderNumber]/page")).default;

const ORDER = {
  id: "o1",
  order_number: "KF-1001",
  status: "CONFIRMED",
  payment_status: "UNPAID",
  payment_method: "COD",
  grand_total: "12500.00",
  currency: "NGN",
  item_count: 1,
  placed_at: "2026-12-07T09:00:00Z",
  email: "ada@example.com",
  subtotal: "12500.00",
  discount_total: "0.00",
  shipping_total: "0.00",
  tax_total: "0.00",
  shipping_address: {
    recipient_name: "Ada Obi",
    street: "1 Farm Road",
    city: "Lafia",
    state: "Nasarawa",
    postal_code: "",
    country: "NG",
    phone: "08031234567",
  },
  customer_notes: "",
  is_cancellable: false,
  items: [],
  status_events: [],
  shipments: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  orders.getGuestOrder.mockResolvedValue(ORDER);
});

describe("the order page after checkout (P8-C-3)", () => {
  it("passes ?placed=1 on to the page", async () => {
    const element = await OrderDetailPage({
      params: Promise.resolve({ orderNumber: "KF-1001" }),
      searchParams: Promise.resolve({ placed: "1" }),
    });
    expect(element.props).toEqual({ orderNumber: "KF-1001", placed: true });
  });

  it("is not 'placed' without it", async () => {
    const element = await OrderDetailPage({
      params: Promise.resolve({ orderNumber: "KF-1001" }),
      searchParams: Promise.resolve({}),
    });
    expect(element.props).toEqual({ orderNumber: "KF-1001", placed: false });
  });

  it("thanks the customer, names the email the confirmation went to, and says what happens next", async () => {
    render(<OrderDetailClient orderNumber="KF-1001" placed />);

    const message = await screen.findByRole("status", { name: /order is placed/i });
    expect(message).toHaveTextContent(/thank you/i);
    expect(message).toHaveTextContent("ada@example.com");
    expect(message).toHaveTextContent(/when it leaves the farm/i);
  });

  it("says nothing of the kind on a later visit", async () => {
    render(<OrderDetailClient orderNumber="KF-1001" />);

    await screen.findByRole("heading", { name: "KF-1001" });
    expect(screen.queryByText(/thank you/i)).toBeNull();
  });
});

describe("an order that kept its first details (A4 FE-12)", () => {
  it("passes ?details=kept on to the page", async () => {
    const element = await OrderDetailPage({
      params: Promise.resolve({ orderNumber: "KF-1001" }),
      searchParams: Promise.resolve({ details: "kept" }),
    });
    expect(element.props).toMatchObject({ orderNumber: "KF-1001", detailsKept: true });
  });

  it("says so, and which address it goes to", async () => {
    render(<OrderDetailClient orderNumber="KF-1001" detailsKept />);

    const message = await screen.findByRole("status", { name: /already placed/i });
    expect(message).toHaveTextContent("1 Farm Road, Lafia, Nasarawa");
    expect(message).toHaveTextContent(/did not change/i);
    expect(message.querySelector("a")).toHaveAttribute("href", "/contact");
    expect(screen.queryByText(/thank you/i)).toBeNull();
  });
});
