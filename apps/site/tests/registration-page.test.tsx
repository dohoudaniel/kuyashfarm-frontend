/**
 * An academy booking's page (Phase 7 step 5, AB-5;
 * `product-docs/13_ACADEMY_BUSINESS_SPEC.md`).
 *
 * The status is a StatusPill from the shared tone map, the amount is a
 * Price, and cancelling asks in a ConfirmDialog rather than the browser's
 * `confirm()` (audit D-18). Loading, paying and the guest email check are
 * pinned elsewhere and unchanged.
 */

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const academy = vi.hoisted(() => ({
  getRegistration: vi.fn(),
  getClass: vi.fn(),
  cancelRegistration: vi.fn(),
  payForRegistration: vi.fn(),
  verifyClassPayment: vi.fn(),
}));
vi.mock("@kuyash/api/academy", () => academy);
vi.mock("@kuyash/api/guest-registration", () => ({ registrationEmailFor: () => undefined }));
const auth = { isAuthenticated: true, isLoading: false };
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ ...auth }) }));

const RegistrationClient = (await import("@/app/academy/registrations/[reference]/RegistrationClient")).default;

const BOOKING = {
  id: "r1",
  reference: "KFA-1001",
  class_title: "Poultry basics",
  class_slug: "poultry-basics",
  scheduled_date: "2027-02-01T09:00:00Z",
  price: "25000.00",
  full_name: "Ada Obi",
  email: "ada@example.com",
  phone: "08030000000",
  occupation: "",
  farming_experience: "",
  status: "PENDING_PAYMENT",
  registered_at: "2026-12-01T09:00:00Z",
};

const confirmSpy = vi.fn(() => true);

beforeEach(() => {
  vi.clearAllMocks();
  auth.isAuthenticated = true;
  vi.stubGlobal("confirm", confirmSpy);
  academy.getRegistration.mockResolvedValue(BOOKING);
  academy.getClass.mockRejectedValue(new Error("not needed"));
  academy.cancelRegistration.mockResolvedValue({ ...BOOKING, status: "CANCELLED" });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a booking page", () => {
  it("has one main and one h1, and a way back to the academy", async () => {
    const { container } = render(<RegistrationClient reference="KFA-1001" />);
    expect(await screen.findByRole("heading", { level: 1, name: "Poultry basics" })).toBeInTheDocument();
    expect(container.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByRole("link", { name: "Academy" })).toHaveAttribute("href", "/academy");
  });

  it("shows the status as a pill in its tone, and the amount as a price", async () => {
    render(<RegistrationClient reference="KFA-1001" />);
    expect(await screen.findByText("Awaiting payment")).toHaveClass("text-tone-warning", "rounded-pill");
    expect(screen.getAllByText("₦25,000.00").length).toBeGreaterThan(0);
  });

  it("asks in a dialog before cancelling, and does nothing if you keep the booking", async () => {
    const user = userEvent.setup();
    render(<RegistrationClient reference="KFA-1001" />);
    await user.click(await screen.findByRole("button", { name: "Cancel booking" }));

    const dialog = screen.getByRole("dialog", { name: "Cancel this booking?" });
    expect(dialog).toHaveTextContent(/release the seat/i);
    await user.click(within(dialog).getByRole("button", { name: "Keep booking" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(academy.cancelRegistration).not.toHaveBeenCalled();
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it("cancels once confirmed in the dialog", async () => {
    const user = userEvent.setup();
    render(<RegistrationClient reference="KFA-1001" />);
    await user.click(await screen.findByRole("button", { name: "Cancel booking" }));
    const dialog = screen.getByRole("dialog", { name: "Cancel this booking?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel booking" }));

    await waitFor(() => expect(academy.cancelRegistration).toHaveBeenCalledWith("KFA-1001"));
    expect(await screen.findByText("Cancelled")).toHaveClass("text-tone-danger");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  // P8-C-11: the "Cancel booking" button is gone once the booking is
  // cancelled, so focus moves to the booking's heading, not the body.
  it("keeps focus on the page after cancelling", async () => {
    const user = userEvent.setup();
    render(<RegistrationClient reference="KFA-1001" />);
    await user.click(await screen.findByRole("button", { name: "Cancel booking" }));
    const dialog = screen.getByRole("dialog", { name: "Cancel this booking?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel booking" }));

    await screen.findByText("Cancelled");
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1, name: "Poultry basics" })).toHaveFocus(),
    );
  });

  it("never calls the browser's confirm()", async () => {
    const { readFileSync } = await import("node:fs");
    const source = readFileSync("app/academy/registrations/[reference]/RegistrationClient.tsx", "utf8");
    expect(source).not.toMatch(/\bconfirm\(/);
  });
});

/** A4 audit, 23 December 2026: the page never asked whether the payment had succeeded. */
describe("coming back from Paystack", () => {
  const PAID = { ...BOOKING, status: "CONFIRMED", amount_paid: "25000.00" };
  const page = () => render(<RegistrationClient reference="KFA-1001" paymentReference="KFA-1001-01" />);

  it("asks Paystack, and offers no second payment meanwhile", async () => {
    let answer: (value: unknown) => void = () => {};
    academy.verifyClassPayment.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    page();
    expect(await screen.findByText(/checking your payment/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Pay/ })).not.toBeInTheDocument();

    answer({ outcome: "PAID", registration: PAID });
    expect(await screen.findByText("Confirmed")).toBeInTheDocument();
    expect(academy.verifyClassPayment).toHaveBeenCalledWith("KFA-1001-01", undefined);
    expect(screen.queryByRole("button", { name: /^Pay/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Amount to pay")).not.toBeInTheDocument();
  });

  it("says not to pay again while Paystack has not confirmed", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    academy.verifyClassPayment.mockResolvedValue({ outcome: "PENDING", registration: BOOKING });
    page();
    await vi.advanceTimersByTimeAsync(11_000);
    expect(await screen.findByText(/do not need to pay again/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Pay/ })).not.toBeInTheDocument();
  });

  it("says a declined card was declined, and lets them try again", async () => {
    academy.verifyClassPayment.mockResolvedValue({ outcome: "DECLINED", registration: BOOKING });
    page();
    expect(await screen.findByText(/did not go through/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pay ₦25,000.00 now" })).toBeInTheDocument();
  });

  it("does not ask about a reference that is not this booking's", async () => {
    render(<RegistrationClient reference="KFA-1001" paymentReference="KFA-9999-01" />);
    await screen.findByText("Awaiting payment");
    expect(academy.verifyClassPayment).not.toHaveBeenCalled();
  });
});

describe("paying for a booking", () => {
  it("tells a guest the deadline, and not that paying is optional", async () => {
    academy.getRegistration.mockResolvedValue({ ...BOOKING, hold_expires_at: "2026-12-23T13:30:00Z" });
    render(<RegistrationClient reference="KFA-1001" />);
    expect(await screen.findByText(/Pay by (2:30|14:30)/)).toHaveTextContent(/23 December 2026/);
    expect(screen.queryByText(/optional|arrive/i)).not.toBeInTheDocument();
  });

  it("shows the booking as paid when an earlier payment had gone through", async () => {
    academy.payForRegistration.mockResolvedValue(null);
    render(<RegistrationClient reference="KFA-1001" />);
    const pay = await screen.findByRole("button", { name: /^Pay/ });
    academy.getRegistration.mockResolvedValue({ ...BOOKING, status: "CONFIRMED", amount_paid: "25000.00" });
    await userEvent.click(pay);
    expect(await screen.findByText("Confirmed")).toBeInTheDocument();
  });

  // FE-18
  it("keeps the booking on screen when the payment cannot start", async () => {
    const { ApiError } = await import("@kuyash/api/client");
    academy.payForRegistration.mockRejectedValue(new ApiError("Card payment is not available right now.", 503));
    render(<RegistrationClient reference="KFA-1001" />);
    await userEvent.click(await screen.findByRole("button", { name: /^Pay/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/not available right now/);
    expect(screen.getByRole("heading", { level: 1, name: "Poultry basics" })).toBeInTheDocument();
  });
});

/** Owner, 23 December 2026: a full refund up to 48 hours before the class, none after. */
describe("cancelling a paid booking", () => {
  const paid = (refund_until: string) => ({ ...BOOKING, status: "CONFIRMED", amount_paid: "25000.00", refund_until });
  const ask = async () => {
    render(<RegistrationClient reference="KFA-1001" />);
    await userEvent.click(await screen.findByRole("button", { name: "Cancel booking" }));
    return screen.getByRole("dialog", { name: "Cancel this booking?" });
  };

  it("says it will be refunded, then that the money is on its way", async () => {
    academy.getRegistration.mockResolvedValue(paid("2999-01-01T00:00:00Z"));
    academy.cancelRegistration.mockResolvedValue({ ...BOOKING, status: "CANCELLED", refund_status: "IN_PROGRESS" });
    const dialog = await ask();
    expect(dialog).toHaveTextContent(/₦25,000\.00 will be refunded in full/);
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel booking" }));
    expect(await screen.findByText(/on its way back/)).toBeInTheDocument();
  });

  it("says plainly that it is too late for a refund", async () => {
    academy.getRegistration.mockResolvedValue(paid("2020-01-01T00:00:00Z"));
    expect(await ask()).toHaveTextContent(/will not be refunded/);
  });

  it("tells a guest who paid how to cancel", async () => {
    auth.isAuthenticated = false;
    academy.getRegistration.mockResolvedValue(paid("2999-01-01T00:00:00Z"));
    render(<RegistrationClient reference="KFA-1001" />);
    expect(await screen.findByRole("link", { name: "contact us" })).toHaveAttribute("href", "/contact");
  });
});
