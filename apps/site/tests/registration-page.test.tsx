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
}));
vi.mock("@kuyash/api/academy", () => academy);
vi.mock("@kuyash/api/guest-registration", () => ({ registrationEmailFor: () => undefined }));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ isAuthenticated: true, isLoading: false }) }));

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
  vi.stubGlobal("confirm", confirmSpy);
  academy.getRegistration.mockResolvedValue(BOOKING);
  academy.getClass.mockRejectedValue(new Error("not needed"));
  academy.cancelRegistration.mockResolvedValue({ ...BOOKING, status: "CANCELLED" });
});

afterEach(() => {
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
