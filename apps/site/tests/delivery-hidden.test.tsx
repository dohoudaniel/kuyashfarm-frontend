import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { abilitiesOf } from "./accounts";

/**
 * The Delivery screen is hidden while the driver app is suspended (owner,
 * 15 December 2026).
 *
 * Delivery plans runs for the driver app, and with that app suspended nobody
 * can take a run out: a planned run would sit there, and the overview would
 * keep saying it "still needs a driver". Orders are still completed from the
 * order screen. The screen's code and the API stay; one list
 * (`SUSPENDED_SCREENS`) turns it back on, and the tests that describe it run
 * with that list emptied.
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
const { ADMIN_APP_SCREENS } = await import("@kuyash/backoffice/apps");
const { ALL_SCREENS, navFor } = await import("@kuyash/backoffice/nav");
const { BackofficeRoutingProvider, routingHelpers } = await import("@kuyash/backoffice/routing");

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

const repo = resolve(__dirname, "../../..");

describe("the Delivery screen, while the driver app is suspended", () => {
  it("is not in anyone's menu, on the site or in the admin app", () => {
    for (const routing of [routingHelpers({ base: "/admin", siteUrl: "" }), routingHelpers({ base: "", siteUrl: "", screens: ADMIN_APP_SCREENS })]) {
      const links = navFor(() => true, routing.mounted).flatMap((group) => group.items.map((item) => item.href));
      expect(links).not.toContain("/delivery");
      expect(links).toContain("/orders");
    }
  });

  it("has no address: the admin app and the site's /admin mount no page for it", () => {
    expect(ALL_SCREENS).not.toContain("/delivery");
    expect(ADMIN_APP_SCREENS).not.toContain("/delivery");
    expect(existsSync(resolve(repo, "apps/admin/app/delivery/page.tsx"))).toBe(false);
    expect(existsSync(resolve(repo, "apps/site/app/admin/delivery/page.tsx"))).toBe(false);
  });

  it("leaves runs off the overview: nothing fetched, no driver to assign, no 'no run yet'", async () => {
    render(<AdminOverviewClient />);

    await screen.findByText("Fresh Eggs");
    expect(api.listRunsOn).not.toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: /assign a driver/i })).toBeNull();
    expect(screen.queryByText(/needs a driver/)).toBeNull();
    expect(screen.queryByText(/no run yet/)).toBeNull();
  });

  it("comes back when the list of suspended screens is emptied", async () => {
    expect(routingHelpers({ base: "/admin", siteUrl: "", suspended: [] }).mounted("/delivery")).toBe(true);

    render(
      <BackofficeRoutingProvider value={{ base: "/admin", siteUrl: "", suspended: [] }}>
        <AdminOverviewClient />
      </BackofficeRoutingProvider>,
    );
    expect(await screen.findByRole("link", { name: /assign a driver/i })).toHaveAttribute("href", "/admin/delivery");
  });
});
