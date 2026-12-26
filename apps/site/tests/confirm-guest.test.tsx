/**
 * A guest whose bank app returns them in another tab: nothing is remembered
 * there, so the page asks for the email instead of sending them to pay again
 * (A4 UX-12).
 */
import { beforeEach, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiError } from "@kuyash/api/client";
import { guestEmailFor } from "@kuyash/api/guest-order";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams("reference=KF-1-01") }));
const verifyPayment = vi.fn();
vi.mock("@kuyash/api/orders", () => ({
  verifyPayment: (...a: unknown[]) => verifyPayment(...a), startPayment: vi.fn(), payOnDeliveryInstead: vi.fn(),
}));
vi.mock("@kuyash/api/cart", () => ({ getStoreConfig: async () => ({ cod_enabled: false }) }));
const auth = { isAuthenticated: false, isLoading: false };
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ ...auth }) }));
vi.mock("@kuyash/site-kit/store/useCartStore", () => ({
  useCartStore: (pick: (state: { load: () => Promise<void> }) => unknown) => pick({ load: async () => {} }),
}));
const ConfirmClient = (await import("@/app/checkout/confirm/ConfirmClient")).default;

beforeEach(() => {
  sessionStorage.clear();
  auth.isAuthenticated = false;
  verifyPayment.mockReset().mockImplementation(async (_reference: string, email?: string) => {
    if (email !== "ada@example.com") throw new ApiError("Not yours.", 403);
    return { order_number: "KF-1", payment_status: "PAID", status: "PROCESSING", outcome: "PAID" };
  });
});

it("asks which email the order was placed with, then shows the answer", async () => {
  render(<ConfirmClient />);
  expect(await screen.findByRole("heading", { level: 1, name: "Which email did you order with?" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Back to checkout" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");

  await userEvent.type(screen.getByLabelText("Email address"), "bola@example.com");
  await userEvent.click(screen.getByRole("button", { name: "Check my payment" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/does not match this order/i);

  await userEvent.clear(screen.getByLabelText("Email address"));
  await userEvent.type(screen.getByLabelText("Email address"), "ada@example.com");
  await userEvent.click(screen.getByRole("button", { name: "Check my payment" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Paid. Your order is confirmed" })).toBeInTheDocument();
  // Follow your order then opens without asking again.
  expect(guestEmailFor("KF-1")).toBe("ada@example.com");
  // "Orders" needs an account, which a guest does not have.
  expect(screen.queryByText(/from Orders at any time/)).not.toBeInTheDocument();
});

it("does not ask a signed-in customer for an email the API would not look at", async () => {
  auth.isAuthenticated = true;
  render(<ConfirmClient />);
  expect(await screen.findByRole("heading", { level: 1, name: "This order is not on your account" })).toBeInTheDocument();
  expect(screen.queryByLabelText("Email address")).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Back to checkout" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
});
