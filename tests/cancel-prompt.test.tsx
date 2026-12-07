import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * What the customer is told before cancelling.
 *
 * The prompt said only "The items will be released back into stock", for
 * every order. Since BE #36 cancelling a paid order refunds it in full
 * (orders.services.cancel_order), and a customer about to cancel a paid order
 * needs to know that, and that the money is not back at once. An unpaid order
 * has nothing to refund, and its prompt must not promise one.
 */

const orders = { getOrder: vi.fn(), getGuestOrder: vi.fn(), startPayment: vi.fn(), cancelOrder: vi.fn(), reorder: vi.fn() };
vi.mock("@/lib/api/orders", () =>
  Object.fromEntries(
    Object.keys(orders).map((name) => [
      name,
      (...a: unknown[]) => (orders as Record<string, (...x: unknown[]) => unknown>)[name]!(...a),
    ]),
  ),
);

let guestEmail: string | undefined;
vi.mock("@/lib/api/guest-order", () => ({ guestEmailFor: () => guestEmail }));
// The session check has finished and the owner is signed in: only an account
// can cancel (a guest is not offered the button; order-detail-guest.test.tsx).
vi.mock("@/lib/context/AuthContext", () => ({ useAuth: () => ({ isLoading: false, isAuthenticated: true }) }));
vi.mock("@/lib/store/useCartStore", () => ({ useCartStore: () => vi.fn() }));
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
    is_cancellable: status === "PENDING" || status === "CONFIRMED",
    items: [],
    status_events: [],
    shipments: [],
  };
}


beforeEach(() => {
  vi.clearAllMocks();
  guestEmail = undefined;
  orders.cancelOrder.mockResolvedValue(undefined);
});

async function promptFor(status: string, payment_status: string): Promise<string> {
  orders.getOrder.mockResolvedValue(order(status, payment_status));
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  render(<OrderDetailClient orderNumber="KF-1001" />);

  await userEvent.click(await screen.findByRole("button", { name: /cancel order/i }));

  await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
  const message = String(confirm.mock.calls[0]![0]);
  confirm.mockRestore();
  return message;
}

describe("the cancel prompt", () => {
  it.each(["PAID", "PARTIALLY_REFUNDED"])("says a paid order (%s) is refunded, and not at once", async (paid) => {
    const message = await promptFor("CONFIRMED", paid);

    expect(message).toMatch(/refund/i);
    expect(message).toMatch(/working days/i);
  });

  it("does not promise a refund on an unpaid order", async () => {
    const message = await promptFor("PENDING", "UNPAID");

    expect(message).not.toMatch(/refund/i);
    expect(message).toMatch(/not been charged/i);
  });

  it("cancels nothing when the customer says no", async () => {
    await promptFor("CONFIRMED", "PAID");

    expect(orders.cancelOrder).not.toHaveBeenCalled();
  });
});
