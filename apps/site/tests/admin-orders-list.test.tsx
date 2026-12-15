import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";
import { abilitiesOf } from "./accounts";

/**
 * The orders list (spec 23 SA-7, approved; built in SA-8c).
 *
 * Carried over from admin.test.tsx: money from the decimal string, the date
 * from `placed_at`, and the cash-owed filter. Changed by the mockup and listed
 * in the PR: rows show the order's stage ("To pack", "Packed" in the success
 * tone) instead of the raw status and payment pills, and per-order moves,
 * cash and refunds live on the order's page.
 */

const api = vi.hoisted(() => ({
  listStaffOrders: vi.fn(),
  getOrderCounts: vi.fn(),
  getSettings: vi.fn(),
  listRuns: vi.fn(),
  setOrderStatus: vi.fn(),
  addStop: vi.fn(),
}));
vi.mock("@kuyash/api/admin", () => api);

let role = "ADMIN";
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ user: { role, abilities: abilitiesOf(role) } }),
}));

let query = "";
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(query),
  usePathname: () => "/admin/orders",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const OrdersClient = (await import("@kuyash/backoffice/orders/OrdersClient")).default;

function order(number: string, extra: Record<string, unknown> = {}) {
  return {
    id: number,
    order_number: number,
    status: "CONFIRMED",
    payment_status: "PAID",
    payment_method: "PAYSTACK",
    currency: "NGN",
    grand_total: "7500.00",
    item_count: 1,
    placed_at: new Date("2026-08-05T10:00:00Z").toISOString(),
    payment_failed: false,
    email: "ada@example.com",
    customer_name: "Ada Obi",
    account_type: "RETAIL",
    city: "Abuja",
    delivery: null,
    ...extra,
  };
}

function page(results: unknown[]) {
  return { results, count: results.length, page: 1, pages: 1, next: null, previous: null };
}

beforeEach(() => {
  vi.clearAllMocks();
  role = "ADMIN";
  query = "";
  api.listStaffOrders.mockResolvedValue(page([]));
  api.getOrderCounts.mockImplementation(async (params?: { paymentMethod?: string; placedOn?: string }) =>
    params?.placedOn
      ? { total: 19, by_status: {}, payment_failed: 0 }
      : params?.paymentMethod === "COD"
        ? { total: 3, by_status: { PENDING: 1 }, payment_failed: 0 }
        : { total: 40, by_status: { PENDING: 2, CONFIRMED: 8, PROCESSING: 3, PACKED: 7, SHIPPED: 0 }, payment_failed: 1 },
  );
  api.getSettings.mockResolvedValue({ packing_cutoff: "14:00:00" });
  api.listRuns.mockResolvedValue([
    {
      id: "r1", name: "Run 1 · Abuja", departs_at: "14:05:00", driver: "d1", driver_name: "Emeka",
      scheduled_for: "2026-12-11", status: "PLANNED", stops: [], stop_count: 0,
    },
  ]);
  api.setOrderStatus.mockResolvedValue({});
  api.addStop.mockResolvedValue({});
});

describe("the orders list", () => {
  it("sums up today and the cut-off in one sentence", async () => {
    render(<OrdersClient />);
    expect(
      await screen.findByText(
        (_, element) =>
          element?.tagName === "P" && element.textContent === "19 orders today. 11 to pack and 1 to confirm before the 2pm cut-off.",
      ),
    ).toBeInTheDocument();
  });

  it("keeps the header's figures for the whole day while searching (P8-F-12)", async () => {
    query = "search=KF-20261210-00038";
    const whole = api.getOrderCounts.getMockImplementation()!;
    api.getOrderCounts.mockImplementation(async (params?: { search?: string }) =>
      params?.search ? { total: 1, by_status: { DELIVERED: 1 }, payment_failed: 0 } : whole(params),
    );
    render(<OrdersClient />);
    expect(
      await screen.findByText(
        (_, element) =>
          element?.tagName === "P" && element.textContent === "19 orders today. 11 to pack and 1 to confirm before the 2pm cut-off.",
      ),
    ).toBeInTheDocument();
  });

  it("has a tab per stage, each with the API's count", async () => {
    render(<OrdersClient />);
    const tabs = within(screen.getByRole("navigation", { name: "Order status" }));
    await waitFor(() => expect(tabs.getByRole("button", { name: /^To pack/ })).toHaveTextContent("To pack11"));
    expect(tabs.getByRole("button", { name: /^To confirm/ })).toHaveTextContent("To confirm1");
    expect(tabs.getByRole("button", { name: /^Payment failed/ })).toHaveTextContent("Payment failed1");
    expect(tabs.getByRole("button", { name: /^All/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("asks the API for a tab's orders, and starts again from page 1", async () => {
    render(<OrdersClient />);
    await waitFor(() => expect(api.listStaffOrders).toHaveBeenCalled());
    await userEvent.click(screen.getByRole("button", { name: /^To pack/ }));
    await waitFor(() =>
      expect(api.listStaffOrders).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: "CONFIRMED,PROCESSING", page: 1 }),
      ),
    );
    await userEvent.click(screen.getByRole("button", { name: /^To confirm/ }));
    await waitFor(() =>
      expect(api.listStaffOrders).toHaveBeenLastCalledWith(expect.objectContaining({ status: "PENDING", paymentMethod: "COD" })),
    );
  });

  it("opens on the tab the overview links to", async () => {
    query = "tab=failed";
    render(<OrdersClient />);
    await waitFor(() =>
      expect(api.listStaffOrders).toHaveBeenLastCalledWith(expect.objectContaining({ paymentFailed: true })),
    );
  });

  it("filters to the cash still owed (spec 18 CD-5), and by city", async () => {
    render(<OrdersClient />);
    await waitFor(() => expect(api.listStaffOrders).toHaveBeenCalled());

    await userEvent.selectOptions(screen.getByRole("combobox", { name: /filter by payment/i }), "Cash still owed");
    await waitFor(() =>
      expect(api.listStaffOrders).toHaveBeenLastCalledWith(expect.objectContaining({ cashDue: true })),
    );

    await userEvent.type(screen.getByRole("textbox", { name: "City" }), "Keffi");
    await waitFor(() =>
      expect(api.listStaffOrders).toHaveBeenLastCalledWith(expect.objectContaining({ city: "Keffi" })),
    );
  });

  it("renders money from the decimal string, and the date from placed_at", async () => {
    api.listStaffOrders.mockResolvedValue(page([order("KF-1")]));
    render(<OrdersClient />);
    await screen.findAllByRole("link", { name: /^KF-/ });
    const table = screen.getByRole("table", { name: "Orders" });
    expect(within(table).getByText(/7,500/)).toBeInTheDocument();
    expect(screen.queryByText(/invalid date/i)).not.toBeInTheDocument();
  });

  it("links each order to its own page in the back office", async () => {
    api.listStaffOrders.mockResolvedValue(page([order("KF-1")]));
    render(<OrdersClient />);
    await screen.findAllByRole("link", { name: /^KF-/ });
    const table = screen.getByRole("table", { name: "Orders" });
    expect(within(table).getByRole("link", { name: "KF-1" })).toHaveAttribute("href", "/admin/orders/KF-1");
    expect(within(table).getAllByRole("columnheader").map((th) => th.textContent)).toEqual([
      "Select every order on this page",
      "Order",
      "Customer",
      "Delivery",
      "Items",
      "Total",
      "Payment",
      "Status",
    ]);
  });

  it("names each order's stage in its tone", async () => {
    api.listStaffOrders.mockResolvedValue(
      page([
        order("KF-1", { status: "PACKED" }),
        order("KF-2", { status: "PENDING", payment_method: "COD", payment_status: "UNPAID" }),
        order("KF-3", { status: "PENDING", payment_status: "UNPAID", payment_failed: true }),
      ]),
    );
    render(<OrdersClient />);
    await screen.findAllByRole("link", { name: /^KF-/ });
    const table = screen.getByRole("table", { name: "Orders" });
    expect(within(table).getByText("Packed")).toHaveClass("bg-tone-success-bg");
    expect(within(table).getByText("To confirm")).toHaveClass("bg-tone-warning-bg");
    expect(within(table).getByText("Payment failed")).toHaveClass("bg-tone-danger-bg");
  });

  it("shows a failed request as a failure, not a quiet day", async () => {
    api.listStaffOrders.mockRejectedValue(new ApiError("Forbidden", 403));
    render(<OrdersClient />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/forbidden/i);
    expect(screen.queryByText(/no orders match/i)).not.toBeInTheDocument();
  });
});

describe("bulk moves", () => {
  it("packs each ticked order, two moves for a confirmed one, and says which went through", async () => {
    api.listStaffOrders.mockResolvedValue(
      page([order("KF-1", { status: "CONFIRMED" }), order("KF-2", { status: "PROCESSING" }), order("KF-3", { status: "PACKED" })]),
    );
    render(<OrdersClient />);
    await screen.findByRole("checkbox", { name: "Select KF-3" });
    await userEvent.click(screen.getByRole("checkbox", { name: "Select every order on this page" }));

    const bar = screen.getByRole("region", { name: "3 orders selected" });
    await userEvent.click(within(bar).getByRole("button", { name: /mark packed/i }));

    await waitFor(() => expect(api.setOrderStatus).toHaveBeenCalledTimes(3));
    expect(api.setOrderStatus.mock.calls).toEqual([
      ["KF-1", "PROCESSING"],
      ["KF-1", "PACKED"],
      ["KF-2", "PACKED"],
    ]);
    const result = await screen.findByRole("alert");
    expect(result).toHaveTextContent("Done for 2 orders: KF-1, KF-2.");
    expect(result).toHaveTextContent("KF-3: It is already packed.");
  });

  it("shows the server's reason for an order it refused, and keeps it ticked", async () => {
    api.listStaffOrders.mockResolvedValue(page([order("KF-1", { status: "PROCESSING" })]));
    api.setOrderStatus.mockRejectedValue(new ApiError("Cannot move an order from PROCESSING to PACKED.", 400));
    render(<OrdersClient />);
    await userEvent.click(await screen.findByRole("checkbox", { name: "Select KF-1" }));
    await userEvent.click(screen.getByRole("button", { name: /mark packed/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("KF-1: Cannot move an order from PROCESSING to PACKED.");
    expect(screen.getByRole("checkbox", { name: "Select KF-1" })).toBeChecked();
  });

  it("puts each ticked order on the chosen run", async () => {
    api.listStaffOrders.mockResolvedValue(page([order("KF-1"), order("KF-2")]));
    render(<OrdersClient />);
    await userEvent.click(await screen.findByRole("checkbox", { name: "Select KF-1" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Select KF-2" }));

    const runs = await screen.findByRole("combobox", { name: "Run to move them to" });
    await waitFor(() => expect(within(runs).getByRole("option", { name: /Run 1 · Abuja/ })).toBeInTheDocument());
    await userEvent.selectOptions(runs, "r1");
    await userEvent.click(screen.getByRole("button", { name: /move to the run/i }));

    await waitFor(() => expect(api.addStop).toHaveBeenCalledTimes(2));
    expect(api.addStop).toHaveBeenCalledWith("r1", "KF-1");
    expect(api.addStop).toHaveBeenCalledWith("r1", "KF-2");
  });
});
