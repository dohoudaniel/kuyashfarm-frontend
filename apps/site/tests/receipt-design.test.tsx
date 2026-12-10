import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The receipt, restyled (Phase 7 step 2, SH-9). `receipt.test.tsx` pins what
 * it says; this pins how: the payment status as a StatusPill, references in
 * `font-code`, one `main` and one `h1`, and the print rules still in place.
 */

const api = { getOrder: vi.fn(), getStoreConfig: vi.fn() };
vi.mock("@kuyash/api/orders", () => ({ getOrder: (...a: unknown[]) => api.getOrder(...a), getGuestOrder: vi.fn() }));
vi.mock("@kuyash/api/cart", () => ({ getStoreConfig: () => api.getStoreConfig() }));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ isLoading: false, isAuthenticated: true }) }));
vi.mock("@kuyash/api/guest-order", () => ({ guestEmailFor: () => undefined }));

const ReceiptClient = (await import("@/app/orders/[orderNumber]/receipt/ReceiptClient")).default;

const ORDER = {
  order_number: "KF-2026-0001",
  payment_status: "PAID",
  grand_total: "16125.00",
  currency: "NGN",
  placed_at: "2026-12-01T10:00:00Z",
  email: "ada@example.com",
  subtotal: "15000.00",
  discount_total: "0.00",
  shipping_total: "0.00",
  tax_total: "1125.00",
  shipping_address: { recipient_name: "Ada Obi", street: "1 Allen Avenue", city: "Ikeja", state: "Lagos", phone: "0803" },
  billing_address: {},
  items: [
    {
      id: "i1",
      product_name_snapshot: "Organic Tomatoes",
      sku_snapshot: "VEG-001",
      unit_snapshot: "per kg",
      quantity: 2,
      unit_price: "7500.00",
      line_total: "15000.00",
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  api.getOrder.mockResolvedValue(ORDER);
  api.getStoreConfig.mockResolvedValue({ address: "", support_email: "", support_phone: "" });
});

describe("the receipt's design", () => {
  it("has one main and one h1", async () => {
    const { container } = render(<ReceiptClient orderNumber="KF-2026-0001" />);
    await screen.findByRole("heading", { name: "Receipt" });
    expect(container.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("shows the payment status as a status pill", async () => {
    render(<ReceiptClient orderNumber="KF-2026-0001" />);
    await screen.findByRole("heading", { name: "Receipt" });
    expect(screen.getByText("Paid")).toHaveClass("bg-tone-success-bg", "text-tone-success");
  });

  it("sets the order number and SKU in the code face", async () => {
    render(<ReceiptClient orderNumber="KF-2026-0001" />);
    await screen.findByRole("heading", { name: "Receipt" });
    expect(screen.getByText("KF-2026-0001")).toHaveClass("font-code");
    expect(screen.getByText("VEG-001")).toHaveClass("font-code");
  });

  it("still prints only the receipt", async () => {
    const { container } = render(<ReceiptClient orderNumber="KF-2026-0001" />);
    await screen.findByRole("heading", { name: "Receipt" });
    const css = [...container.querySelectorAll("style")].map((s) => s.textContent).join("\n");
    expect(css).toMatch(/@media print/);
    expect(css).toMatch(/#receipt, #receipt \* \{ visibility: visible/);
    expect(container.querySelector("#receipt")).not.toBeNull();
    // The print button and the back link are not printed.
    expect(screen.getByRole("button", { name: /print/i }).closest(".no-print")).not.toBeNull();
  });
});
