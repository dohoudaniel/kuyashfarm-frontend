import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";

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
 */

const admin = {
  listStaffOrders: vi.fn(),
  setOrderStatus: vi.fn(),
  refundOrder: vi.fn(),
  recordShipment: vi.fn(),
};
vi.mock("@kuyash/api/admin", () => ({
  listStaffOrders: (...a: unknown[]) => admin.listStaffOrders(...a),
  setOrderStatus: (...a: unknown[]) => admin.setOrderStatus(...a),
  refundOrder: (...a: unknown[]) => admin.refundOrder(...a),
  recordShipment: (...a: unknown[]) => admin.recordShipment(...a),
}));

vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ isLoading: false, isAuthenticated: true, isBackOffice: true, user: { role: "STAFF" } }),
}));

const OrdersClient = (await import("@kuyash/backoffice/orders/OrdersClient")).default;

function order(status: string, number = "KF-1001") {
  return {
    order_number: number,
    status,
    payment_status: "PAID",
    grand_total: "12500.00",
    item_count: 2,
    created_at: "2026-12-01T10:00:00Z",
  };
}

function page(results: unknown[]) {
  return { results, count: results.length, page: 1, pages: 1, next: null, previous: null };
}

beforeEach(() => {
  vi.clearAllMocks();
  admin.recordShipment.mockResolvedValue({});
  admin.setOrderStatus.mockResolvedValue({});
});

describe("recording a shipment", () => {
  it("is offered on a packed order, and only there", async () => {
    admin.listStaffOrders.mockResolvedValue(page([order("PACKED", "KF-1"), order("PROCESSING", "KF-2")]));
    render(<OrdersClient />);

    expect(await screen.findByRole("button", { name: /ship KF-1/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /ship KF-2/i })).not.toBeInTheDocument();
  });

  it("records the despatch, then marks the order shipped", async () => {
    admin.listStaffOrders.mockResolvedValue(page([order("PACKED")]));
    render(<OrdersClient />);

    await userEvent.click(await screen.findByRole("button", { name: /ship KF-1001/i }));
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
    admin.listStaffOrders.mockResolvedValue(page([order("PACKED")]));
    render(<OrdersClient />);

    await userEvent.click(await screen.findByRole("button", { name: /ship KF-1001/i }));
    await userEvent.click(screen.getByRole("button", { name: /record and mark shipped/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/carrier and a tracking number/i);
    expect(admin.recordShipment).not.toHaveBeenCalled();
  });

  it("shows the server's refusal and does not change the status", async () => {
    admin.listStaffOrders.mockResolvedValue(page([order("PACKED")]));
    admin.recordShipment.mockRejectedValue(new ApiError("Enter a valid URL.", 400));
    render(<OrdersClient />);

    await userEvent.click(await screen.findByRole("button", { name: /ship KF-1001/i }));
    await userEvent.type(screen.getByLabelText(/carrier/i), "GIG");
    await userEvent.type(screen.getByLabelText(/tracking number/i), "1");
    await userEvent.click(screen.getByRole("button", { name: /record and mark shipped/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/valid url/i);
    expect(admin.setOrderStatus).not.toHaveBeenCalled();
  });

  it("says so plainly when the shipment saved but the status change was refused", async () => {
    admin.listStaffOrders.mockResolvedValue(page([order("PACKED")]));
    admin.setOrderStatus.mockRejectedValue(new ApiError("Cannot move from PACKED to SHIPPED.", 400));
    render(<OrdersClient />);

    await userEvent.click(await screen.findByRole("button", { name: /ship KF-1001/i }));
    await userEvent.type(screen.getByLabelText(/carrier/i), "GIG");
    await userEvent.type(screen.getByLabelText(/tracking number/i), "GIG1");
    await userEvent.click(screen.getByRole("button", { name: /record and mark shipped/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/shipment was recorded/i);
    expect(screen.getByRole("alert")).toHaveTextContent(/cannot move from packed/i);
  });
});
