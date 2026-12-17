/**
 * The academy dashboard shows the API's registrations and nothing invented.
 *
 * DESIGN's dashboard ran on a mock student (progress bars, certificates,
 * grades). These pin the replacement to `GET /academy/registrations/mine/`:
 * what is upcoming, what is unpaid, what was attended — and a signed-out
 * visitor is asked to sign in rather than shown somebody's data.
 *
 * Part F (16 December 2026) rebuilt the page as My classes, from the approved
 * customer-area design: a held seat with its Pay button, each confirmed class
 * with its facts, then a list of past classes. The page tests below follow
 * that design; `groupRegistrations` keeps its tests.
 */

import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Registration } from "@kuyash/api/academy";

const academyApi = vi.hoisted(() => ({ myRegistrations: vi.fn() }));
vi.mock("@kuyash/api/academy", () => academyApi);

const auth = vi.hoisted(() => ({
  value: { user: null as null | { full_name: string }, isAuthenticated: false, isLoading: false },
}));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth.value }));

const { DashboardClient, groupRegistrations, daysUntil } = await import(
  "@/app/academy/dashboard/DashboardClient"
);

const NOW = new Date("2026-12-06T10:00:00");

function registration(over: Partial<Registration>): Registration {
  return {
    id: over.reference ?? "r",
    reference: "ACAD-1",
    class_title: "Poultry Basics",
    class_slug: "poultry-basics",
    scheduled_date: "2026-12-20",
    price: "15000.00",
    full_name: "Chidi Nwosu",
    email: "c@example.com",
    phone: "08030000000",
    occupation: "Farmer",
    farming_experience: "1-3",
    status: "CONFIRMED",
    registered_at: "2026-12-01T09:00:00Z",
    ...over,
  };
}

beforeEach(() => {
  academyApi.myRegistrations.mockReset();
  auth.value = { user: null, isAuthenticated: false, isLoading: false };
});

describe("groupRegistrations", () => {
  const rows = [
    registration({ reference: "LATER", scheduled_date: "2026-12-28" }),
    registration({ reference: "SOON", scheduled_date: "2026-12-08", status: "PENDING_PAYMENT" }),
    registration({ reference: "PAST", scheduled_date: "2026-11-01" }),
    registration({ reference: "DONE", scheduled_date: "2026-10-01", status: "ATTENDED" }),
    registration({ reference: "OFF", scheduled_date: "2026-12-15", status: "CANCELLED" }),
  ];

  it("lists only live, future registrations as upcoming, soonest first", () => {
    const { upcoming } = groupRegistrations(rows, NOW);
    expect(upcoming.map((r) => r.reference)).toEqual(["SOON", "LATER"]);
  });

  it("counts an unpaid future class as awaiting payment", () => {
    expect(groupRegistrations(rows, NOW).awaitingPayment.map((r) => r.reference)).toEqual(["SOON"]);
  });

  it("counts attendance only from the academy's ATTENDED status", () => {
    expect(groupRegistrations(rows, NOW).attended.map((r) => r.reference)).toEqual(["DONE"]);
  });

  it("keeps every registration in the history", () => {
    expect(groupRegistrations(rows, NOW).history).toHaveLength(rows.length);
  });

  it("counts days from local midnight", () => {
    expect(daysUntil("2026-12-06", NOW)).toBe(0);
    expect(daysUntil("2026-12-07", NOW)).toBe(1);
  });
});

describe("the dashboard page", () => {
  it("asks a signed-out visitor to sign in and fetches nothing", () => {
    render(<DashboardClient />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Sign in to see your classes");
    expect(screen.getByRole("link", { name: /sign in/i })).toHaveAttribute(
      "href",
      "/login?next=/academy/dashboard",
    );
    expect(academyApi.myRegistrations).not.toHaveBeenCalled();
  });

  it("shows the account's registrations, with a way to pay the unpaid one", async () => {
    auth.value = { user: { full_name: "Chidi Nwosu" }, isAuthenticated: true, isLoading: false };
    academyApi.myRegistrations.mockResolvedValue([
      registration({ reference: "UNPAID-1", status: "PENDING_PAYMENT", scheduled_date: "2099-01-10" }),
    ]);

    render(<DashboardClient />);

    const held = await screen.findByRole("region", { name: "Poultry Basics" });
    expect(within(held).getByRole("button", { name: "Pay ₦15,000.00" })).toBeInTheDocument();
    expect(within(held).getByRole("link", { name: "UNPAID-1" })).toHaveAttribute("href", "/academy/registrations/UNPAID-1");
  });

  it("shows each status as a pill from the shared tones, under sentence-case headings (AB-5)", async () => {
    auth.value = { user: { full_name: "Chidi Nwosu" }, isAuthenticated: true, isLoading: false };
    academyApi.myRegistrations.mockResolvedValue([
      registration({ reference: "UNPAID-1", status: "PENDING_PAYMENT", scheduled_date: "2099-01-10" }),
      registration({ reference: "OFF-1", status: "CANCELLED", scheduled_date: "2099-02-10" }),
    ]);

    render(<DashboardClient />);

    await screen.findByRole("heading", { level: 1, name: "My classes" });
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Poultry Basics",
      "Past classes",
    ]);
    for (const pill of screen.getAllByText("Awaiting payment", { selector: "span" })) {
      expect(pill).toHaveClass("text-tone-warning", "rounded-pill");
    }
    expect(screen.getByText("Cancelled", { selector: "span" })).toHaveClass("text-tone-danger");
  });

  it("lists past classes rather than a table, so nothing scrolls sideways on a phone (P8-D-5)", async () => {
    // The history table widened a 375 px page through its hidden header. The
    // design has a plain list of past classes instead; the audit spec still
    // measures the page.
    auth.value = { user: { full_name: "Chidi Nwosu" }, isAuthenticated: true, isLoading: false };
    academyApi.myRegistrations.mockResolvedValue([registration({ reference: "R-1", status: "ATTENDED" })]);

    render(<DashboardClient />);

    const past = await screen.findByRole("region", { name: "Past classes" });
    expect(screen.queryByRole("table")).toBeNull();
    expect(within(past).getByRole("listitem")).toHaveTextContent("Poultry Basics");
  });

  it("says so when the registrations cannot be loaded, instead of claiming there are none", async () => {
    auth.value = { user: { full_name: "Chidi Nwosu" }, isAuthenticated: true, isLoading: false };
    academyApi.myRegistrations.mockRejectedValue(new Error("down"));

    render(<DashboardClient />);

    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn.t load your registrations/i);
  });

  it("shows a free class as Free, not ₦0.00, as the class page does (P8-D-4)", async () => {
    auth.value = { user: { full_name: "Chidi Nwosu" }, isAuthenticated: true, isLoading: false };
    academyApi.myRegistrations.mockResolvedValue([
      registration({ reference: "FREE-1", price: "0.00", scheduled_date: "2099-01-10" }),
    ]);

    render(<DashboardClient />);

    await screen.findByRole("heading", { level: 1, name: "My classes" });
    expect(screen.queryByText("₦0.00")).not.toBeInTheDocument();
    // The class's Fee.
    expect(screen.getAllByText("Free")).toHaveLength(1);
  });
});
