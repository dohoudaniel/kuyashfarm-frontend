import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";

/**
 * "Try payment again" on an unpaid order (Phase 4 task 5).
 *
 * Before PAY-1 (Phase 1) an order could be sent to Paystack once: its order
 * number was the Paystack reference, Paystack accepts a reference once, and a
 * customer whose card was declined could never pay for that order. Each
 * attempt now has its own reference, so the order page can offer to pay
 * again. The API decides whether the order is still payable; its refusal
 * (stock hold lapsed, cancelled) says what to do and is shown as-is.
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

let guestEmail: string | undefined;
vi.mock("@kuyash/api/guest-order", () => ({ guestEmailFor: () => guestEmail }));
// The session check has finished (this file is about paying, not about it).
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ isLoading: false, isAuthenticated: false }) }));
vi.mock("@kuyash/site-kit/store/useCartStore", () => ({ useCartStore: () => vi.fn() }));
vi.mock("@/components/orders/BuyAgainButton", () => ({ BuyAgainButton: () => null }));

const OrderDetailClient = (await import("@/app/orders/[orderNumber]/OrderDetailClient")).default;

function order(status: string, payment_status: string) {
  return {
    id: "o1",
    order_number: "KF-1001",
    status,
    payment_status,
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
    is_cancellable: status === "PENDING",
    items: [],
    status_events: [],
    shipments: [],
  };
}

const location = { href: "" };
const realLocation = window.location;

beforeEach(() => {
  vi.clearAllMocks();
  guestEmail = undefined;
  location.href = "";
  Object.defineProperty(window, "location", { value: location, writable: true, configurable: true });
});

afterEach(() => {
  Object.defineProperty(window, "location", { value: realLocation, writable: true, configurable: true });
});

describe("paying again for an unpaid order", () => {
  it("is offered on a pending, unpaid order", async () => {
    orders.getOrder.mockResolvedValue(order("PENDING", "UNPAID"));
    render(<OrderDetailClient orderNumber="KF-1001" />);

    expect(await screen.findByRole("button", { name: /^pay ₦12,500\.00 now$/i })).toBeInTheDocument();
    // Only a card payment that did not complete leaves an order pending: the
    // API confirms a cash-on-delivery order at checkout (CONFIRMED, UNPAID,
    // below). So the copy is about the card, not about cash.
    // The design's wording (owner, 16 December 2026): nothing was taken.
    expect(screen.getByText(/online payment did not finish, so nothing was taken/i)).toBeInTheDocument();
    expect(screen.queryByText(/cash on delivery/i)).not.toBeInTheDocument();
  });

  it.each([
    ["PENDING", "PAID"],
    ["CONFIRMED", "UNPAID"], // cash on delivery: confirmed at checkout, paid on handover
    ["CANCELLED", "UNPAID"],
  ])("is not offered when the order is %s and %s", async (status, payment) => {
    orders.getOrder.mockResolvedValue(order(status, payment));
    render(<OrderDetailClient orderNumber="KF-1001" />);

    await screen.findByText(/KF-1001/);
    expect(screen.queryByRole("button", { name: /^pay ₦12,500\.00 now$/i })).not.toBeInTheDocument();
  });

  it("sends the customer to Paystack", async () => {
    orders.getOrder.mockResolvedValue(order("PENDING", "UNPAID"));
    orders.startPayment.mockResolvedValue({ authorization_url: "https://checkout.paystack.com/abc", reference: "KF-1001-02" });
    render(<OrderDetailClient orderNumber="KF-1001" />);

    await userEvent.click(await screen.findByRole("button", { name: /^pay ₦12,500\.00 now$/i }));

    await waitFor(() => expect(location.href).toBe("https://checkout.paystack.com/abc"));
    expect(orders.startPayment).toHaveBeenCalledWith("KF-1001", undefined);
  });

  it("proves a guest's ownership with the email the order was placed with", async () => {
    guestEmail = "ada@example.com";
    orders.getGuestOrder.mockResolvedValue(order("PENDING", "UNPAID"));
    orders.startPayment.mockResolvedValue({ authorization_url: "https://checkout.paystack.com/abc", reference: "KF-1001-02" });
    render(<OrderDetailClient orderNumber="KF-1001" />);

    await userEvent.click(await screen.findByRole("button", { name: /^pay ₦12,500\.00 now$/i }));
    await waitFor(() => expect(orders.startPayment).toHaveBeenCalledWith("KF-1001", "ada@example.com"));
  });

  it("shows the API's refusal next to the button, keeping the order on screen", async () => {
    orders.getOrder.mockResolvedValue(order("PENDING", "UNPAID"));
    orders.startPayment.mockRejectedValue(
      new ApiError("The stock held for this order has been released. Place the order again.", 409),
    );
    render(<OrderDetailClient orderNumber="KF-1001" />);

    await userEvent.click(await screen.findByRole("button", { name: /^pay ₦12,500\.00 now$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/place the order again/i);
    expect(screen.getByText(/KF-1001/)).toBeInTheDocument();
    expect(location.href).toBe("");
  });

  it("reloads the order when an earlier attempt turns out to have been paid", async () => {
    orders.getOrder.mockResolvedValue(order("PENDING", "UNPAID"));
    orders.startPayment.mockResolvedValue(null);
    render(<OrderDetailClient orderNumber="KF-1001" />);

    await userEvent.click(await screen.findByRole("button", { name: /^pay ₦12,500\.00 now$/i }));

    await waitFor(() => expect(orders.getOrder).toHaveBeenCalledTimes(2));
    expect(location.href).toBe("");
  });
});
