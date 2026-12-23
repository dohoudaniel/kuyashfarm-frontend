import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@kuyash/api/client";
import { rememberGuestOrder } from "@kuyash/api/guest-order";

/** A4 FE-6: Back from Paystack said "Your cart is empty", and the order was lost. */

const startPayment = vi.fn();
vi.mock("@kuyash/api/orders", () => ({ startPayment: (...a: unknown[]) => startPayment(...a) }));

const { PendingPayment } = await import("@/app/checkout/PendingPayment");

const realLocation = window.location;
const location = { href: "" };

beforeEach(() => {
  startPayment.mockReset();
  location.href = "";
  Object.defineProperty(window, "location", { value: location, writable: true, configurable: true });
});
afterEach(() => {
  Object.defineProperty(window, "location", { value: realLocation, writable: true, configurable: true });
});

describe("an order left at Paystack", () => {
  it("names the order and pays for it, with the guest's email", async () => {
    rememberGuestOrder("KF-1", "ada@example.com");
    startPayment.mockResolvedValue({ authorization_url: "https://checkout.paystack.com/a", reference: "KF-1-01" });
    render(<PendingPayment orderNumber="KF-1" />);
    expect(screen.getByRole("heading", { level: 1, name: "Your order is waiting for payment" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See your order" })).toHaveAttribute("href", "/orders/KF-1");

    await userEvent.click(screen.getByRole("button", { name: "Pay now" }));
    expect(startPayment).toHaveBeenCalledWith("KF-1", "ada@example.com");
    await waitFor(() => expect(location.href).toBe("https://checkout.paystack.com/a"));
  });

  it("goes to the confirmation when it had been paid after all", async () => {
    startPayment.mockResolvedValue(null);
    render(<PendingPayment orderNumber="KF-1" />);
    await userEvent.click(screen.getByRole("button", { name: "Pay now" }));
    await waitFor(() => expect(location.href).toBe("/checkout/confirm?reference=KF-1"));
  });

  it("shows why it can no longer be paid", async () => {
    startPayment.mockRejectedValue(new ApiError("This order was cancelled. Place the order again to pay for it.", 409));
    render(<PendingPayment orderNumber="KF-1" />);
    await userEvent.click(screen.getByRole("button", { name: "Pay now" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/was cancelled/);
  });
});
