import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";
import { abilitiesOf } from "./accounts";

/**
 * Recording a courier shipment (Phase 4 task 4; A1 section 8, "manual
 * shipment entry").
 *
 * The API refuses to move an order to SHIPPED until a shipment with a carrier
 * and tracking number exists, so a customer is never told their order is on
 * its way with no way to find it. There was no screen to record one, so a
 * courier order could not be marked shipped at all; only the farm's own
 * delivery runs could. The dialog records the despatch and then moves the
 * order to SHIPPED, which is what emails the customer.
 *
 * SA-8c moved the button from the orders list to the order's own page
 * ("Ship by courier…"); the dialog and what it sends are unchanged.
 */

const admin = {
  getStaffOrder: vi.fn(),
  getSettings: vi.fn(),
  listRuns: vi.fn(),
  setOrderStatus: vi.fn(),
  refundOrder: vi.fn(),
  recordShipment: vi.fn(),
};
vi.mock("@kuyash/api/admin", () => ({
  getStaffOrder: (...a: unknown[]) => admin.getStaffOrder(...a),
  getSettings: (...a: unknown[]) => admin.getSettings(...a),
  listRuns: (...a: unknown[]) => admin.listRuns(...a),
  addStop: vi.fn(),
  recordCash: vi.fn(),
  setOrderStatus: (...a: unknown[]) => admin.setOrderStatus(...a),
  refundOrder: (...a: unknown[]) => admin.refundOrder(...a),
  recordShipment: (...a: unknown[]) => admin.recordShipment(...a),
}));

vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ isLoading: false, isAuthenticated: true, isBackOffice: true, user: { role: "STAFF", abilities: abilitiesOf("STAFF") } }),
}));

const OrderDetailClient = (await import("@kuyash/backoffice/orders/OrderDetailClient")).default;

function order(status: string, number = "KF-1001") {
  return {
    id: number,
    order_number: number,
    status,
    payment_status: "PAID",
    payment_method: "PAYSTACK",
    grand_total: "12500.00",
    subtotal: "12000.00",
    shipping_total: "500.00",
    tax_total: "0.00",
    discount_total: "0.00",
    currency: "NGN",
    email: "ada@example.com",
    placed_at: "2026-12-01T10:00:00Z",
    customer_notes: "",
    shipping_address: { recipient_name: "Ada Obi", city: "Abuja", phone: "0803 555 0142" },
    billing_address: null,
    items: [],
    payments: [],
    shipments: [],
    status_events: [],
    disputes: [],
    delivery: null,
    customer: null,
    is_cancellable: false,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  admin.recordShipment.mockResolvedValue({});
  admin.setOrderStatus.mockResolvedValue({});
  admin.getSettings.mockResolvedValue({ packing_cutoff: null });
  admin.listRuns.mockResolvedValue([]);
});

describe("recording a shipment", () => {
  it("is offered on a packed order, and only there", async () => {
    admin.getStaffOrder.mockResolvedValue(order("PACKED", "KF-1"));
    const { unmount } = render(<OrderDetailClient orderNumber="KF-1" />);
    expect(await screen.findByRole("button", { name: /ship by courier/i })).toBeInTheDocument();
    unmount();

    admin.getStaffOrder.mockResolvedValue(order("PROCESSING", "KF-2"));
    render(<OrderDetailClient orderNumber="KF-2" />);
    expect(await screen.findByRole("button", { name: /mark packed/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /ship by courier/i })).not.toBeInTheDocument();
  });

  it("records the despatch, then marks the order shipped", async () => {
    admin.getStaffOrder.mockResolvedValue(order("PACKED"));
    render(<OrderDetailClient orderNumber="KF-1001" />);

    await userEvent.click(await screen.findByRole("button", { name: /ship by courier/i }));
    await userEvent.type(screen.getByLabelText(/carrier/i), "GIG Logistics");
    await userEvent.type(screen.getByLabelText(/tracking number/i), "GIG123456");
    await userEvent.type(screen.getByLabelText(/tracking link/i), "https://giglogistics.com/track/GIG123456");
    await userEvent.click(screen.getByRole("button", { name: /record and mark shipped/i }));

    await waitFor(() =>
      expect(admin.recordShipment).toHaveBeenCalledWith("KF-1001", {
        carrier: "GIG Logistics",
        tracking_number: "GIG123456",
        tracking_url: "https://giglogistics.com/track/GIG123456",
        estimated_delivery: null,
      }),
    );
    await waitFor(() => expect(admin.setOrderStatus).toHaveBeenCalledWith("KF-1001", "SHIPPED"));
    expect(admin.recordShipment.mock.invocationCallOrder[0]).toBeLessThan(
      admin.setOrderStatus.mock.invocationCallOrder[0]!,
    );
    expect(await screen.findByText(/KF-1001 is shipped/i)).toBeInTheDocument();
  });

  it("needs a carrier and a tracking number before it calls the API", async () => {
    admin.getStaffOrder.mockResolvedValue(order("PACKED"));
    render(<OrderDetailClient orderNumber="KF-1001" />);

    await userEvent.click(await screen.findByRole("button", { name: /ship by courier/i }));
    await userEvent.click(screen.getByRole("button", { name: /record and mark shipped/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/carrier and a tracking number/i);
    expect(admin.recordShipment).not.toHaveBeenCalled();
  });

  it("shows the server's refusal and does not change the status", async () => {
    admin.getStaffOrder.mockResolvedValue(order("PACKED"));
    admin.recordShipment.mockRejectedValue(new ApiError("Enter a valid URL.", 400));
    render(<OrderDetailClient orderNumber="KF-1001" />);

    await userEvent.click(await screen.findByRole("button", { name: /ship by courier/i }));
    await userEvent.type(screen.getByLabelText(/carrier/i), "GIG");
    await userEvent.type(screen.getByLabelText(/tracking number/i), "1");
    await userEvent.click(screen.getByRole("button", { name: /record and mark shipped/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/valid url/i);
    expect(admin.setOrderStatus).not.toHaveBeenCalled();
  });

  it("says so plainly when the shipment saved but the status change was refused", async () => {
    admin.getStaffOrder.mockResolvedValue(order("PACKED"));
    admin.setOrderStatus.mockRejectedValue(new ApiError("Cannot move from PACKED to SHIPPED.", 400));
    render(<OrderDetailClient orderNumber="KF-1001" />);

    await userEvent.click(await screen.findByRole("button", { name: /ship by courier/i }));
    await userEvent.type(screen.getByLabelText(/carrier/i), "GIG");
    await userEvent.type(screen.getByLabelText(/tracking number/i), "GIG1");
    await userEvent.click(screen.getByRole("button", { name: /record and mark shipped/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/shipment was recorded/i);
    expect(screen.getByRole("alert")).toHaveTextContent(/cannot move from packed/i);
  });
});

/** Owner, 25 December 2026 (A4 UX-7): the farm's van is not a courier. */
describe("sending an order on our own van", () => {
  async function openVan() {
    admin.getStaffOrder.mockResolvedValue(order("PACKED"));
    render(<OrderDetailClient orderNumber="KF-1001" />);
    await userEvent.click(await screen.findByRole("button", { name: /send on our van/i }));
    return screen.findByRole("dialog");
  }

  it("asks for the driver instead of a carrier and a tracking number", async () => {
    const dialog = await openVan();
    expect(within(dialog).queryByLabelText(/carrier|tracking/i)).not.toBeInTheDocument();

    await userEvent.type(within(dialog).getByLabelText(/driver's name/i), "Musa Bello");
    await userEvent.type(within(dialog).getByLabelText(/driver's phone/i), "08035550142");
    await userEvent.type(within(dialog).getByLabelText(/expected delivery/i), "2099-01-08");
    await userEvent.click(within(dialog).getByRole("button", { name: /record and mark shipped/i }));

    await waitFor(() =>
      expect(admin.recordShipment).toHaveBeenCalledWith("KF-1001", {
        own_van: true, driver_name: "Musa Bello", driver_phone: "08035550142", estimated_delivery: "2099-01-08",
      }),
    );
    await waitFor(() => expect(admin.setOrderStatus).toHaveBeenCalledWith("KF-1001", "SHIPPED"));
    expect(await screen.findByText(/emailed the driver's name and phone/i)).toBeInTheDocument();
  });

  it("needs a name and a phone somebody can call", async () => {
    const dialog = await openVan();
    await userEvent.type(within(dialog).getByLabelText(/driver's name/i), "Musa Bello");
    await userEvent.type(within(dialog).getByLabelText(/driver's phone/i), "12");
    await userEvent.click(within(dialog).getByRole("button", { name: /record and mark shipped/i }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent(/phone/i);
    expect(admin.recordShipment).not.toHaveBeenCalled();
  });

  it("is shown with the driver once it has left", async () => {
    admin.getStaffOrder.mockResolvedValue({
      ...order("SHIPPED"),
      shipments: [{ carrier: "Kuyash own fleet — Musa Bello", tracking_number: "", tracking_url: "", driver_name: "Musa Bello", driver_phone: "08035550142", estimated_delivery: null }],
    });
    render(<OrderDetailClient orderNumber="KF-1001" />);
    const panel = await screen.findByRole("region", { name: "Delivery" });
    expect(panel).toHaveTextContent("On our own van: Musa Bello");
    expect(within(panel).getByRole("link", { name: /08035550142/ })).toHaveAttribute("href", expect.stringMatching(/^tel:/));
    expect(panel).not.toHaveTextContent(/courier|tracking/i);
  });

  it("offers no run picker that can never be filled", async () => {
    admin.getStaffOrder.mockResolvedValue(order("CONFIRMED"));
    render(<OrderDetailClient orderNumber="KF-1001" />);
    const panel = await screen.findByRole("region", { name: "Delivery" });
    await waitFor(() => expect(panel).toHaveTextContent(/once it is packed/i));
    expect(within(panel).queryByRole("combobox")).not.toBeInTheDocument();
  });
});
