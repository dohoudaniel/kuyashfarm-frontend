import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { abilitiesOf } from "./accounts";

/**
 * The back-office landing page.
 *
 * Local testing on 7 December 2026 found it empty: `/staff/analytics/` groups
 * its figures (`overview`, `alerts`, `academy`), and the page only rendered
 * top-level numbers, so every figure was skipped and only the photographs
 * banner showed. These tests feed it the payload the API really sends.
 */

const admin = { getDashboard: vi.fn(), refreshAnalytics: vi.fn() };

vi.mock("@kuyash/api/admin", () => ({
  getDashboard: (...a: unknown[]) => admin.getDashboard(...a),
  refreshAnalytics: (...a: unknown[]) => admin.refreshAnalytics(...a),
}));

// RB-6: the takings show only with `analytics.finance`.
let role = "ADMIN";
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ user: { role, abilities: abilitiesOf(role) } }),
}));

const AdminOverviewClient = (await import("@kuyash/backoffice/AdminOverviewClient")).default;

/** The shape `core/analytics_views.py` `AnalyticsDashboardView._build` returns. */
const DASHBOARD = {
  computed_at: "2026-12-07T17:35:20.461181+00:00",
  cached: true,
  stale_after_seconds: 60,
  overview: {
    net_revenue: "125000.50",
    paid_orders: 7,
    pending_orders: 4,
    average_order_value: "17857.21",
    items_sold: 31,
    distinct_customers: 5,
  },
  alerts: {
    products_needing_reorder: 2,
    out_of_stock: 1,
    pending: 2,
    under_review: 1,
    approved: 9,
    rejected: 3,
  },
  sales: [],
  top_products: [],
  academy: {
    upcoming_classes: 3,
    seats_offered: 60,
    seats_taken: 21,
    fill_rate: 0.35,
    awaiting_payment: 6,
  },
};

function tile(label: string): HTMLElement {
  const node = screen.getByText(label, { selector: "p" });
  return node.parentElement as HTMLElement;
}

describe("Admin overview", () => {
  beforeEach(() => {
    role = "ADMIN";
    admin.getDashboard.mockReset().mockResolvedValue(DASHBOARD);
  });

  it("leaves the takings out for staff, as the API does (spec 24, decision 3)", async () => {
    role = "STAFF";
    const operations: Record<string, unknown> = { ...DASHBOARD.overview };
    delete operations.net_revenue;
    delete operations.average_order_value;
    admin.getDashboard.mockResolvedValue({ ...DASHBOARD, overview: operations });
    render(<AdminOverviewClient />);

    expect(await screen.findByText("Paid orders")).toBeInTheDocument();
    expect(screen.queryByText("Net revenue")).not.toBeInTheDocument();
    expect(screen.queryByText(/average/)).not.toBeInTheDocument();
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Analytics" })).not.toBeInTheDocument();
  });

  it("shows the figures the API sends, grouped as it groups them", async () => {
    render(<AdminOverviewClient />);

    await screen.findByText("Net revenue");
    expect(tile("Net revenue")).toHaveTextContent("₦125,000.50");
    expect(tile("Paid orders")).toHaveTextContent("7");
    expect(tile("Awaiting payment")).toHaveTextContent("4");
    expect(tile("Applications to review")).toHaveTextContent("3");
    expect(tile("Out of stock")).toHaveTextContent("1");
    expect(tile("Academy seats unpaid")).toHaveTextContent("6");
  });

  it("does not print the payload's own keys", async () => {
    render(<AdminOverviewClient />);

    await screen.findByText("Net revenue");
    expect(screen.queryByText(/stale after seconds/i)).toBeNull();
    // The page heading says "Overview"; nothing else should.
    expect(screen.getAllByText(/^overview$/i)).toEqual([
      screen.getByRole("heading", { name: "Overview" }),
    ]);
    expect(screen.queryByText(/^alerts$/i)).toBeNull();
  });

  it("renders an empty deployment rather than failing", async () => {
    admin.getDashboard.mockResolvedValue({
      ...DASHBOARD,
      overview: { ...DASHBOARD.overview, net_revenue: "0.00", paid_orders: 0 },
    });

    render(<AdminOverviewClient />);

    await screen.findByText("Net revenue");
    expect(tile("Net revenue")).toHaveTextContent("₦0.00");
  });
});
