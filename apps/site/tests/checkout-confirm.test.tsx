import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@kuyash/api/client";

/**
 * `/checkout/confirm`, where Paystack returns the customer (Phase 7 step 2,
 * SH-9): restyled with the components, one `main` and one `h1` in every
 * outcome, the order reference in `font-code`, and a next step each time.
 *
 * Customer area (owner, 16 December 2026; design "Checkout and payment
 * states"): the design's words for each state, and a payment that did not go
 * through can be tried again or paid on delivery instead.
 */

let search = "reference=KF-1";
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(search) }));
const verifyPayment = vi.fn();
const startPayment = vi.fn();
const payOnDeliveryInstead = vi.fn();
vi.mock("@kuyash/api/orders", () => ({
  verifyPayment: (...a: unknown[]) => verifyPayment(...a),
  startPayment: (...a: unknown[]) => startPayment(...a),
  payOnDeliveryInstead: (...a: unknown[]) => payOnDeliveryInstead(...a),
}));
const getStoreConfig = vi.fn();
vi.mock("@kuyash/api/cart", () => ({ getStoreConfig: () => getStoreConfig() }));
const auth: { isAuthenticated: boolean; isLoading: boolean; user?: { is_email_verified: boolean } } = {
  isAuthenticated: false,
  isLoading: false,
};
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ ...auth }) }));
vi.mock("@kuyash/api/guest-order", () => ({ guestEmailFor: () => undefined }));
vi.mock("@kuyash/site-kit/store/useCartStore", () => ({
  useCartStore: (pick: (state: { load: () => Promise<void> }) => unknown) => pick({ load: async () => {} }),
}));

const ConfirmClient = (await import("@/app/checkout/confirm/ConfirmClient")).default;

function onePage(container: HTMLElement) {
  expect(container.querySelectorAll("main")).toHaveLength(1);
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
}

const realLocation = window.location;

beforeEach(() => {
  vi.clearAllMocks();
  search = "reference=KF-1";
  Object.assign(auth, { isAuthenticated: false, isLoading: false, user: undefined });
  getStoreConfig.mockResolvedValue({ cod_enabled: true });
});

afterEach(() => {
  vi.useRealTimers();
  Object.defineProperty(window, "location", { value: realLocation, writable: true, configurable: true });
});

describe("the payment confirmation", () => {
  it("confirms a paid order and leads on", async () => {
    verifyPayment.mockResolvedValue({ order_number: "KF-1", payment_status: "PAID", status: "CONFIRMED" });
    const { container } = render(<ConfirmClient />);

    expect(await screen.findByRole("heading", { level: 1, name: "Paid. Your order is confirmed" })).toBeInTheDocument();
    onePage(container);
    expect(screen.getByText("KF-1")).toHaveClass("font-code");
    expect(screen.getByRole("link", { name: "Follow your order" })).toHaveAttribute("href", "/orders/KF-1");
    // The market inside the account (owner, 16 December 2026).
    expect(screen.getByRole("link", { name: "Keep shopping" })).toHaveAttribute("href", "/shop");
    expect(screen.getByRole("status")).toHaveTextContent(/your order is confirmed/i);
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

describe("the states between paying and paid", () => {
  it("says it is checking, and how far along", async () => {
    verifyPayment.mockResolvedValue({ order_number: "KF-1", payment_status: "UNPAID", status: "PENDING" });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<ConfirmClient />);
    expect(screen.getByRole("heading", { level: 1, name: "Checking your payment" })).toBeInTheDocument();
    expect(screen.getByText(/keep this page open/i)).toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(2100);
    expect(await screen.findByText(/Check 2 of 5/)).toBeInTheDocument();
  });

  it("says a slow payment is still being processed, never that it failed", async () => {
    verifyPayment.mockResolvedValue({ order_number: "KF-1", payment_status: "UNPAID", status: "PENDING" });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<ConfirmClient />);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Your payment is still being processed" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/You do not need to pay again/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See your order" })).toHaveAttribute("href", "/orders/KF-1");
    expect(screen.queryByText(/did not go through/)).not.toBeInTheDocument();
  });
});

describe("a payment that did not go through", () => {
  beforeEach(() => {
    // Cash is for signed-in customers (A4 BIZ-5).
    Object.assign(auth, { isAuthenticated: true, user: { is_email_verified: true } });
    verifyPayment.mockResolvedValue({ order_number: "KF-1", payment_status: "FAILED", status: "PENDING" });
  });

  it("says no money was taken, and offers to try again or pay on delivery", async () => {
    render(<ConfirmClient />);
    expect(await screen.findByRole("heading", { level: 1, name: "The payment did not go through" })).toBeInTheDocument();
    expect(screen.getByText(/so no money was taken/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try paying again" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Pay on delivery instead" })).toBeInTheDocument();
  });

  it("tries again with a new Paystack payment", async () => {
    const location = { href: "" };
    Object.defineProperty(window, "location", { value: location, writable: true, configurable: true });
    startPayment.mockResolvedValue({ authorization_url: "https://checkout.paystack.com/again", reference: "KF-1-02" });
    render(<ConfirmClient />);
    await userEvent.click(await screen.findByRole("button", { name: "Try paying again" }));
    expect(startPayment).toHaveBeenCalledWith("KF-1", undefined);
    await waitFor(() => expect(location.href).toBe("https://checkout.paystack.com/again"));
  });

  it("switches to cash on delivery, and says what to have ready", async () => {
    payOnDeliveryInstead.mockResolvedValue({ order_number: "KF-1", grand_total: "26000.00", payment_method: "COD" });
    render(<ConfirmClient />);
    await userEvent.click(await screen.findByRole("button", { name: "Pay on delivery instead" }));
    expect(payOnDeliveryInstead).toHaveBeenCalledWith("KF-1", undefined);
    expect(await screen.findByRole("heading", { level: 1, name: "Order placed. Pay when it arrives" })).toBeInTheDocument();
    expect(screen.getByText(/Have ₦26,000\.00 ready in cash for the driver/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Follow your order" })).toHaveAttribute("href", "/orders/KF-1");
  });

  it("shows the API's reason when the switch is refused, and keeps both choices", async () => {
    const { ApiError: Err } = await import("@kuyash/api/client");
    payOnDeliveryInstead.mockRejectedValue(
      new Err("This order is waiting for a card payment. Pay for it from the order page, or cancel it and order again.", 400),
    );
    render(<ConfirmClient />);
    await userEvent.click(await screen.findByRole("button", { name: "Pay on delivery instead" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/waiting for a card payment/);
    expect(screen.getByRole("button", { name: "Try paying again" })).toBeEnabled();
  });

  it.each([
    ["a guest", { isAuthenticated: false, user: undefined }],
    ["a customer whose email is not confirmed", { isAuthenticated: true, user: { is_email_verified: false } }],
  ])("does not offer cash on delivery to %s (A4 BIZ-5)", async (_who, who) => {
    Object.assign(auth, who);
    render(<ConfirmClient />);
    await screen.findByRole("button", { name: "Try paying again" });
    await waitFor(() => expect(getStoreConfig).toHaveBeenCalled());
    await act(async () => {});
    expect(screen.queryByRole("button", { name: "Pay on delivery instead" })).toBeNull();
    expect(screen.queryByText(/switch to cash on delivery/)).toBeNull();
  });

  it("does not offer cash on delivery where it is not offered", async () => {
    getStoreConfig.mockResolvedValue({ cod_enabled: false });
    render(<ConfirmClient />);
    await screen.findByRole("button", { name: "Try paying again" });
    await waitFor(() => expect(getStoreConfig).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "Pay on delivery instead" })).not.toBeInTheDocument();
  });

  it("says so when the order was cancelled meanwhile, and offers nothing that cannot work", async () => {
    verifyPayment.mockResolvedValue({ order_number: "KF-1", payment_status: "UNPAID", status: "CANCELLED" });
    render(<ConfirmClient />);
    const heading = await screen.findByRole("heading", { level: 1, name: "This order was cancelled" });
    const main = heading.closest("main")!;
    expect(within(main).getByText(/no money was taken/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try paying again" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pay on delivery instead" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Keep shopping" })).toHaveAttribute("href", "/shop");
  });
});

/**
 * A4 audit, 23 December 2026. The order's own `payment_status` stays UNPAID
 * after a decline, so the page has to read what became of the attempt.
 */
describe("what became of the attempt", () => {
  const unpaid = { order_number: "KF-1", payment_status: "UNPAID", status: "PENDING" };

  // FE-2: it asked before the session was restored, was refused, and told
  // customers who had paid that the payment could not be confirmed.
  it("waits for the session before asking", async () => {
    auth.isLoading = true;
    verifyPayment.mockResolvedValue({ ...unpaid, payment_status: "PAID", outcome: "PAID" });
    const { rerender } = render(<ConfirmClient />);
    expect(verifyPayment).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 1, name: "Checking your payment" })).toBeInTheDocument();

    Object.assign(auth, { isAuthenticated: true, isLoading: false });
    rerender(<ConfirmClient />);
    expect(await screen.findByRole("heading", { level: 1, name: "Paid. Your order is confirmed" })).toBeInTheDocument();
    expect(verifyPayment).toHaveBeenCalledTimes(1);
  });

  // FE-3
  it("offers another try at once when the card was declined", async () => {
    verifyPayment.mockResolvedValue({ ...unpaid, outcome: "DECLINED" });
    render(<ConfirmClient />);
    expect(await screen.findByRole("heading", { level: 1, name: "The payment did not go through" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try paying again" })).toBeInTheDocument();
    expect(verifyPayment).toHaveBeenCalledTimes(1);
  });

  it("says a page left at Paystack was not paid, without claiming it is processing", async () => {
    Object.assign(auth, { isAuthenticated: true, user: { is_email_verified: true } });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    verifyPayment.mockResolvedValue({ ...unpaid, outcome: "ABANDONED" });
    render(<ConfirmClient />);
    await vi.advanceTimersByTimeAsync(2100);
    expect(await screen.findByRole("heading", { level: 1, name: "This order is not paid yet" })).toBeInTheDocument();
    expect(screen.queryByText(/do not need to pay again/i)).not.toBeInTheDocument();
    expect(screen.getByText(/bank transfer/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pay now" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Pay on delivery instead" })).toBeInTheDocument();
  });

  // FE-7
  it("never says no money was taken when it is being refunded", async () => {
    verifyPayment.mockResolvedValue({ ...unpaid, status: "CANCELLED", outcome: "REFUNDING" });
    render(<ConfirmClient />);
    expect(await screen.findByRole("heading", { level: 1, name: "Your payment is being refunded" })).toBeInTheDocument();
    expect(screen.queryByText(/no money was taken/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /pay/i })).not.toBeInTheDocument();
  });
});
