import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Where a class is held (A3 §6: "the class page says the farm is in Lagos").
 *
 * The farm is in Uke Karu, Nasarawa State. The academy section said every
 * class is held "on our working farm in Lagos", and a booking page printed
 * "Kuyash Integrated Farm, Lagos" for every booking whatever the class. A
 * customer could travel to the wrong state. The location is now the class's
 * own, as staff entered it; nothing names a town the API did not give.
 */

const academy = { getRegistration: vi.fn(), getClass: vi.fn(), cancelRegistration: vi.fn(), payForRegistration: vi.fn() };
vi.mock("@kuyash/api/academy", () =>
  Object.fromEntries(
    Object.keys(academy).map((name) => [
      name,
      (...a: unknown[]) => (academy as Record<string, (...x: unknown[]) => unknown>)[name]!(...a),
    ]),
  ),
);
vi.mock("@kuyash/api/guest-registration", () => ({ registrationEmailFor: () => undefined, rememberRegistrationEmail: vi.fn() }));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ isAuthenticated: true, isLoading: false }) }));

const RegistrationClient = (await import("@/app/academy/registrations/[reference]/RegistrationClient")).default;
const { UpcomingClasses } = await import("@/app/academy/sections/UpcomingClasses");

const booking = {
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
  status: "CONFIRMED",
  registered_at: "2026-12-01T09:00:00Z",
  hold_expires_at: null,
};

function cls(location: string) {
  return {
    id: "c1",
    title: "Poultry basics",
    slug: "poultry-basics",
    description: "",
    instructor_name: "Ejiro",
    program_title: "",
    scheduled_date: "2027-02-01T09:00:00Z",
    duration: "1 day",
    location,
    format: "In person",
    level: "BEGINNER",
    price: "25000.00",
    total_seats: 20,
    seats_left: 5,
    image: "",
    is_full: false,
    is_open_for_registration: true,
  };
}

// The class list fades in on scroll; jsdom has no IntersectionObserver.
vi.stubGlobal(
  "IntersectionObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  },
);

beforeEach(() => {
  vi.clearAllMocks();
  academy.getRegistration.mockResolvedValue(booking);
});

describe("a booking page", () => {
  it("gives the class's own location", async () => {
    academy.getClass.mockResolvedValue(cls("Kuyash Integrated Farm, Uke Karu, Nasarawa State"));
    render(<RegistrationClient reference="KFA-1001" />);

    expect(await screen.findByText("Kuyash Integrated Farm, Uke Karu, Nasarawa State")).toBeInTheDocument();
    expect(academy.getClass).toHaveBeenCalledWith("poultry-basics");
    expect(screen.queryByText(/lagos/i)).not.toBeInTheDocument();
  });

  it("leaves the location out rather than guessing when the class cannot be read", async () => {
    academy.getClass.mockRejectedValue(new Error("gone"));
    render(<RegistrationClient reference="KFA-1001" />);

    expect(await screen.findByText("KFA-1001")).toBeInTheDocument();
    expect(screen.queryByText(/lagos/i)).not.toBeInTheDocument();
    expect(screen.queryByText("Location")).not.toBeInTheDocument();
  });
});

describe("the academy's class list", () => {
  it("names no town the API did not give", () => {
    render(<UpcomingClasses classes={[cls("Kuyash Integrated Farm, Uke Karu"), cls("")].map((c, i) => ({ ...c, id: `c${i}`, slug: `s${i}` }))} />);

    expect(screen.getByText("Kuyash Integrated Farm, Uke Karu")).toBeInTheDocument();
    expect(screen.queryByText(/lagos/i)).not.toBeInTheDocument();
  });
});
