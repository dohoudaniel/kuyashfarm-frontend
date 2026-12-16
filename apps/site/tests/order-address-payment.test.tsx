import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

/**
 * Where the order is going and how it is paid (P8-C-4).
 *
 * The API returns `shipping_address` and `payment_method`, but the order
 * page showed neither, so a cash-on-delivery customer was never told on the
 * page what is due on arrival, or where the order is going.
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

async function section() {
  render(<OrderDetailClient orderNumber="KF-1001" />);
  return screen.findByRole("region", { name: "Delivery and payment" });
}

describe("delivery and payment on the order page (P8-C-4)", () => {
  it("shows the delivery address", async () => {
    const box = await section();

    for (const part of ["Ada Obi", "1 Farm Road", "Lafia", "Nasarawa", "08031234567"]) {
      expect(within(box).getByText(new RegExp(part))).toBeInTheDocument();
    }
  });

  it("says a cash order is paid on arrival, and how much", async () => {
    const box = await section();

    expect(box).toHaveTextContent(/Cash on delivery/);
    expect(box).toHaveTextContent(/₦12,500\.00.*when it arrives/);
  });

  it("says nothing is due once a cash order is paid", async () => {
    orders.getGuestOrder.mockResolvedValue({ ...ORDER, payment_status: "PAID" });
    const box = await section();

    expect(box).toHaveTextContent(/Cash on delivery/);
    expect(box).not.toHaveTextContent(/when it arrives/);
  });

  it("names a card payment", async () => {
    orders.getGuestOrder.mockResolvedValue({ ...ORDER, payment_method: "PAYSTACK", payment_status: "PAID" });
    const box = await section();

    expect(box).toHaveTextContent(/Card, through Paystack/);
    expect(box).not.toHaveTextContent(/Cash on delivery/);
  });
});

describe("the delivery line in the order summary (P8-D-4)", () => {
  async function deliveryLine() {
    render(<OrderDetailClient orderNumber="KF-1001" />);
    const term = await screen.findByText("Delivery", { selector: "dt" });
    return term.nextElementSibling!;
  }

  it("says Free for free delivery, as checkout does, not ₦0.00", async () => {
    expect(await deliveryLine()).toHaveTextContent(/^Free$/);
  });

  it("shows the fee when there is one", async () => {
    orders.getGuestOrder.mockResolvedValue({ ...ORDER, shipping_total: "1500.00" });
    expect(await deliveryLine()).toHaveTextContent("₦1,500.00");
  });
});
