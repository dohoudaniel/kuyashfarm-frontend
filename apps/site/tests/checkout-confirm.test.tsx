import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@kuyash/api/client";

/**
 * `/checkout/confirm`, where Paystack returns the customer (Phase 7 step 2,
 * SH-9): restyled with the components, one `main` and one `h1` in every
 * outcome, the order reference in `font-code`, and a next step each time.
 */

let search = "reference=KF-1";
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(search) }));
const verifyPayment = vi.fn();
vi.mock("@kuyash/api/orders", () => ({ verifyPayment: (...a: unknown[]) => verifyPayment(...a) }));
vi.mock("@kuyash/api/guest-order", () => ({ guestEmailFor: () => undefined }));
vi.mock("@kuyash/site-kit/store/useCartStore", () => ({
  useCartStore: (pick: (state: { load: () => Promise<void> }) => unknown) => pick({ load: async () => {} }),
}));

const ConfirmClient = (await import("@/app/checkout/confirm/ConfirmClient")).default;

function onePage(container: HTMLElement) {
  expect(container.querySelectorAll("main")).toHaveLength(1);
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
}

beforeEach(() => {
  vi.clearAllMocks();
  search = "reference=KF-1";
});

describe("the payment confirmation", () => {
  it("confirms a paid order and leads on", async () => {
    verifyPayment.mockResolvedValue({ order_number: "KF-1", payment_status: "PAID", status: "CONFIRMED" });
    const { container } = render(<ConfirmClient />);

    expect(await screen.findByRole("heading", { level: 1, name: "Payment received" })).toBeInTheDocument();
    onePage(container);
    expect(screen.getByText("KF-1")).toHaveClass("font-code");
    expect(screen.getByRole("link", { name: "View your order" })).toHaveAttribute("href", "/orders/KF-1");
    expect(screen.getByRole("link", { name: "Keep shopping" })).toHaveAttribute("href", "/categories");
    expect(screen.getByRole("status")).toHaveTextContent(/payment received/i);
  });

  it("says plainly when a payment cannot be matched, with the reference", async () => {
    verifyPayment.mockRejectedValue(new ApiError("Not found", 404));
    const { container } = render(<ConfirmClient />);

    expect(
      await screen.findByRole("heading", { level: 1, name: /couldn.t confirm this payment/i }),
    ).toBeInTheDocument();
    onePage(container);
    expect(screen.getByText("KF-1")).toHaveClass("font-code");
    expect(screen.getByRole("link", { name: "Back to checkout" })).toHaveAttribute("href", "/checkout");
  });

  it("says a link without a reference is incomplete", () => {
    search = "";
    const { container } = render(<ConfirmClient />);

    expect(screen.getByRole("heading", { level: 1, name: /couldn.t confirm this payment/i })).toBeInTheDocument();
    onePage(container);
    expect(screen.getByText(/missing its payment reference/i)).toBeInTheDocument();
    expect(verifyPayment).not.toHaveBeenCalled();
  });
});
