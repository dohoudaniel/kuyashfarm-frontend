import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * Order history (SH-10).
 *
 * - Status tabs (All, In progress, Delivered, Cancelled) narrow the list with
 *   the API's `?status=` filter (SH-3); every order status sits in exactly one
 *   tab, so no order disappears from the narrowed views.
 * - The tabs are a WAI-ARIA tablist: arrow keys, Home and End move between
 *   them and select as they go.
 * - Signed out, the page says so at once (D-29). It used to wait on a
 *   `loading` flag that only an order request could clear, and a signed-out
 *   visitor never makes one, so the spinner stayed up for good.
 */

const auth = { isLoading: false, isAuthenticated: true };
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth }));

const listOrders = vi.fn();
vi.mock("@kuyash/api/orders", () => ({ listOrders: (...a: unknown[]) => listOrders(...a) }));

let sessionHint = true;
vi.mock("@kuyash/api/client", () => ({ hasSessionHint: () => sessionHint }));

const OrdersClient = (await import("@/app/orders/OrdersClient")).default;
const { ORDER_STATUS_TAB, ORDER_TABS } = await import("@/app/orders/status-tabs");

const ALL_STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"];

function summary(order_number: string, status: string) {
  return {
    id: order_number,
    order_number,
    status,
    payment_status: "PAID",
    grand_total: "12500.00",
    currency: "NGN",
    item_count: 2,
    placed_at: "2026-12-07T09:00:00Z",
  };
}

function page(results: unknown[], next: string | null = null) {
  return { results, count: results.length, page: 1, pages: next ? 2 : 1, next, previous: null };
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.isLoading = false;
  auth.isAuthenticated = true;
  sessionHint = true;
  listOrders.mockResolvedValue(page([summary("KF-1001", "SHIPPED"), summary("KF-1000", "DELIVERED")]));
});

describe("the status tabs' mapping", () => {
  it("puts every order status in exactly one tab", () => {
    expect(Object.keys(ORDER_STATUS_TAB).sort()).toEqual([...ALL_STATUSES].sort());
    const narrowed = ORDER_TABS.flatMap((tab) => tab.statuses ?? []);
    expect([...narrowed].sort()).toEqual([...ALL_STATUSES].sort());
  });

  it("counts every status not yet final as in progress", () => {
    const tab = ORDER_TABS.find((t) => t.label === "In progress")!;
    expect(tab.statuses).toEqual(["PENDING", "CONFIRMED", "PROCESSING", "PACKED", "SHIPPED"]);
  });

  it("files refunds with cancellations, and asks for nothing narrower on All", () => {
    expect(ORDER_TABS.find((t) => t.label === "Cancelled")!.statuses).toEqual(["CANCELLED", "REFUNDED"]);
    expect(ORDER_TABS.find((t) => t.label === "Delivered")!.statuses).toEqual(["DELIVERED"]);
    expect(ORDER_TABS.find((t) => t.label === "All")!.statuses).toBeUndefined();
    expect(ORDER_TABS.map((t) => t.label)).toEqual(["All", "In progress", "Delivered", "Cancelled"]);
  });
});

describe("signed out", () => {
  it("says so at once, with a heading, and asks the API for nothing", () => {
    auth.isAuthenticated = false;
    render(<OrdersClient />);

    expect(screen.getByRole("heading", { level: 1, name: "Orders" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login?next=/orders");
    expect(listOrders).not.toHaveBeenCalled();
  });

  it("does not wait for the session check when there is no session cookie", () => {
    auth.isLoading = true;
    auth.isAuthenticated = false;
    sessionHint = false;
    render(<OrdersClient />);

    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });
});

describe("signed in", () => {
  it("lists every order under All", async () => {
    render(<OrdersClient />);

    expect(screen.getByRole("heading", { level: 1, name: "Orders" })).toBeInTheDocument();
    expect(await screen.findByText("KF-1001")).toBeInTheDocument();
    expect(screen.getByText("KF-1000")).toBeInTheDocument();
    expect(listOrders).toHaveBeenCalledWith(1, undefined);
    // The status reads as a pill from the shared map, in sentence case.
    // The customer's words for SHIPPED (stages.ts), not the warehouse's.
    expect(screen.getByText("On the way")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /KF-1001/ })).toHaveAttribute("href", "/orders/KF-1001");
  });

  it("narrows the list with the status filter", async () => {
    render(<OrdersClient />);
    await screen.findByText("KF-1001");

    listOrders.mockResolvedValue(page([summary("KF-0999", "CANCELLED")]));
    await userEvent.click(screen.getByRole("tab", { name: "Cancelled" }));

    expect(await screen.findByText("KF-0999")).toBeInTheDocument();
    expect(listOrders).toHaveBeenLastCalledWith(1, ["CANCELLED", "REFUNDED"]);
    expect(screen.queryByText("KF-1001")).not.toBeInTheDocument();
  });

  it("is a tablist that marks the selected tab and labels its panel", async () => {
    render(<OrdersClient />);
    await screen.findByText("KF-1001");

    const tabs = within(screen.getByRole("tablist", { name: /filter orders/i })).getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["All", "In progress", "Delivered", "Cancelled"]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[1]).toHaveAttribute("aria-selected", "false");
    // Roving tabindex: one stop in the tab order for the whole list.
    expect(tabs.map((t) => t.tabIndex)).toEqual([0, -1, -1, -1]);

    const panel = screen.getByRole("tabpanel");
    expect(panel).toHaveAttribute("aria-labelledby", tabs[0]!.id);
    expect(tabs[0]).toHaveAttribute("aria-controls", panel.id);
  });

  it("moves between tabs with the arrow keys, Home and End", async () => {
    render(<OrdersClient />);
    await screen.findByText("KF-1001");

    const all = screen.getByRole("tab", { name: "All" });
    all.focus();
    await userEvent.keyboard("{ArrowRight}");

    const inProgress = screen.getByRole("tab", { name: "In progress" });
    expect(inProgress).toHaveFocus();
    expect(inProgress).toHaveAttribute("aria-selected", "true");
    await waitFor(() =>
      expect(listOrders).toHaveBeenLastCalledWith(1, ["PENDING", "CONFIRMED", "PROCESSING", "PACKED", "SHIPPED"]),
    );

    await userEvent.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Cancelled" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(all).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Cancelled" })).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(all).toHaveFocus();
    expect(all).toHaveAttribute("aria-selected", "true");
  });

  it("offers a next step when a tab has nothing in it", async () => {
    render(<OrdersClient />);
    await screen.findByText("KF-1001");

    listOrders.mockResolvedValue(page([]));
    await userEvent.click(screen.getByRole("tab", { name: "Delivered" }));

    expect(await screen.findByText("No delivered orders yet.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "View all orders" }));
    expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute("aria-selected", "true");
  });

  it("points a customer with no orders at all to the shop", async () => {
    listOrders.mockResolvedValue(page([]));
    render(<OrdersClient />);

    expect(await screen.findByText("You haven't placed an order yet.")).toBeInTheDocument();
    // The market inside the account (owner, 16 December 2026).
    expect(screen.getByRole("link", { name: "Browse the shop" })).toHaveAttribute("href", "/shop");
  });

  it("loads the next page on request", async () => {
    listOrders.mockResolvedValueOnce(page([summary("KF-1001", "SHIPPED")], "/orders/?page=2"));
    render(<OrdersClient />);
    await screen.findByText("KF-1001");

    listOrders.mockResolvedValueOnce(page([summary("KF-0900", "DELIVERED")]));
    await userEvent.click(screen.getByRole("button", { name: "Show more orders" }));

    expect(await screen.findByText("KF-0900")).toBeInTheDocument();
    expect(screen.getByText("KF-1001")).toBeInTheDocument();
    expect(listOrders).toHaveBeenLastCalledWith(2, undefined);
    expect(screen.queryByRole("button", { name: "Show more orders" })).not.toBeInTheDocument();
  });

  it("says when the orders could not be loaded", async () => {
    listOrders.mockRejectedValue(new Error("down"));
    render(<OrdersClient />);

    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't load your orders/i);
  });
});
