import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { OrderSummary } from "@kuyash/api/types";

/**
 * The signed-in customer area (owner, 16 December 2026; design approved on the
 * Claude Design canvas "Kuyash customer area").
 *
 * A signed-in customer gets their own pages inside a shell: a sidebar on wide
 * screens, a bottom tab bar on phones, and a slim top bar. They no longer land
 * on the public home page. The public site stays one link away.
 */

const auth = vi.hoisted(() => ({
  value: {
    user: { full_name: "Chioma Customer", email: "chioma@example.com", account_type: "RETAIL", avatar: null } as Record<string, unknown> | null,
    isAuthenticated: true,
    isLoading: false,
    logout: vi.fn(),
  },
}));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth.value }));

const nav = vi.hoisted(() => ({ pathname: "/account" }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const orders = vi.hoisted(() => ({ listOrders: vi.fn() }));
vi.mock("@kuyash/api/orders", () => orders);

const hint = vi.hoisted(() => ({ value: true }));
vi.mock("@kuyash/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@kuyash/api/client")>()),
  hasSessionHint: () => hint.value,
}));

vi.mock("@kuyash/site-kit/notifications/NotificationBell", () => ({
  NotificationBell: () => <button type="button">Notifications</button>,
}));
vi.mock("@/components/cart/CartDrawer", () => ({ default: () => null }));
vi.mock("@/components/layout/Navbar", () => ({ Navbar: () => <header>Public header</header> }));
vi.mock("@/components/layout/Footer", () => ({ Footer: () => <footer>Public footer</footer> }));
vi.mock("@/components/layout/RouteProgress", () => ({ RouteProgress: () => null }));
vi.mock("@/components/layout/ApiStatusBanner", () => ({ ApiStatusBanner: () => null }));
vi.mock("@/components/layout/PageTransition", () => ({
  PageTransition: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const { chromeFor } = await import("@/components/layout/chrome");
const { isWaitingForPayment } = await import("@/components/account/waiting");
const { SiteChrome } = await import("@/components/layout/SiteChrome");

function summary(number: string, extra: Record<string, unknown> = {}): OrderSummary {
  return {
    id: number,
    order_number: number,
    status: "PENDING",
    payment_status: "UNPAID",
    payment_method: "PAYSTACK",
    grand_total: "24000.00",
    currency: "NGN",
    item_count: 1,
    placed_at: "2026-12-16T09:58:49Z",
    ...extra,
  } as OrderSummary;
}

beforeEach(() => {
  nav.pathname = "/account";
  hint.value = true;
  auth.value = {
    user: { full_name: "Chioma Customer", email: "chioma@example.com", account_type: "RETAIL", avatar: null },
    isAuthenticated: true,
    isLoading: false,
    logout: vi.fn(),
  };
  orders.listOrders.mockReset();
  orders.listOrders.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
});

describe("which chrome a page gets", () => {
  it.each([
    ["/account", "in", "customer"],
    ["/account", "unknown", "customer"],
    ["/account", "out", "public"],
    ["/", "in", "public"],
    ["/about", "in", "public"],
    ["/accounts", "in", "public"],
    ["/admin", "in", "bare"],
    ["/driver/run", "out", "bare"],
  ] as const)("%s, session %s: %s", (path, session, chrome) => {
    expect(chromeFor(path, session)).toBe(chrome);
  });
});

describe("an order waiting for payment", () => {
  it("is an unfinished card payment", () => {
    expect(isWaitingForPayment(summary("KF-1"))).toBe(true);
  });

  it.each([
    ["a new cash order", { payment_method: "COD" }],
    ["a paid order", { payment_status: "PAID" }],
    ["a confirmed order", { status: "CONFIRMED" }],
    ["a cancelled order", { status: "CANCELLED" }],
  ])("is not %s", (_name, extra) => {
    expect(isWaitingForPayment(summary("KF-1", extra))).toBe(false);
  });
});

describe("the shell", () => {
  it("wraps a customer page in the sidebar, top bar and tab bar instead of the public header", async () => {
    render(
      <SiteChrome>
        <h1>Home</h1>
      </SiteChrome>,
    );

    expect(screen.queryByText("Public header")).not.toBeInTheDocument();
    expect(screen.queryByText("Public footer")).not.toBeInTheDocument();
    const sidebar = screen.getByRole("navigation", { name: "Your account" });
    expect(within(sidebar).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(within(sidebar).getByRole("link", { name: /^Orders/ })).toHaveAttribute("href", "/orders");
    expect(within(sidebar).getByRole("link", { name: "Saved" })).toHaveAttribute("href", "/saved");
    expect(within(sidebar).getByRole("link", { name: "My classes" })).toHaveAttribute("href", "/academy/dashboard");
    expect(within(sidebar).getByRole("link", { name: "View the public site" })).toHaveAttribute("href", "/");
    expect(within(sidebar).getByText("Chioma Customer")).toBeInTheDocument();
    expect(within(sidebar).getByText("Retail account")).toBeInTheDocument();

    const tabs = screen.getByRole("navigation", { name: "Your account, quick links" });
    expect(within(tabs).getAllByRole("link").map((link) => link.textContent?.trim())).toEqual([
      "Home",
      "Shop",
      "Orders",
      "Academy",
      "Account",
    ]);
    expect(within(tabs).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");

    expect(screen.getByRole("heading", { name: "Home" })).toBeInTheDocument();
    expect(document.getElementById("main-content")).toHaveAttribute("tabindex", "-1");
    await waitFor(() => expect(orders.listOrders).toHaveBeenCalled());
  });

  it("keeps the skip link first", () => {
    const { container } = render(
      <SiteChrome>
        <h1>Home</h1>
      </SiteChrome>,
    );
    expect(container.querySelector("a")).toHaveTextContent(/skip to main content/i);
  });

  it("counts orders waiting for payment on Orders, in words for screen readers", async () => {
    orders.listOrders.mockResolvedValue({
      count: 3,
      next: null,
      previous: null,
      results: [summary("KF-2"), summary("KF-1"), summary("KF-0", { payment_method: "COD" })],
    });
    render(
      <SiteChrome>
        <h1>Home</h1>
      </SiteChrome>,
    );

    const sidebar = screen.getByRole("navigation", { name: "Your account" });
    await waitFor(() =>
      expect(within(sidebar).getByRole("link", { name: "Orders, 2 waiting for payment" })).toBeInTheDocument(),
    );
    const tabs = screen.getByRole("navigation", { name: "Your account, quick links" });
    expect(within(tabs).getByRole("link", { name: "Orders, 2 waiting for payment" })).toBeInTheDocument();
    expect(orders.listOrders).toHaveBeenCalledWith(1, ["PENDING"]);
  });

  it("signs out from the sidebar", async () => {
    render(
      <SiteChrome>
        <h1>Home</h1>
      </SiteChrome>,
    );
    const sidebar = screen.getByRole("navigation", { name: "Your account" });
    await userEvent.click(within(sidebar).getByRole("button", { name: "Sign out" }));
    expect(auth.value.logout).toHaveBeenCalled();
  });

  it("falls back to the public chrome once it is clear nobody is signed in", () => {
    auth.value = { user: null, isAuthenticated: false, isLoading: false, logout: vi.fn() };
    hint.value = false;
    render(
      <SiteChrome>
        <h1>Sign in to see your account</h1>
      </SiteChrome>,
    );
    expect(screen.getByText("Public header")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Your account" })).not.toBeInTheDocument();
    expect(orders.listOrders).not.toHaveBeenCalled();
  });

  it("leaves public pages alone for a signed-in customer", () => {
    nav.pathname = "/about";
    render(
      <SiteChrome>
        <h1>About</h1>
      </SiteChrome>,
    );
    expect(screen.getByText("Public header")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Your account" })).not.toBeInTheDocument();
  });
});
