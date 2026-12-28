import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/**
 * A wrong order number said "We couldn't load that order.", as if the shop
 * were at fault and waiting would help. It is told apart from an order that
 * exists but did not load, on the order's page and its receipt; the back
 * office has done so since FE #164.
 */

vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ isLoading: false, isAuthenticated: true }) }));
const getOrder = vi.fn();
vi.mock("@kuyash/api/orders", () => ({
  getOrder: (...a: unknown[]) => getOrder(...a),
  getGuestOrder: vi.fn(),
}));
vi.mock("@kuyash/api/guest-order", () => ({ guestEmailFor: () => undefined, rememberGuestOrder: vi.fn() }));
vi.mock("@kuyash/api/cart", () => ({ getStoreConfig: async () => null }));
vi.mock("@/components/account/OrderView", () => ({ OrderView: () => null }));

const { ApiError, NetworkError } = await import("@kuyash/api/client");
const OrderDetailClient = (await import("@/app/orders/[orderNumber]/OrderDetailClient")).default;
const ReceiptClient = (await import("@/app/orders/[orderNumber]/receipt/ReceiptClient")).default;

beforeEach(() => {
  getOrder.mockReset();
});

describe.each([
  ["the order's page", OrderDetailClient, "We couldn't find that order"],
  ["its receipt", ReceiptClient, "Receipt unavailable"],
])("%s", (_name, Page, heading) => {
  it("says there is no such order, with the number, and what to do", async () => {
    getOrder.mockRejectedValue(new ApiError("No Order matches the given query.", 404));
    render(<Page orderNumber="KF-20261228-99999" />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "There is no order KF-20261228-99999. Check the number in your confirmation email.",
    );
    expect(screen.getByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
  });

  it.each([
    ["the shop is having trouble", () => new ApiError("Something went wrong on our side.", 500)],
    ["the connection drops", () => new NetworkError()],
  ])("does not say so when %s", async (_why, failure) => {
    getOrder.mockRejectedValue(failure());
    render(<Page orderNumber="KF-20261228-00001" />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("We couldn't load this order just now. Refresh the page to try again.");
    expect(alert).not.toHaveTextContent(/there is no order/i);
    expect(screen.queryByRole("heading", { name: "We couldn't find that order" })).toBeNull();
  });
});
