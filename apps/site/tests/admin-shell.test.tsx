import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { abilitiesOf, appsOf } from "./accounts";

/**
 * The back office's frame (Phase 7 step 6, BO-1;
 * `product-docs/14_BACK_OFFICE_SPEC.md`).
 *
 * It had 17 flat links, and on a phone all 17 as a sideways-scrolling bar
 * with first-word labels (audit D-19). Now: six headed groups on a computer,
 * and on a phone four tabs plus "More", which opens every group in a sheet.
 * Who sees what does not change: the Admin group is for administrators, as
 * the API enforces, and Analytics stays open to staff.
 *
 * SA-8b (spec 23, approved SA-7 mockups) changed three things listed in the
 * PR: the phone tabs are Today, Orders, Products and Customers; the top bar's
 * link reads "View the shop"; the rail gained a brand link to the overview
 * and counts beside Orders, Inventory and Applications.
 */

let role = "ADMIN";
let pathname = "/admin/orders";
const logout = vi.hoisted(() => vi.fn());
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({
    isLoading: false,
    isAuthenticated: true,
    isBackOffice: true,
    user: { role, full_name: "Ada Obi", email: "ada@example.com", abilities: abilitiesOf(role), apps: appsOf(role) },
    logout,
  }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@kuyash/site-kit/notifications/NotificationBell", () => ({ NotificationBell: () => null }));

// The rail's counts (SA-8b). Each is asked for only with its ability.
const counts = vi.hoisted(() => ({
  getOrderCounts: vi.fn(),
  listInventory: vi.fn(),
  listStaffApplications: vi.fn(),
  searchBackOffice: vi.fn(),
}));
vi.mock("@kuyash/api/admin", () => counts);

const { AdminShell } = await import("@kuyash/backoffice/AdminShell");
const { ADMIN_NAV, PHONE_TABS } = await import("@kuyash/backoffice/nav");
const { BackofficeRoutingProvider } = await import("@kuyash/backoffice/routing");

/**
 * The shell with Delivery switched on: it is suspended while the driver app is
 * (owner, 15 December 2026), and delivery-hidden.test.tsx checks it is gone.
 * The tests that list every screen describe the back office with it on.
 */
function withDelivery(children: React.ReactNode) {
  return (
    <BackofficeRoutingProvider value={{ base: "/admin", siteUrl: "", suspended: [] }}>{children}</BackofficeRoutingProvider>
  );
}

beforeEach(() => {
  role = "ADMIN";
  pathname = "/admin/orders";
  vi.clearAllMocks();
  counts.getOrderCounts.mockResolvedValue({
    total: 30,
    by_status: { CONFIRMED: 4, PROCESSING: 3, PACKED: 2 },
    payment_failed: 1,
  });
  counts.listInventory.mockResolvedValue({ count: 5, next: null, previous: null, results: [] });
  counts.listStaffApplications.mockResolvedValue({ count: 2, next: null, previous: null, results: [] });
});

function sidebar() {
  return within(screen.getByRole("navigation", { name: "Back office" }));
}

function tabBar() {
  return within(screen.getByRole("navigation", { name: "Back office tabs" }));
}

describe("the back office's groups", () => {
  it("are the six agreed, in order, with their links", () => {
    expect(ADMIN_NAV.map((group) => [group.title, group.items.map((item) => item.label)])).toEqual([
      ["Today", ["Overview", "Orders", "Delivery", "Analytics"]],
      ["Catalogue", ["Products and photos", "Categories", "Inventory"]],
      ["Customers", ["Users", "Applications", "Newsletter"]],
      ["Academy", ["Academy"]],
      ["Website", ["Services and projects", "Site photos", "Blog"]],
      ["Admin", ["Staff", "Tiers and states", "Settings", "System"]],
    ]);
  });

  it("keep every screen the back office had, at the same address on the site", () => {
    // Screens are named by their path inside the back office (SA-2), so the
    // same screens can run under /admin on the site and at the root of
    // admin.kuyashfarm.com. On the site every link keeps its old address.
    const screens = ADMIN_NAV.flatMap((group) => group.items.map((item) => item.href)).sort();
    expect(screens).toEqual(
      [
        "/", "/analytics", "/orders", "/products", "/categories",
        "/inventory", "/delivery", "/applications", "/academy",
        "/showcase", "/photos", "/blog", "/subscribers", "/users",
        "/staff", "/distribution", "/settings", "/system",
      ].sort(),
    );

    render(withDelivery(<AdminShell>page</AdminShell>));
    const hrefs = sidebar()
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"))
      .sort();
    // The first "/admin" is the brand at the top of the rail.
    expect(hrefs).toEqual(
      [
        "/admin", "/admin", "/admin/analytics", "/admin/orders", "/admin/products", "/admin/categories",
        "/admin/inventory", "/admin/delivery", "/admin/applications", "/admin/academy",
        "/admin/showcase", "/admin/photos", "/admin/blog", "/admin/subscribers", "/admin/users",
        "/admin/staff", "/admin/distribution", "/admin/settings", "/admin/system",
      ].sort(),
    );
  });

  it("show an administrator every group, as headed lists", () => {
    render(<AdminShell>page</AdminShell>);
    const nav = sidebar();
    for (const title of ["Today", "Catalogue", "Customers", "Academy", "Website", "Admin"]) {
      expect(nav.getByRole("heading", { name: title })).toBeInTheDocument();
    }
    expect(nav.getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/admin/settings");
  });

  // Spec 24 (RB-6): links follow the account's abilities. Decision 3 made
  // revenue analytics and customer lists an administrator's, so staff lose
  // Analytics, Users and Newsletter here (before RB-6 they kept Analytics).
  it("show staff only the screens their abilities open", () => {
    role = "STAFF";
    render(withDelivery(<AdminShell>page</AdminShell>));
    const nav = sidebar();
    expect(nav.queryByRole("heading", { name: "Admin" })).not.toBeInTheDocument();
    for (const name of ["Staff", "Tiers and states", "Settings", "System", "Analytics", "Users", "Newsletter"]) {
      expect(nav.queryByRole("link", { name })).not.toBeInTheDocument();
    }
    for (const name of ["Overview", "Orders", "Delivery", "Applications", "Inventory", "Blog"]) {
      expect(nav.getByRole("link", { name })).toBeInTheDocument();
    }
  });

  it("show an administrator every screen", () => {
    role = "ADMIN";
    render(<AdminShell>page</AdminShell>);
    const nav = sidebar();
    for (const name of ["Analytics", "Users", "Newsletter", "Staff", "Tiers and states", "Settings", "System"]) {
      expect(nav.getByRole("link", { name })).toBeInTheDocument();
    }
  });

  it("mark the current screen, and only it", () => {
    pathname = "/admin/orders/KF-1001";
    render(<AdminShell>page</AdminShell>);
    const nav = sidebar();
    expect(nav.getByRole("link", { name: "Orders" })).toHaveAttribute("aria-current", "page");
    expect(nav.getByRole("link", { name: "Overview" })).not.toHaveAttribute("aria-current");
  });
});

describe("a screen the role does not include", () => {
  it("says so plainly, inside the shell, instead of showing the screen", () => {
    role = "STAFF";
    pathname = "/admin/users";
    render(<AdminShell>the users list</AdminShell>);
    expect(screen.getByRole("heading", { name: "This page isn't part of your role" })).toBeInTheDocument();
    expect(screen.queryByText("the users list")).not.toBeInTheDocument();
    expect(sidebar().getByRole("link", { name: "Orders" })).toBeInTheDocument();
  });

  it("covers a screen's inner pages too", () => {
    role = "STAFF";
    pathname = "/admin/analytics/sales";
    render(<AdminShell>sales</AdminShell>);
    expect(screen.getByRole("heading", { name: "This page isn't part of your role" })).toBeInTheDocument();
  });

  it("shows the screen when the role includes it", () => {
    role = "STAFF";
    pathname = "/admin/orders/KF-1001";
    render(<AdminShell>the order</AdminShell>);
    expect(screen.getByText("the order")).toBeInTheDocument();
  });
});

describe("on a phone", () => {
  it("has four tabs and More, each with its full label", () => {
    expect(PHONE_TABS.map((tab) => tab.tab)).toEqual(["Today", "Orders", "Products", "Customers"]);
    render(<AdminShell>page</AdminShell>);
    const bar = tabBar();
    expect(bar.getAllByRole("link").map((link) => link.textContent?.trim())).toEqual([
      "Today",
      "Orders",
      "Products",
      "Customers",
    ]);
    expect(bar.getByRole("button", { name: "More" })).toHaveAttribute("aria-expanded", "false");
  });

  it("marks the current tab", () => {
    render(<AdminShell>page</AdminShell>);
    expect(tabBar().getByRole("link", { name: "Orders" })).toHaveAttribute("aria-current", "page");
    expect(tabBar().getByRole("button", { name: "More" })).not.toHaveAttribute("aria-current");
  });

  it("marks More when the screen is not one of the four", () => {
    pathname = "/admin/blog";
    render(<AdminShell>page</AdminShell>);
    expect(tabBar().getByRole("button", { name: "More" })).toHaveAttribute("aria-current", "page");
  });

  it("opens every group in a sheet from More, and closes it with Escape, focus back on More", async () => {
    render(<AdminShell>page</AdminShell>);
    const more = tabBar().getByRole("button", { name: "More" });
    await userEvent.click(more);

    const sheet = screen.getByRole("dialog", { name: "All screens" });
    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(within(sheet).getByRole("heading", { name: "Website" })).toBeInTheDocument();
    expect(within(sheet).getByRole("link", { name: "Blog" })).toHaveAttribute("href", "/admin/blog");
    expect(sheet.contains(document.activeElement)).toBe(true);

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "All screens" })).not.toBeInTheDocument();
    expect(document.activeElement).toBe(more);
  });

  // P8-F-4: the rail is hidden on a phone, and it held the only sign-out and
  // the only way back to the shop. A shared phone could not sign out.
  it("says who is signed in, and offers the shop and sign-out (P8-F-4)", async () => {
    render(<AdminShell>page</AdminShell>);
    await userEvent.click(tabBar().getByRole("button", { name: "More" }));
    const sheet = within(screen.getByRole("dialog", { name: "All screens" }));

    expect(sheet.getByText("Ada Obi")).toBeInTheDocument();
    expect(sheet.getByText("Administrator")).toBeInTheDocument();
    expect(sheet.getByRole("link", { name: "View the shop" })).toHaveAttribute("href", "/");

    await userEvent.click(sheet.getByRole("button", { name: "Sign out" }));
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it("closes the sheet when a link in it is followed", async () => {
    render(<AdminShell>page</AdminShell>);
    await userEvent.click(tabBar().getByRole("button", { name: "More" }));
    const sheet = screen.getByRole("dialog", { name: "All screens" });
    await userEvent.click(within(sheet).getByRole("link", { name: "Blog" }));
    expect(screen.queryByRole("dialog", { name: "All screens" })).not.toBeInTheDocument();
  });
});

describe("the top bar", () => {
  it("names the signed-in person and role, and links back to the site", () => {
    render(<AdminShell>page</AdminShell>);
    expect(screen.getByText("Ada Obi")).toBeInTheDocument();
    expect(screen.getByText("Administrator")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View the shop" })).toHaveAttribute("href", "/");
  });

  it("offers one search box for orders, products and people", () => {
    render(<AdminShell>page</AdminShell>);
    expect(screen.getByRole("combobox", { name: "Search the back office" })).toBeInTheDocument();
  });

  it("names a found order's stage as the orders list does (P8-F-12)", async () => {
    counts.searchBackOffice.mockResolvedValue({
      orders: [
        {
          order_number: "KF-20261211-00009", customer_name: "Ada Obi", status: "PENDING",
          payment_method: "PAYSTACK", payment_status: "UNPAID", payment_failed: true,
          placed_at: "2026-12-11T09:00:00Z",
        },
      ],
      products: [],
      people: [],
    });
    render(<AdminShell>page</AdminShell>);
    await userEvent.type(screen.getByRole("combobox", { name: "Search the back office" }), "KF-2026");

    const option = await screen.findByRole("option", { name: /KF-20261211-00009/ });
    expect(option).toHaveTextContent("KF-20261211-00009 · Payment failed");
    expect(option).not.toHaveTextContent(/pending/i);
  });
});

describe("the rail's counts", () => {
  it("shows what is waiting beside Orders, Inventory and Applications, and says what each means", async () => {
    render(<AdminShell>page</AdminShell>);
    // Confirmed and processing orders are the packing queue; packed ones are not.
    await waitFor(() => expect(sidebar().getByRole("link", { name: "Orders" })).toHaveAccessibleDescription("7 to pack"));
    expect(sidebar().getByRole("link", { name: "Inventory" })).toHaveAccessibleDescription("5 running low");
    expect(sidebar().getByRole("link", { name: "Applications" })).toHaveAccessibleDescription("2 to review");
    expect(counts.listInventory).toHaveBeenCalledWith({ low_stock: true });
    expect(counts.listStaffApplications).toHaveBeenCalledWith({ status: "PENDING" });
  });

  it("leaves a count out when it fails to load, rather than showing 0", async () => {
    counts.getOrderCounts.mockRejectedValue(new Error("down"));
    render(<AdminShell>page</AdminShell>);
    await waitFor(() => expect(sidebar().getByRole("link", { name: "Inventory" })).toHaveAccessibleDescription("5 running low"));
    expect(sidebar().getByRole("link", { name: "Orders" })).not.toHaveAccessibleDescription(/to pack/);
    expect(sidebar().getByRole("link", { name: "Orders" })).not.toHaveTextContent(/\d/);
  });
});
