import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * Home in the customer area, `/account` (design: "Home (where a customer lands
 * after signing in)"). Everything on it is the customer's own data from the
 * API; an empty part says so plainly and offers the next step.
 */

const auth = vi.hoisted(() => ({
  value: {
    user: { full_name: "Chioma Customer", email: "chioma@example.com", account_type: "RETAIL" } as Record<string, unknown> | null,
    isAuthenticated: true,
    isLoading: false,
  },
}));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth.value }));
vi.mock("next/navigation", () => ({ usePathname: () => "/account", useRouter: () => ({ push: vi.fn() }) }));

const hint = vi.hoisted(() => ({ value: true }));
vi.mock("@kuyash/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@kuyash/api/client")>()),
  hasSessionHint: () => hint.value,
}));

const api = vi.hoisted(() => ({
  listOrders: vi.fn(),
  reorder: vi.fn(),
  myRegistrations: vi.fn(),
  listWishlist: vi.fn(),
  listAddresses: vi.fn(),
}));
vi.mock("@kuyash/api/orders", () => ({ listOrders: api.listOrders, reorder: api.reorder }));
vi.mock("@kuyash/api/academy", () => ({ myRegistrations: api.myRegistrations }));
vi.mock("@kuyash/api/wishlist", () => ({ listWishlist: api.listWishlist }));
vi.mock("@kuyash/api/auth", () => ({ listAddresses: api.listAddresses }));

const cart = vi.hoisted(() => ({ add: vi.fn(), load: vi.fn(), set: vi.fn() }));
vi.mock("@kuyash/site-kit/store/useCartStore", () => ({
  useCartStore: (pick: (state: unknown) => unknown) =>
    pick({ add: cart.add, load: cart.load, setCart: cart.set, cart: null }),
}));
const drawer = vi.hoisted(() => ({ open: vi.fn() }));
vi.mock("@/lib/store/useCartDrawer", () => ({
  useCartDrawer: (pick: (state: unknown) => unknown) => pick({ open: drawer.open }),
}));

const { AccountAreaProvider } = await import("@/components/account/AccountContext");
const { AccountHome } = await import("@/app/account/AccountHome");

function order(number: string, extra: Record<string, unknown> = {}) {
  return {
    id: number,
    order_number: number,
    status: "PACKED",
    payment_status: "UNPAID",
    payment_method: "COD",
    grand_total: "19500.00",
    currency: "NGN",
    item_count: 1,
    placed_at: "2026-12-16T09:58:49Z",
    ...extra,
  };
}

const page = (results: unknown[]) => ({ count: results.length, next: null, previous: null, results });

function product(name: string, slug: string, extra: Record<string, unknown> = {}) {
  return {
    id: slug,
    name,
    slug,
    category_slug: "grains",
    unit: "per kg",
    unit_price: "7000.00",
    primary_image: null,
    stock_status: "IN_STOCK",
    available_stock: 10,
    ...extra,
  };
}

let byStatus: Record<string, unknown[]>;

beforeEach(() => {
  hint.value = true;
  auth.value = {
    user: { full_name: "Chioma Customer", email: "chioma@example.com", account_type: "RETAIL" },
    isAuthenticated: true,
    isLoading: false,
  };
  byStatus = {
    PENDING: [
      order("KF-20261216-00002", { status: "PENDING", payment_method: "PAYSTACK", grand_total: "24000.00" }),
      order("KF-20261216-00001", { status: "PENDING", payment_method: "PAYSTACK", grand_total: "19000.00" }),
    ],
    CONFIRMED: [
      order("KF-20261216-00012"),
      order("KF-20261216-00010", { status: "SHIPPED", grand_total: "27000.00" }),
    ],
    DELIVERED: [order("KF-20261216-00008", { status: "DELIVERED", payment_status: "PAID", grand_total: "24500.00" })],
  };
  api.listOrders.mockReset();
  api.listOrders.mockImplementation((_page: number, statuses: string[]) => Promise.resolve(page(byStatus[statuses[0]] ?? [])));
  api.reorder.mockReset();
  api.reorder.mockResolvedValue({ item_count: 1 });
  api.myRegistrations.mockReset();
  api.myRegistrations.mockResolvedValue([
    {
      id: "r1",
      reference: "KFA-261216-BG74",
      class_title: "Layer management (audit)",
      class_slug: "audit-open-class",
      scheduled_date: "2099-12-30T09:00:00Z",
      price: "0.00",
      status: "CONFIRMED",
    },
  ]);
  api.listWishlist.mockReset();
  api.listWishlist.mockResolvedValue([
    { id: "w1", product: product("Brown Rice", "brown-rice"), created_at: "" },
    { id: "w2", product: product("Bell Peppers", "bell-peppers", { unit_price: "9000.00" }), created_at: "" },
    { id: "w3", product: product("Bananas", "bananas", { unit: "per bunch", unit_price: "4000.00" }), created_at: "" },
    { id: "w4", product: product("Organic Wheat", "organic-wheat", { stock_status: "OUT_OF_STOCK", available_stock: 0 }), created_at: "" },
  ]);
  api.listAddresses.mockReset();
  api.listAddresses.mockResolvedValue({
    count: 1,
    results: [{ id: "a1", label: "Home", street: "12 Palm Avenue", city: "Lagos", state: "Lagos", is_default: true }],
  });
  cart.add.mockReset();
  cart.add.mockResolvedValue(true);
  cart.load.mockReset();
  drawer.open.mockReset();
});

function show(signedIn = true) {
  return render(
    <AccountAreaProvider signedIn={signedIn}>
      <AccountHome />
    </AccountAreaProvider>,
  );
}

describe("Home", () => {
  it("greets the customer by first name and offers the market", async () => {
    show();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Chioma$/);
    // The market inside the account (part B), not the public landing page.
    expect(screen.getByRole("link", { name: "Shop the market" })).toHaveAttribute("href", "/shop");
    // Confirmed and packed orders are not on the road yet; the line says so.
    expect(await screen.findByText(/Two orders are being prepared or on their way\./)).toBeInTheDocument();
  });

  it("says which orders wait for payment and leads to paying", async () => {
    show();
    const banner = await screen.findByRole("region", { name: "Two orders are waiting for payment" });
    expect(banner).toHaveTextContent("KF-20261216-00002");
    expect(banner).toHaveTextContent("KF-20261216-00001");
    expect(banner).toHaveTextContent(/nothing was taken/i);
    expect(within(banner).getByRole("link", { name: "Finish paying" })).toHaveAttribute("href", "/orders");
  });

  it("goes straight to the one order when only one waits", async () => {
    byStatus.PENDING = [byStatus.PENDING[0]];
    show();
    const banner = await screen.findByRole("region", { name: "One order is waiting for payment" });
    expect(within(banner).getByRole("link", { name: "Finish paying" })).toHaveAttribute(
      "href",
      "/orders/KF-20261216-00002",
    );
  });

  it("shows no reminder when nothing waits, even with a new cash order", async () => {
    byStatus.PENDING = [order("KF-3", { status: "PENDING" })];
    show();
    await screen.findByText("KF-20261216-00012");
    expect(screen.queryByText(/waiting for payment/i)).not.toBeInTheDocument();
  });

  it("lists the orders on their way with their stage and total", async () => {
    show();
    const list = await screen.findByRole("region", { name: "On the way" });
    const first = await within(list).findByRole("link", { name: /KF-20261216-00012/ });
    expect(first).toHaveAttribute("href", "/orders/KF-20261216-00012");
    expect(first).toHaveTextContent("Packed");
    expect(first).toHaveTextContent("₦19,500");
    expect(first).toHaveTextContent(/pay .* in cash when it arrives/i);
    expect(within(list).getByRole("link", { name: /KF-20261216-00010/ })).toHaveTextContent("On the way");
    expect(api.listOrders).toHaveBeenCalledWith(1, ["CONFIRMED", "PROCESSING", "PACKED", "SHIPPED"]);
  });

  it("says when nothing is on the way", async () => {
    byStatus.CONFIRMED = [];
    show();
    const list = await screen.findByRole("region", { name: "On the way" });
    expect(await within(list).findByText(/nothing on the way/i)).toBeInTheDocument();
  });

  it("shows the next class booked", async () => {
    show();
    const card = await screen.findByRole("region", { name: "Your next class" });
    expect(await within(card).findByText("Layer management (audit)")).toBeInTheDocument();
    expect(card).toHaveTextContent("KFA-261216-BG74");
    expect(within(card).getByRole("link", { name: "View booking" })).toHaveAttribute("href", "/academy/dashboard");
  });

  it("offers a class when none is booked", async () => {
    api.myRegistrations.mockResolvedValue([]);
    show();
    const card = await screen.findByRole("region", { name: "Your next class" });
    expect(await within(card).findByRole("link", { name: "Find a class" })).toHaveAttribute("href", "/academy");
  });

  it("shows where orders are delivered", async () => {
    show();
    const card = await screen.findByRole("region", { name: "Delivering to" });
    expect(await within(card).findByText(/12 Palm Avenue/)).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "Change address" })).toHaveAttribute("href", "/profile#addresses");
  });

  it("asks for an address when there is none", async () => {
    api.listAddresses.mockResolvedValue({ count: 0, results: [] });
    show();
    const card = await screen.findByRole("region", { name: "Delivering to" });
    expect(await within(card).findByRole("link", { name: "Add an address" })).toBeInTheDocument();
  });

  it("shows three saved products and adds one to the cart", async () => {
    show();
    const saved = await screen.findByRole("region", { name: "Saved for later" });
    expect(await within(saved).findByText("Brown Rice")).toBeInTheDocument();
    // The API's unit already reads "per kg".
    expect(within(saved).getByText("₦7,000.00 per kg")).toBeInTheDocument();
    expect(within(saved).queryByText("Organic Wheat")).not.toBeInTheDocument();
    expect(within(saved).getByRole("link", { name: "See all 4" })).toHaveAttribute("href", "/saved");

    await userEvent.click(within(saved).getByRole("button", { name: "Add Bell Peppers to cart" }));
    expect(cart.add).toHaveBeenCalledWith("bell-peppers", 1);
  });

  it("orders the last delivered order again and opens the cart", async () => {
    show();
    const again = await screen.findByRole("button", { name: /Order again/ });
    expect(again).toHaveTextContent("KF-20261216-00008");
    await userEvent.click(again);
    await waitFor(() => expect(api.reorder).toHaveBeenCalledWith("KF-20261216-00008"));
    expect(cart.load).toHaveBeenCalled();
    expect(drawer.open).toHaveBeenCalled();
  });

  it("offers wholesale prices to a retail account only", async () => {
    const { unmount } = show();
    expect(await screen.findByRole("link", { name: /Get wholesale prices/ })).toHaveAttribute("href", "/become-wholesaler");
    unmount();
    auth.value = { ...auth.value, user: { full_name: "Chioma Customer", account_type: "WHOLESALE_VERIFIED" } };
    show();
    await screen.findByRole("region", { name: "On the way" });
    expect(screen.queryByRole("link", { name: /Get wholesale prices/ })).not.toBeInTheDocument();
  });

  it("asks a signed-out visitor to sign in, coming back here", () => {
    auth.value = { user: null, isAuthenticated: false, isLoading: false };
    hint.value = false;
    show(false);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login?next=%2Faccount");
    expect(api.listOrders).not.toHaveBeenCalled();
  });
});
