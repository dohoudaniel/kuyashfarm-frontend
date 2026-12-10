import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/**
 * F6: a printable receipt, as an HTML page (owner decision: no PDF).
 * Everything on it is the order as placed and the shop's own settings.
 */

const api = { getOrder: vi.fn(), getGuestOrder: vi.fn(), getStoreConfig: vi.fn() };
vi.mock("@kuyash/api/orders", () => ({
  getOrder: (...a: unknown[]) => api.getOrder(...a),
  getGuestOrder: (...a: unknown[]) => api.getGuestOrder(...a),
}));
vi.mock("@kuyash/api/cart", () => ({ getStoreConfig: () => api.getStoreConfig() }));
let guestEmail: string | undefined;
// The session check has finished (this file is about the receipt, not about it).
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ isLoading: false, isAuthenticated: false }) }));
vi.mock("@kuyash/api/guest-order", () => ({ guestEmailFor: () => guestEmail }));

const ReceiptClient = (await import("@/app/orders/[orderNumber]/receipt/ReceiptClient")).default;

const ORDER = {
  id: "o1",
  order_number: "KF-2026-0001",
  status: "DELIVERED",
  payment_status: "PAID",
  grand_total: "16125.00",
  currency: "NGN",
  item_count: 2,
  placed_at: "2026-12-01T10:00:00Z",
  email: "ada@example.com",
  subtotal: "15000.00",
  discount_total: "0.00",
  shipping_total: "0.00",
  tax_total: "1125.00",
  shipping_address: {
    recipient_name: "Ada Obi",
    street: "1 Allen Avenue",
    city: "Ikeja",
    state: "Lagos",
    phone: "08030000000",
  },
  billing_address: {},
  customer_notes: "",
  is_cancellable: false,
  items: [
    {
      id: "i1",
      product_slug: "tomatoes",
      product_name_snapshot: "Organic Tomatoes",
      sku_snapshot: "VEG-001",
      unit_snapshot: "per kg",
      image_snapshot: "",
      quantity: 2,
      unit_price: "7500.00",
      line_total: "15000.00",
    },
  ],
  status_events: [],
  shipments: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  guestEmail = undefined;
  api.getOrder.mockResolvedValue(ORDER);
  api.getGuestOrder.mockResolvedValue(ORDER);
  api.getStoreConfig.mockResolvedValue({
    address: "Kuyash Farm Road, Abuja",
    support_email: "hello@kuyashfarm.com",
    support_phone: "+234 800 000 0000",
  });
});

describe("the receipt", () => {
  it("shows the order as placed, the totals and the shop's details", async () => {
    render(<ReceiptClient orderNumber="KF-2026-0001" />);

    expect(await screen.findByRole("heading", { name: "Receipt" })).toBeInTheDocument();
    expect(screen.getByText("Organic Tomatoes")).toBeInTheDocument();
    expect(screen.getByText(/16,125\.00/)).toBeInTheDocument();
    expect(screen.getByText(/hello@kuyashfarm\.com/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /print/i })).toBeInTheDocument();
  });

  it("is not called a receipt before the order is paid", async () => {
    api.getOrder.mockResolvedValue({ ...ORDER, payment_status: "UNPAID" });
    render(<ReceiptClient orderNumber="KF-2026-0001" />);

    expect(await screen.findByRole("heading", { name: /order summary/i })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Receipt" })).toBeNull();
    expect(screen.getByText(/not a receipt/i)).toBeInTheDocument();
  });

  it("works for a guest with the email held from checkout", async () => {
    guestEmail = "ada@example.com";
    render(<ReceiptClient orderNumber="KF-2026-0001" />);

    await screen.findByRole("heading", { name: "Receipt" });
    expect(api.getGuestOrder).toHaveBeenCalledWith("KF-2026-0001", "ada@example.com");
  });
});
