/**
 * The class page for somebody already booked on it (P8-D-1).
 *
 * After booking, the page still offered "Register for this class" with the
 * seat count it was cached with. Filling it in again was refused with "You
 * are already registered for this class.", with no way to the booking.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import type { AcademyClassDetail, Registration } from "@kuyash/api/academy";

const api = { myRegistrations: vi.fn(), getClass: vi.fn() };

vi.mock("@kuyash/api/academy", () => ({
  registerForClass: vi.fn(),
  myRegistrations: () => api.myRegistrations(),
  getClass: (slug: string) => api.getClass(slug),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
const AUTH = { user: { email: "dayo@example.com" }, isAuthenticated: true };
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => AUTH }));

const { ClassDetailClient } = await import("@/app/academy/classes/[slug]/ClassDetailClient");

const CLASS: AcademyClassDetail = {
  id: "1",
  title: "Layer management",
  slug: "layer-management",
  description: "",
  long_description: "",
  instructor_name: "",
  instructor: null,
  program_title: "",
  scheduled_date: "2026-12-29T09:00:00+01:00",
  duration: "1 day",
  location: "",
  format: "IN_PERSON",
  level: "BEGINNER",
  price: "0.00",
  total_seats: 20,
  image: "",
  seats_left: 12,
  is_full: false,
  is_open_for_registration: true,
  topics: [],
  includes: [],
};

function booking(overrides: Partial<Registration>): Registration {
  return {
    id: "r1",
    reference: "KFA-ABC123",
    class_title: CLASS.title,
    class_slug: CLASS.slug,
    scheduled_date: CLASS.scheduled_date,
    price: "0.00",
    full_name: "Dayo",
    email: "dayo@example.com",
    phone: "08031112222",
    occupation: "",
    farming_experience: "",
    status: "CONFIRMED",
    registered_at: "2026-12-15T10:00:00Z",
    ...overrides,
  };
}

describe("the class page, signed in", () => {
  beforeEach(() => {
    api.myRegistrations.mockReset().mockResolvedValue([]);
    api.getClass.mockReset().mockResolvedValue(CLASS);
  });

  it("tells a booked person so, links to the booking, and offers no form", async () => {
    api.myRegistrations.mockResolvedValue([booking({})]);
    render(<ClassDetailClient cls={CLASS} />);

    expect(await screen.findByText(/you have a seat on this class/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /see your booking/i })).toHaveAttribute(
      "href",
      "/academy/registrations/KFA-ABC123",
    );
    expect(screen.queryByRole("button", { name: /confirm registration/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /book a seat/i })).not.toBeInTheDocument();
  });

  it("says a held, unpaid seat is still to be paid for", async () => {
    api.myRegistrations.mockResolvedValue([booking({ status: "PENDING_PAYMENT", price: "5000.00" })]);
    render(<ClassDetailClient cls={{ ...CLASS, price: "5000.00" }} />);

    expect(await screen.findByText(/held for you until it is paid/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /confirm registration/i })).not.toBeInTheDocument();
  });

  it("offers the form again after a booking was cancelled", async () => {
    api.myRegistrations.mockResolvedValue([booking({ status: "CANCELLED" })]);
    render(<ClassDetailClient cls={CLASS} />);

    expect(await screen.findByRole("button", { name: /confirm registration/i })).toBeInTheDocument();
    expect(screen.queryByText(/you have a seat on this class/i)).not.toBeInTheDocument();
  });

  it("ignores a booking on another class", async () => {
    api.myRegistrations.mockResolvedValue([booking({ class_slug: "other-class" })]);
    render(<ClassDetailClient cls={CLASS} />);

    expect(await screen.findByRole("button", { name: /confirm registration/i })).toBeInTheDocument();
  });

  it("shows the current seat count, not the one the page was cached with", async () => {
    api.getClass.mockResolvedValue({ ...CLASS, seats_left: 11 });
    render(<ClassDetailClient cls={CLASS} />);

    expect(await screen.findByText("11 of 20")).toBeInTheDocument();
  });
});
