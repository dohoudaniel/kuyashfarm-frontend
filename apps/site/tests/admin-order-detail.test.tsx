import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";
import { abilitiesOf } from "./accounts";

/**
 * One order's page in the back office (spec 23 SA-7, approved; built in
 * SA-8c). Carries over the per-order protections the list used to hold:
 * the server's refusal shown as-is, cash recorded only after confirming, and
 * refunds for administrators on orders that took money.
 */

const api = vi.hoisted(() => ({
  getStaffOrder: vi.fn(),
  getSettings: vi.fn(),
  listRuns: vi.fn(),
  addStop: vi.fn(),
  setOrderStatus: vi.fn(),
  recordCash: vi.fn(),
  recordRefusedDelivery: vi.fn(),
  refundOrder: vi.fn(),
  recordShipment: vi.fn(),
  resendConfirmation: vi.fn(),
}));
vi.mock("@kuyash/api/admin", () => api);

let role = "ADMIN";
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ user: { role, abilities: abilitiesOf(role) } }),
}));

const OrderDetailClient = (await import("@kuyash/backoffice/orders/OrderDetailClient")).default;

function order(extra: Record<string, unknown> = {}) {
  return {
    id: "o1",
    order_number: "KF-20261210-00038",
    status: "PENDING",
    payment_status: "UNPAID",
    payment_method: "COD",
    currency: "NGN",
    grand_total: "17200.00",
    subtotal: "16000.00",
    shipping_total: "1200.00",
    tax_total: "0.00",
    discount_total: "0.00",
    email: "ifeoma@example.com",
    placed_at: "2026-12-10T09:50:00Z",
    customer_notes: "Please call when you reach the junction. The gate is blue.",
    shipping_address: {
      recipient_name: "Ifeoma Nwosu",
      street: "12 Market Road",
      city: "Uke Karu",
      state: "Nasarawa",
      phone: "0803 555 0142",
    },
    billing_address: null,
    items: [
      {
        id: "i1", product_name_snapshot: "Fresh Eggs", product_slug: "fresh-eggs", sku_snapshot: "EGG",
        unit_snapshot: "crate", unit_price: "4800.00", quantity: 2, line_total: "9600.00", image_snapshot: null,
      },
    ],
    payments: [],
    shipments: [],
    status_events: [],
    disputes: [],
    delivery: null,
    customer: { user_id: "u1", full_name: "Ifeoma Nwosu", customer_since: "2026-03-02T00:00:00Z", earlier_orders: 2 },
    is_cancellable: true,
    ...extra,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  role = "ADMIN";
  api.getStaffOrder.mockResolvedValue(order());
  api.getSettings.mockResolvedValue({ packing_cutoff: "14:00:00" });
  api.listRuns.mockResolvedValue([
    {
      id: "r1", name: "Run 1 · Abuja", departs_at: "14:05:00", driver: "d1", driver_name: "Emeka",
      scheduled_for: "2026-12-11", status: "PLANNED", stops: [], stop_count: 0,
    },
  ]);
  api.setOrderStatus.mockResolvedValue({});
  api.recordCash.mockResolvedValue({});
  api.addStop.mockResolvedValue({});
});

describe("an order's page", () => {
  it("says an order that does not exist cannot be found, with its number", async () => {
    // It showed only the API's "No Order matches the given query.", without a heading.
    api.getStaffOrder.mockRejectedValue(new ApiError("No Order matches the given query.", 404));
    render(<OrderDetailClient orderNumber="KF-20261210-99999" />);

    expect(await screen.findByRole("heading", { level: 1, name: "We couldn't find that order" })).toBeInTheDocument();
    expect(screen.getByText(/KF-20261210-99999/)).toBeInTheDocument();
    expect(screen.queryByText(/matches the given query/)).toBeNull();
    expect(screen.getByRole("link", { name: "Orders" })).toBeInTheDocument();
  });

  it("does not call an order missing when it could not be loaded", async () => {
    api.getStaffOrder.mockRejectedValue(new ApiError("Something went wrong on our side.", 500));
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side.");
    expect(screen.getByRole("heading", { level: 1, name: "This order could not be loaded" })).toBeInTheDocument();
    expect(screen.queryByText(/couldn't find/)).toBeNull();
  });

  it("heads with the customer, the stage, the number and how they pay", async () => {
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    expect(await screen.findByRole("heading", { level: 1, name: "Ifeoma Nwosu’s order" })).toBeInTheDocument();
    expect(screen.getByText("To confirm")).toHaveClass("bg-tone-warning-bg");
    expect(screen.getByText("KF-20261210-00038")).toBeInTheDocument();
    expect(screen.getByText(/cash on delivery/)).toBeInTheDocument();
    expect(api.getStaffOrder).toHaveBeenCalledWith("KF-20261210-00038");
  });

  it("shows the items, the cash to collect and the customer's note", async () => {
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    const items = await screen.findByRole("region", { name: /items/i });
    expect(within(items).getByText("Fresh Eggs")).toBeInTheDocument();
    expect(within(items).getByText("₦4,800.00 a crate")).toBeInTheDocument();
    expect(within(items).getByText("To collect in cash")).toBeInTheDocument();
    expect(within(items).getByText("₦17,200.00")).toBeInTheDocument();
    expect(within(items).getByText(/the gate is blue/i)).toBeInTheDocument();
  });

  it("asks for no cash on a cancelled cash order (P8-F-12)", async () => {
    api.getStaffOrder.mockResolvedValue(order({ status: "CANCELLED", is_cancellable: false }));
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    const items = await screen.findByRole("region", { name: /items/i });
    expect(within(items).queryByText("To collect in cash")).toBeNull();
    expect(within(items).getByText("Total")).toBeInTheDocument();
  });

  it("says packing has started in the words the badge uses (P8-F-12)", async () => {
    api.getStaffOrder.mockResolvedValue(order({ status: "CONFIRMED" }));
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    await userEvent.click(await screen.findByRole("button", { name: "Start packing" }));
    expect(api.setOrderStatus).toHaveBeenCalledWith("KF-20261210-00038", "PROCESSING");
    expect(await screen.findByText("KF-20261210-00038 is being packed.")).toBeInTheDocument();
    expect(screen.queryByText(/is now processing/i)).toBeNull();
  });

  it("marks where the order is on its way, with no delivery estimate", async () => {
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    const progress = await screen.findByRole("region", { name: "Progress" });
    const steps = within(progress).getAllByRole("listitem");
    expect(steps.map((step) => step.textContent)).toEqual([
      expect.stringContaining("Placed"),
      expect.stringContaining("Waiting on you"),
      expect.stringContaining("Pack"),
      expect.stringContaining("On the road"),
      expect.stringContaining("Delivered"),
    ]);
    expect(steps[1]).toHaveAttribute("aria-current", "step");
    expect(progress).not.toHaveTextContent(/about/i);
  });

  it("gives the customer's phone as call and WhatsApp links", async () => {
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    expect(await screen.findByRole("link", { name: "Call Ifeoma" })).toHaveAttribute("href", "tel:08035550142");
    expect(screen.getByRole("link", { name: "Message Ifeoma on WhatsApp" })).toHaveAttribute(
      "href",
      expect.stringContaining("wa.me/"),
    );
  });

  it("offers the next move and shows the server's refusal as-is", async () => {
    api.setOrderStatus.mockRejectedValue(new ApiError("Cannot move an order from PENDING to CONFIRMED.", 400));
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    await userEvent.click(await screen.findByRole("button", { name: "Confirm order" }));
    expect(api.setOrderStatus).toHaveBeenCalledWith("KF-20261210-00038", "CONFIRMED");
    expect(await screen.findByRole("alert")).toHaveTextContent(/cannot move an order/i);
  });

  it("cancels only after asking", async () => {
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    await userEvent.click(await screen.findByRole("button", { name: "Cancel order" }));
    const dialog = screen.getByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Keep it" }));
    expect(api.setOrderStatus).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Cancel order" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel order" }));
    await waitFor(() => expect(api.setOrderStatus).toHaveBeenCalledWith("KF-20261210-00038", "CANCELLED"));
  });

  it("says a pending order must be confirmed before it can go on a run", async () => {
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    const delivery = await screen.findByRole("region", { name: "Delivery" });
    expect(within(delivery).getByText(/confirm the order before it can go on a run/i)).toBeInTheDocument();
    expect(api.listRuns).not.toHaveBeenCalled();
  });

  it("puts a confirmed order on a planned run", async () => {
    api.getStaffOrder.mockResolvedValue(order({ status: "CONFIRMED" }));
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    const run = await screen.findByRole("combobox", { name: "Run" });
    await waitFor(() => expect(within(run).getByRole("option", { name: /Run 1 · Abuja/ })).toBeInTheDocument());
    await userEvent.selectOptions(run, "r1");
    await userEvent.click(screen.getByRole("button", { name: /put on this run/i }));
    await waitFor(() => expect(api.addStop).toHaveBeenCalledWith("r1", "KF-20261210-00038"));
  });

  it("shows the run an order is on, and does not offer to change it (owner, SA-8c)", async () => {
    api.getStaffOrder.mockResolvedValue(
      order({
        status: "PACKED",
        delivery: {
          run_id: "r1", run_name: "Run 1 · Abuja", scheduled_for: "2026-12-11", departs_at: "14:05:00",
          run_status: "PLANNED", driver_name: "Emeka", sequence: 2, status: "PENDING", delivered_at: null,
        },
      }),
    );
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    const delivery = await screen.findByRole("region", { name: "Delivery" });
    expect(within(delivery).getByText(/Run 1 · Abuja/)).toBeInTheDocument();
    expect(within(delivery).getByText(/stop 3/)).toBeInTheDocument();
    expect(within(delivery).queryByRole("combobox")).not.toBeInTheDocument();
  });
});

describe("cash owed on cash-on-delivery orders (spec 18 CD-5)", () => {
  it("records cash received after confirming the amount", async () => {
    api.getStaffOrder.mockResolvedValue(order({ status: "DELIVERED", grand_total: "15000.00" }));
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);

    await userEvent.click(await screen.findByRole("button", { name: /record cash/i }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("₦15,000.00");
    expect(api.recordCash).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Record ₦15,000.00" }));

    await waitFor(() => expect(api.recordCash).toHaveBeenCalledWith("KF-20261210-00038", "15000.00"));
    expect(await screen.findByText(/is paid/i)).toBeInTheDocument();
  });

  it.each([
    ["a paid cash order", { status: "DELIVERED", payment_status: "PAID" }],
    ["a card order", { status: "DELIVERED", payment_method: "PAYSTACK" }],
    ["a cancelled one", { status: "CANCELLED" }],
  ])("offers nothing on %s", async (_, extra) => {
    api.getStaffOrder.mockResolvedValue(order(extra));
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("button", { name: /record cash/i })).toBeNull();
  });
});

describe("a cash order refused at the door (A4 BIZ-5)", () => {
  async function open() {
    api.getStaffOrder.mockResolvedValue(order({ status: "SHIPPED" }));
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    await userEvent.click(await screen.findByRole("button", { name: "Refused at the door…" }));
    return within(screen.getByRole("dialog", { name: /refused at the door/i }));
  }

  it.each([
    ["The goods can be sold again", true],
    ["The goods cannot be sold", false],
  ])("records the reason and that %s", async (choice, goods) => {
    api.recordRefusedDelivery.mockResolvedValue({});
    const dialog = await open();
    await userEvent.type(dialog.getByLabelText(/why/i), "Nobody would pay");
    await userEvent.click(dialog.getByRole("radio", { name: new RegExp(choice) }));
    await userEvent.click(dialog.getByRole("button", { name: "Record and cancel the order" }));

    expect(api.recordRefusedDelivery).toHaveBeenCalledWith("KF-20261210-00038", {
      reason: "Nobody would pay",
      goods_returned: goods,
    });
    expect(await screen.findByText("KF-20261210-00038 was refused at the door and is cancelled.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("chooses nothing about the goods for the person, and asks", async () => {
    const dialog = await open();
    for (const radio of dialog.getAllByRole("radio")) expect(radio).not.toBeChecked();
    await userEvent.type(dialog.getByLabelText(/why/i), "Nobody home");
    await userEvent.click(dialog.getByRole("button", { name: "Record and cancel the order" }));
    expect(dialog.getByRole("alert")).toHaveTextContent("Say whether the goods can be sold again.");
    expect(api.recordRefusedDelivery).not.toHaveBeenCalled();
  });

  it("shows the server's refusal and keeps what was typed", async () => {
    api.recordRefusedDelivery.mockRejectedValue(new ApiError("Only an unpaid cash order that is on its way.", 400));
    const dialog = await open();
    await userEvent.type(dialog.getByLabelText(/why/i), "Nobody home");
    await userEvent.click(dialog.getByRole("radio", { name: /can be sold again/ }));
    await userEvent.click(dialog.getByRole("button", { name: "Record and cancel the order" }));
    expect(await dialog.findByRole("alert")).toHaveTextContent("Only an unpaid cash order that is on its way.");
    expect(dialog.getByLabelText(/why/i)).toHaveValue("Nobody home");
  });

  it.each([
    ["one still at the farm", { status: "PACKED" }],
    ["one already paid", { status: "SHIPPED", payment_status: "PAID" }],
    ["a card order", { status: "SHIPPED", payment_method: "PAYSTACK", payment_status: "PAID" }],
  ])("is not offered on %s", async (_, extra) => {
    api.getStaffOrder.mockResolvedValue(order(extra));
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("button", { name: /refused at the door/i })).toBeNull();
  });
});

describe("refunds are administrator-only", () => {
  /**
   * The values are the real ones from `orders.models.PaymentStatus`: the
   * first version tested `/paid/i`, and "UNPAID" contains "paid".
   */
  it.each([
    ["UNPAID", false],
    ["AUTHORIZED", false],
    ["FAILED", false],
    ["REFUNDED", false],
    ["PAID", true],
    ["PARTIALLY_REFUNDED", true],
  ])("payment_status %s -> refund offered: %s", async (payment_status, offered) => {
    api.getStaffOrder.mockResolvedValue(order({ status: "PROCESSING", payment_method: "PAYSTACK", payment_status }));
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    await screen.findByRole("heading", { level: 1 });
    const button = screen.queryByRole("button", { name: /refund/i });
    if (offered) expect(button).toBeInTheDocument();
    else expect(button).not.toBeInTheDocument();
  });

  it("hides it from staff, who the API would refuse, but lets them move the order along", async () => {
    role = "STAFF";
    api.getStaffOrder.mockResolvedValue(order({ status: "PROCESSING", payment_method: "PAYSTACK", payment_status: "PAID" }));
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    expect(await screen.findByRole("button", { name: "Mark packed" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /refund/i })).not.toBeInTheDocument();
  });

  it("does not offer a plain cancel while money is held: that is a refund", async () => {
    api.getStaffOrder.mockResolvedValue(order({ status: "PROCESSING", payment_method: "PAYSTACK", payment_status: "PAID" }));
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    await screen.findByRole("button", { name: /refund/i });
    expect(screen.queryByRole("button", { name: "Cancel order" })).not.toBeInTheDocument();
  });
});

describe("sending the confirmation again (A4 OPS-13)", () => {
  it("emails the address on the order and says so", async () => {
    api.getStaffOrder.mockResolvedValue(order({ status: "CONFIRMED" }));
    api.resendConfirmation.mockResolvedValue(null);
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    await userEvent.click(await screen.findByRole("button", { name: /send the confirmation again/i }));
    expect(api.resendConfirmation).toHaveBeenCalledWith("KF-20261210-00038");
    expect(await screen.findByRole("status")).toHaveTextContent(/on its way to ifeoma@example\.com/i);
  });

  it("shows the server's refusal", async () => {
    api.getStaffOrder.mockResolvedValue(order({ status: "CONFIRMED" }));
    api.resendConfirmation.mockRejectedValue(new ApiError("It was sent a moment ago. Wait a minute before sending it again.", 400));
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    await userEvent.click(await screen.findByRole("button", { name: /send the confirmation again/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/wait a minute/i);
  });

  it.each(["PENDING", "CANCELLED", "REFUNDED"])("is not offered while an order is %s", async (status) => {
    api.getStaffOrder.mockResolvedValue(order({ status }));
    render(<OrderDetailClient orderNumber="KF-20261210-00038" />);
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("button", { name: /send the confirmation again/i })).not.toBeInTheDocument();
  });
});
