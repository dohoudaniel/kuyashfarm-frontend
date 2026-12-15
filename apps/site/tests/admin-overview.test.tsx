import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";

import { abilitiesOf } from "./accounts";

/**
 * The back-office landing page: today on the farm (spec 23, SA-7 approved,
 * built in SA-8b). Replaces the Stat tiles that read `/staff/analytics/`.
 *
 * What it must never do: show a figure the API did not send (a failed piece is
 * left out, not shown as 0), fetch what the account may not see (staff never
 * ask for takings), or invent a time (a run without one has no place on the
 * line).
 */

const api = vi.hoisted(() => ({
  getSettings: vi.fn(),
  getOrderCounts: vi.fn(),
  listStaffOrders: vi.fn(),
  listRunsOn: vi.fn(),
  listStaffProducts: vi.fn(),
  listStaffApplications: vi.fn(),
  listStaffClasses: vi.fn(),
  getFiguresFor: vi.fn(),
}));
vi.mock("@kuyash/api/admin", () => api);

let role = "ADMIN";
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ user: { role, abilities: abilitiesOf(role) } }),
}));

const AdminOverviewClient = (await import("@kuyash/backoffice/AdminOverviewClient")).default;
const { BackofficeRoutingProvider } = await import("@kuyash/backoffice/routing");

/**
 * The overview with Delivery switched on. Delivery is suspended while the
 * driver app is (owner, 15 December 2026; `SUSPENDED_SCREENS`), and these
 * tests describe the runs it shows when it is back. The suspended overview is
 * in delivery-hidden.test.tsx.
 */
function Overview() {
  return (
    <BackofficeRoutingProvider value={{ base: "/admin", siteUrl: "", suspended: [] }}>
      <AdminOverviewClient />
    </BackofficeRoutingProvider>
  );
}

function page<T>(results: T[]) {
  return { count: results.length, next: null, previous: null, results };
}

function order(number: string, extra: Record<string, unknown> = {}) {
  return {
    id: number,
    order_number: number,
    status: "CONFIRMED",
    payment_status: "PAID",
    payment_method: "PAYSTACK",
    currency: "NGN",
    grand_total: "1000.00",
    item_count: 6,
    placed_at: "2026-12-10T08:00:00Z",
    payment_failed: false,
    email: "buyer@example.com",
    customer_name: "Adaeze Okoro",
    account_type: "RETAIL",
    city: "Abuja",
    delivery: null,
    ...extra,
  };
}

function run(id: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    driver: null,
    driver_name: null,
    scheduled_for: "2026-12-10",
    name: "",
    departs_at: null,
    status: "PLANNED",
    started_at: null,
    completed_at: null,
    notes: "",
    stops: [],
    stop_count: 0,
    ...extra,
  };
}

const RUNS = [
  run("r1", { name: "Run 1 · Abuja", driver: "d1", driver_name: "Emeka Musa", departs_at: "14:05:00", stop_count: 8 }),
  run("r2", { name: "Run 2 · Keffi", departs_at: "15:00:00", stop_count: 5 }),
];

beforeEach(() => {
  role = "ADMIN";
  vi.clearAllMocks();
  // Only the clock is fake: the screen's own timers run as usual.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 10, 10, 34));

  api.getSettings.mockResolvedValue({ packing_cutoff: "14:00:00" });
  api.getOrderCounts.mockImplementation(async (params?: { placedOn?: string }) =>
    params?.placedOn
      ? { total: 19, by_status: {}, payment_failed: 0 }
      : { total: 40, by_status: { CONFIRMED: 8, PROCESSING: 4, PACKED: 7 }, payment_failed: 1 },
  );
  api.listStaffOrders.mockImplementation(async (params: { status?: string; paymentFailed?: boolean }) => {
    if (params.paymentFailed) {
      return page([order("KF-3", { customer_name: "Tunde Adeyemi", payment_status: "PENDING", payment_failed: true })]);
    }
    if (params.status === "PENDING") {
      return page([order("KF-2", { customer_name: "Ifeoma Nwosu", status: "PENDING", payment_method: "COD" })]);
    }
    return page([order("KF-1")]);
  });
  api.listRunsOn.mockResolvedValue([...RUNS].reverse());
  api.listStaffProducts.mockResolvedValue(
    page([
      {
        id: "p1", sku: "EGG-1", name: "Fresh Eggs", unit: "crate", quantity_available: 4,
        low_stock_threshold: 10, primary_image: null,
      },
    ]),
  );
  api.listStaffApplications.mockResolvedValue(
    page([
      {
        id: "a1", business_name: "Ngozi Farms Ltd", application_type: "DISTRIBUTOR",
        submitted_at: "2026-12-08T09:00:00Z",
      },
    ]),
  );
  api.listStaffClasses.mockResolvedValue(
    page([
      { id: "c1", title: "Soil Health", scheduled_date: "2027-01-15", seats_left: 3, is_active: true },
      { id: "c2", title: "Plenty of room", scheduled_date: "2027-01-20", seats_left: 30, is_active: true },
    ]),
  );
  api.getFiguresFor.mockResolvedValue({ computed_at: "", gross_revenue: "0", net_revenue: "412600.00", paid_orders: 9 });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("today on the farm", () => {
  it("heads the day with its date and one sentence of what needs doing", async () => {
    render(<Overview />);

    expect(screen.getByRole("heading", { level: 1, name: "Thursday, 10 December" })).toBeInTheDocument();
    // Confirmed and processing orders are the packing queue; packed ones are done.
    expect(
      await screen.findByText(
        (_, element) =>
          element?.tagName === "P" &&
          element.textContent ===
            "12 orders to pack before the 2pm cut-off, 3 hours 26 minutes from now. Run 2 · Keffi still needs a driver.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /assign a driver/i })).toHaveAttribute("href", "/admin/delivery");
  });

  it("draws the day as a picture with a spoken summary, from the API's own times", async () => {
    render(<Overview />);

    const line = await screen.findByRole("img", { name: /^Packing:/ });
    const summary = line.getAttribute("aria-label") ?? "";
    expect(summary).toContain("Packing: 7 packed, 12 to pack before the 2pm cut-off.");
    expect(summary).toContain("Run 1 · Abuja leaves at 2:05pm with Emeka Musa, 8 stops.");
    expect(summary).toContain("Run 2 · Keffi at 3pm has no driver yet, 5 stops.");
    expect(summary).toContain("It is 10:34am.");
    // In the order they leave, whatever order the API sent them in.
    expect(summary.indexOf("Run 1 · Abuja")).toBeLessThan(summary.indexOf("Run 2 · Keffi"));
  });

  it("asks for today's runs and today's orders by the farm's date", async () => {
    render(<Overview />);
    await waitFor(() => expect(api.listRunsOn).toHaveBeenCalledWith("2026-12-10"));
    expect(api.getOrderCounts).toHaveBeenCalledWith({ placedOn: "2026-12-10" });
    expect(api.getFiguresFor).toHaveBeenCalledWith("2026-12-10", "2026-12-10");
  });

  it("sums up the day underneath: orders, takings, failed payments, drivers", async () => {
    render(<Overview />);
    const day = await screen.findByRole("region", { name: /today on the farm/i });
    await waitFor(() => expect(within(day).getByText(/taken so far/)).toBeInTheDocument());
    const foot = within(day).getAllByRole("listitem").map((item) => item.textContent);
    expect(foot).toContain("19 orders today");
    expect(foot).toContain("1 failed payment");
    expect(foot).toContain("1 driver on duty");
    expect(foot.find((text) => text?.includes("taken so far"))).toMatch(/412,600/);
  });

  it("lists what is waiting: orders to pack, cash to confirm, failed payments", async () => {
    render(<Overview />);
    const queue = await screen.findByRole("region", { name: /orders to pack/i });
    expect(await within(queue).findByText("Adaeze Okoro")).toBeInTheDocument();
    expect(within(queue).getByText("Cash on delivery · call to confirm")).toBeInTheDocument();
    expect(within(queue).getByText("Payment failed")).toBeInTheDocument();
    expect(api.listStaffOrders).toHaveBeenCalledWith(
      expect.objectContaining({ status: "CONFIRMED,PROCESSING", ordering: "placed_at" }),
    );
  });

  it("lists stock running low and who is waiting on a decision", async () => {
    render(<Overview />);
    const low = await screen.findByRole("region", { name: "Running low" });
    expect(await within(low).findByText(/4 crate left · alert at 10/)).toBeInTheDocument();
    expect(within(low).getByRole("link", { name: "Restock Fresh Eggs" })).toHaveAttribute("href", "/admin/inventory");

    const waiting = screen.getByRole("region", { name: "Waiting on you" });
    expect(await within(waiting).findByText("Ngozi Farms Ltd")).toBeInTheDocument();
    // Only a class that is nearly full is waiting on anyone.
    expect(within(waiting).getByText("Soil Health")).toBeInTheDocument();
    expect(within(waiting).queryByText("Plenty of room")).not.toBeInTheDocument();
  });
});

describe("for staff", () => {
  it("leaves the takings out, and never asks for them (spec 24, decision 3)", async () => {
    role = "STAFF";
    render(<Overview />);
    const day = await screen.findByRole("region", { name: /today on the farm/i });
    await waitFor(() =>
      expect(within(day).getAllByRole("listitem").map((item) => item.textContent)).toContain("19 orders today"),
    );
    expect(within(day).queryByText(/taken so far/)).not.toBeInTheDocument();
    expect(api.getFiguresFor).not.toHaveBeenCalled();
  });
});

describe("when something is missing", () => {
  it("leaves out a piece that fails to load rather than showing 0", async () => {
    api.getOrderCounts.mockRejectedValue(new Error("down"));
    render(<Overview />);

    const day = await screen.findByRole("region", { name: /today on the farm/i });
    await waitFor(() => expect(within(day).getByText(/drivers? on duty/)).toBeInTheDocument());
    expect(within(day).queryByText(/orders today/)).not.toBeInTheDocument();
    expect(screen.queryByText(/to pack before/)).not.toBeInTheDocument();
    expect(screen.queryByText("Nothing is waiting to be packed.")).not.toBeInTheDocument();
  });

  it("says nothing about a cut-off the farm has not set", async () => {
    api.getSettings.mockResolvedValue({ packing_cutoff: null });
    render(<Overview />);
    expect(
      await screen.findByText((_, element) => element?.tagName === "P" && element.textContent?.startsWith("12 orders to pack.") === true),
    ).toBeInTheDocument();
    expect(screen.queryByText(/cut-off/)).not.toBeInTheDocument();
  });

  it("says so when nothing is waiting to be packed and every run has a driver", async () => {
    api.getOrderCounts.mockResolvedValue({ total: 0, by_status: {}, payment_failed: 0 });
    api.listRunsOn.mockResolvedValue([RUNS[0]]);
    render(<Overview />);
    expect(await screen.findByText("Nothing is waiting to be packed.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /assign a driver/i })).not.toBeInTheDocument();
  });
});
