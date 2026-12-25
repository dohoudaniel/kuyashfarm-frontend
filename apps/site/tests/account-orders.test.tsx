import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * Orders in the customer area (owner, 16 December 2026; designs "Orders" and
 * "An order on a phone").
 *
 * - Each row says what was ordered, its number, how it is paid, its stage in
 *   the customer's words, and the total.
 * - On a wide screen a row opens the order beside the list; on a phone it opens
 *   the order's page.
 * - An order leads with its payment: what is due, what was taken, and, for an
 *   online payment that did not finish, "Pay ₦X now".
 * - Progress is the six steps from placed to delivered; a cancelled or
 *   refunded order says so instead.
 */

const auth = { isLoading: false, isAuthenticated: true };
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("@kuyash/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@kuyash/api/client")>()),
  hasSessionHint: () => true,
}));

const api = vi.hoisted(() => ({
  listOrders: vi.fn(),
  getOrder: vi.fn(),
  getGuestOrder: vi.fn(),
  startPayment: vi.fn(),
  cancelOrder: vi.fn(),
  reorder: vi.fn(),
}));
vi.mock("@kuyash/api/orders", () => api);
vi.mock("@kuyash/api/guest-order", () => ({ guestEmailFor: () => undefined, rememberGuestOrder: vi.fn() }));
vi.mock("@kuyash/site-kit/store/useCartStore", () => ({ useCartStore: () => vi.fn() }));
vi.mock("@/components/orders/BuyAgainButton", () => ({ BuyAgainButton: () => null }));

const { chromeFor } = await import("@/components/layout/chrome");
const OrdersClient = (await import("@/app/orders/OrdersClient")).default;
const OrderDetailClient = (await import("@/app/orders/[orderNumber]/OrderDetailClient")).default;
const { StoreConfigProvider } = await import("@kuyash/site-kit/contact/StoreConfigContext");
const { paymentFacts } = await import("@/components/account/payment");

function summary(n: string, extra: Record<string, unknown> = {}) {
  return {
    id: n,
    order_number: n,
    status: "PACKED",
    payment_status: "UNPAID",
    payment_method: "COD",
    grand_total: "19500.00",
    currency: "NGN",
    item_count: 1,
    lead_item: "Green lettuce",
    line_count: 1,
    placed_at: "2026-12-16T09:58:49Z",
    ...extra,
  };
}

function full(n: string, extra: Record<string, unknown> = {}) {
  return {
    ...summary(n),
    email: "chioma@example.com",
    subtotal: "4500.00",
    discount_total: "0.00",
    shipping_total: "15000.00",
    tax_total: "0.00",
    shipping_address: { recipient_name: "Chioma", street: "12 Admiralty Way", city: "Lekki", state: "Lagos", phone: "" },
    billing_address: {},
    customer_notes: "",
    is_cancellable: false,
    items: [
      {
        id: "i1",
        product_slug: "green-lettuce",
        product_name_snapshot: "Green lettuce",
        unit_snapshot: "per head",
        quantity: 1,
        unit_price: "4500.00",
        line_total: "4500.00",
      },
    ],
    status_events: [],
    shipments: [],
    ...extra,
  };
}

const page = (results: unknown[]) => ({ count: results.length, next: null, previous: null, results });

let wide = true;
const realLocation = window.location;

beforeEach(() => {
  vi.clearAllMocks();
  auth.isLoading = false;
  auth.isAuthenticated = true;
  wide = true;
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: wide,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  api.listOrders.mockResolvedValue(
    page([
      summary("KF-20261216-00010", { status: "SHIPPED", lead_item: "Fresh strawberries" }),
      summary("KF-20261216-00002", { status: "PENDING", payment_method: "PAYSTACK", lead_item: "Bell peppers", line_count: 3 }),
      summary("KF-20261216-00008", { status: "DELIVERED", payment_status: "PAID", lead_item: "Fresh eggs" }),
      summary("KF-20261216-00006", { status: "REFUNDED", payment_status: "REFUNDED", lead_item: "Free-range chicken" }),
      summary("KF-20261216-00005", { status: "CANCELLED", lead_item: "Cucumbers" }),
      summary("KF-20261216-00001", { status: "PENDING", payment_method: "PAYSTACK", lead_item: undefined, line_count: undefined, item_count: 2 }),
    ]),
  );
  api.getOrder.mockImplementation((n: string) => Promise.resolve(full(n)));
});

afterEach(() => {
  Object.defineProperty(window, "location", { value: realLocation, writable: true, configurable: true });
});

describe("which order pages are in the customer area", () => {
  it("takes the list and each order, but not the printable receipt", () => {
    expect(chromeFor("/orders", "in")).toBe("customer");
    expect(chromeFor("/orders/KF-20261216-00002", "in")).toBe("customer");
    expect(chromeFor("/orders/KF-20261216-00002/receipt", "in")).toBe("public");
    // A guest looking up their order keeps the public site.
    expect(chromeFor("/orders/KF-20261216-00002", "out")).toBe("public");
  });
});

describe("the list", () => {
  it("names what was ordered, how it is paid, and where it is", async () => {
    render(<OrdersClient />);
    const list = await screen.findByRole("list", { name: "Your orders" });

    const strawberries = within(list).getByRole("link", { name: /Fresh strawberries/ });
    expect(strawberries).toHaveAttribute("href", "/orders/KF-20261216-00010");
    expect(strawberries).toHaveTextContent("KF-20261216-00010, pay on delivery");
    expect(strawberries).toHaveTextContent("On the way");
    expect(strawberries).toHaveTextContent("₦19,500.00");

    const peppers = within(list).getByRole("link", { name: /Bell peppers and 2 more/ });
    expect(peppers).toHaveTextContent("payment not finished");
    expect(peppers).toHaveTextContent("Waiting for payment");

    expect(within(list).getByRole("link", { name: /Fresh eggs/ })).toHaveTextContent("paid");
    expect(within(list).getByRole("link", { name: /Free-range chicken/ })).toHaveTextContent("refunded");
    expect(within(list).getByRole("link", { name: /Cucumbers/ })).toHaveTextContent("not charged");
    // Before the API names the items, a row still reads.
    expect(within(list).getByRole("link", { name: /2 items/ })).toHaveAttribute("href", "/orders/KF-20261216-00001");
  });

  it("on a wide screen, opens the first order beside the list, and another on a click", async () => {
    render(<OrdersClient />);
    const panel = await screen.findByRole("region", { name: "KF-20261216-00010" });
    expect(api.getOrder).toHaveBeenCalledWith("KF-20261216-00010");
    expect(screen.getByRole("link", { name: /Fresh strawberries/ })).toHaveAttribute("aria-current", "true");
    expect(within(panel).getByRole("region", { name: "Payment" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("link", { name: /Fresh eggs/ }));
    expect(await screen.findByRole("region", { name: "KF-20261216-00008" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Fresh eggs/ })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: /Fresh strawberries/ })).not.toHaveAttribute("aria-current");
  });

  it("on a phone, shows no panel: a row is a plain link to the order", async () => {
    wide = false;
    render(<OrdersClient />);
    await screen.findByRole("list", { name: "Your orders" });
    expect(screen.queryByRole("region", { name: /KF-/ })).not.toBeInTheDocument();
    expect(api.getOrder).not.toHaveBeenCalled();
  });
});

describe("what an order says about paying", () => {
  const order = (status: string, payment_status: string, payment_method: string) =>
    full("KF-1", { status, payment_status, payment_method, grand_total: "24000.00" }) as never;

  it("covers every case in the customer's words", () => {
    expect(paymentFacts(order("PENDING", "UNPAID", "PAYSTACK"))).toMatchObject({
      pill: "Waiting for payment",
      tone: "warning",
      canPay: true,
      method: "Online with Paystack",
    });
    expect(paymentFacts(order("PENDING", "UNPAID", "PAYSTACK")).sentence).toMatch(/did not finish, so nothing was taken/);
    expect(paymentFacts(order("SHIPPED", "UNPAID", "COD"))).toMatchObject({
      pill: "Pay on delivery",
      canPay: false,
      sentence: "Have ₦24,000.00 ready in cash for the driver.",
    });
    expect(paymentFacts(order("DELIVERED", "PAID", "COD")).sentence).toBe("Paid in cash to our driver on delivery.");
    expect(paymentFacts(order("DELIVERED", "PAID", "PAYSTACK")).sentence).toBe("Paid online. Thank you.");
    expect(paymentFacts(order("REFUNDED", "REFUNDED", "PAYSTACK"))).toMatchObject({ pill: "Refunded", tone: "neutral" });
    expect(paymentFacts(order("CANCELLED", "REFUND_PENDING", "PAYSTACK"))).toMatchObject({ pill: "Refund on its way" });
    expect(paymentFacts(order("SHIPPED", "PARTIALLY_REFUNDED", "PAYSTACK"))).toMatchObject({ pill: "Partly refunded" });
    expect(paymentFacts(order("PENDING", "AUTHORIZED", "PAYSTACK"))).toMatchObject({ pill: "Being confirmed", canPay: false });
    expect(paymentFacts(order("CANCELLED", "UNPAID", "COD"))).toMatchObject({
      pill: "Not charged",
      sentence: "Nothing was charged for this order.",
    });
  });
});

describe("one order", () => {
  it("leads with the payment, and offers to pay an unfinished online payment", async () => {
    const location = { href: "" };
    Object.defineProperty(window, "location", { value: location, writable: true, configurable: true });
    api.getOrder.mockResolvedValue(
      full("KF-20261216-00002", { status: "PENDING", payment_method: "PAYSTACK", grand_total: "24000.00", is_cancellable: true }),
    );
    let finish: (value: unknown) => void = () => {};
    api.startPayment.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<OrderDetailClient orderNumber="KF-20261216-00002" />);

    const payment = await screen.findByRole("region", { name: "Payment" });
    expect(payment).toHaveTextContent("Waiting for payment");
    expect(payment).toHaveTextContent("Card, bank transfer or USSD");
    await userEvent.click(within(payment).getByRole("button", { name: "Pay ₦24,000.00 now" }));

    // While Paystack is being asked for: say so, and do not take a second press.
    const busy = within(payment).getByRole("button", { name: /Opening Paystack/ });
    expect(busy).toBeDisabled();
    expect(payment).toHaveTextContent("Stay on this page; Paystack opens in a moment.");
    finish({ authorization_url: "https://checkout.paystack.com/abc", reference: "r", access_code: "a" });
    await waitFor(() => expect(location.href).toBe("https://checkout.paystack.com/abc"));
  });

  it("shows the six steps, with the current one marked", async () => {
    api.getOrder.mockResolvedValue(full("KF-20261216-00010", { status: "SHIPPED" }));
    render(<OrderDetailClient orderNumber="KF-20261216-00010" />);
    const progress = await screen.findByRole("list", { name: "Progress" });
    const steps = within(progress).getAllByRole("listitem");
    expect(steps.map((step) => step.textContent)).toEqual([
      expect.stringContaining("Placed"),
      expect.stringContaining("Confirmed"),
      expect.stringContaining("Being prepared"),
      expect.stringContaining("Packed"),
      expect.stringContaining("On the way"),
      expect.stringContaining("Delivered"),
    ]);
    expect(steps[4]).toHaveAttribute("aria-current", "step");
    expect(steps[5]).not.toHaveAttribute("aria-current");
  });

  it("says a refunded order was refunded, instead of the steps", async () => {
    api.getOrder.mockResolvedValue(full("KF-20261216-00006", { status: "REFUNDED", payment_status: "REFUNDED" }));
    render(<OrderDetailClient orderNumber="KF-20261216-00006" />);
    expect(await screen.findByText("We refunded this order. The money goes back the way you paid.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Progress" })).not.toBeInTheDocument();
  });

  it("offers help with the order", async () => {
    render(<OrderDetailClient orderNumber="KF-20261216-00010" />);
    expect(await screen.findByRole("link", { name: "Get help with this order" })).toHaveAttribute(
      "href",
      "/contact?order=KF-20261216-00010",
    );
  });
});

describe("an unfinished payment is said once", () => {
  it("names the stage in the header and leaves 'Waiting for payment' to the payment block", async () => {
    api.getOrder.mockResolvedValue(full("KF-20261216-00002", { status: "PENDING", payment_method: "PAYSTACK" }));
    render(<OrderDetailClient orderNumber="KF-20261216-00002" />);
    const payment = await screen.findByRole("region", { name: "Payment" });
    expect(screen.getAllByText("Waiting for payment")).toHaveLength(1);
    expect(within(payment).getByText("Waiting for payment")).toBeInTheDocument();
    expect(screen.getByText("Not confirmed")).toBeInTheDocument();
  });
});

describe("when it arrives, and what to do if it is wrong (A4 UX-8)", () => {
  const shipment = (extra: Record<string, unknown> = {}) => ({
    carrier: "Kuyash van",
    tracking_number: "VAN-1",
    tracking_url: "",
    estimated_delivery: "2027-01-08",
    shipped_at: "2027-01-06T09:00:00Z",
    delivered_at: null,
    ...extra,
  });
  const show = async (extra: Record<string, unknown>, deliveryDays = "Tuesdays and Fridays") => {
    api.getOrder.mockResolvedValue(full("KF-20261216-00010", extra));
    render(
      <StoreConfigProvider config={{ delivery_days: deliveryDays } as never}>
        <OrderDetailClient orderNumber="KF-20261216-00010" />
      </StoreConfigProvider>,
    );
    await screen.findByRole("region", { name: "Payment" });
  };

  it("shows the date staff gave", async () => {
    await show({ status: "SHIPPED", shipments: [shipment()] });
    expect(screen.getByText(/^Expected Friday,? 8 January 2027$/)).toBeInTheDocument();
    expect(screen.queryByText(/We deliver on/)).not.toBeInTheDocument();
  });

  it("names our own driver and their phone, with nothing to track (A4 UX-7)", async () => {
    const van = { carrier: "Kuyash own fleet — Musa Bello", tracking_number: "", driver_name: "Musa Bello", driver_phone: "08035550142" };
    await show({ status: "SHIPPED", shipments: [shipment(van)] });
    expect(screen.getByText("On our own van, with Musa Bello")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Call 08035550142" })).toHaveAttribute("href", expect.stringMatching(/^tel:/));
    expect(screen.getByText(/^Expected Friday/)).toBeInTheDocument();
    expect(screen.queryByText(/own fleet/)).not.toBeInTheDocument();
  });

  it("gives the usual delivery days until there is a date", async () => {
    await show({ status: "PACKED" });
    expect(screen.getByText("Usual delivery days: Tuesdays and Fridays")).toBeInTheDocument();
  });

  it.each([
    ["it has arrived", { status: "DELIVERED", shipments: [shipment({ delivered_at: "2027-01-08T10:00:00Z" })] }],
    ["it was cancelled", { status: "CANCELLED" }],
    ["it is not paid for yet", { status: "PENDING", payment_method: "PAYSTACK" }],
  ])("says neither once %s", async (_when, extra) => {
    await show(extra);
    expect(screen.queryByText(/^Expected|^Usual delivery days/)).not.toBeInTheDocument();
  });

  it("invents nothing when the store has set no days", async () => {
    await show({ status: "PACKED" }, "");
    expect(screen.queryByText(/^Usual delivery days/)).not.toBeInTheDocument();
  });

  it.each(["SHIPPED", "DELIVERED"])("says how long there is to report a problem, and carries the order number (%s)", async (status) => {
    await show({ status });
    expect(screen.getByText(/damaged or wrong/i)).toHaveTextContent("within 24 hours");
    expect(screen.getByRole("link", { name: "Report a problem" })).toHaveAttribute("href", "/contact?order=KF-20261216-00010");
  });

  it("does not offer it before anything has been sent", async () => {
    await show({ status: "PACKED" });
    expect(screen.queryByRole("link", { name: "Report a problem" })).not.toBeInTheDocument();
  });
});
