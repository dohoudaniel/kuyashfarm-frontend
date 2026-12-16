/**
 * The academy dashboard shows the API's registrations and nothing invented.
 *
 * DESIGN's dashboard ran on a mock student (progress bars, certificates,
 * grades). These pin the replacement to `GET /academy/registrations/mine/`:
 * what is upcoming, what is unpaid, what was attended — and a signed-out
 * visitor is asked to sign in rather than shown somebody's data.
 */

import { render, screen } from "@testing-library/react";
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
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Sign in to see your dashboard");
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

    expect(await screen.findByRole("heading", { name: /welcome back, chidi/i })).toBeVisible();
    const payLinks = screen.getAllByRole("link", { name: /pay now/i });
    expect(payLinks.length).toBeGreaterThan(0);
    for (const link of payLinks) {
      expect(link).toHaveAttribute("href", "/academy/registrations/UNPAID-1");
    }
  });

  it("shows each status as a pill from the shared tones, under sentence-case headings (AB-5)", async () => {
    auth.value = { user: { full_name: "Chidi Nwosu" }, isAuthenticated: true, isLoading: false };
    academyApi.myRegistrations.mockResolvedValue([
      registration({ reference: "UNPAID-1", status: "PENDING_PAYMENT", scheduled_date: "2099-01-10" }),
      registration({ reference: "OFF-1", status: "CANCELLED", scheduled_date: "2099-02-10" }),
    ]);

    render(<DashboardClient />);

    await screen.findByRole("heading", { name: /welcome back, chidi/i });
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Upcoming classes",
      "Awaiting payment",
      "Registration history",
    ]);
    for (const pill of screen.getAllByText("Awaiting payment", { selector: "span" })) {
      expect(pill).toHaveClass("text-tone-warning", "rounded-pill");
    }
    expect(screen.getByText("Cancelled", { selector: "span" })).toHaveClass("text-tone-danger");
  });

  it("keeps the history table's scroll box positioned, so its hidden header stays inside it (P8-D-5)", async () => {
    // The table's last header is "Details" in an `sr-only` span, which is
    // absolutely positioned. With no positioned ancestor it was placed
    // against the page, beyond the scroll box's clip, and widened a 375 px
    // page by the table's overflow. Layout cannot be measured in jsdom; the
    // audit spec measures the page, this pins the cause.
    auth.value = { user: { full_name: "Chidi Nwosu" }, isAuthenticated: true, isLoading: false };
    academyApi.myRegistrations.mockResolvedValue([registration({ reference: "R-1" })]);

    render(<DashboardClient />);

    const table = await screen.findByRole("table");
    const scroller = table.parentElement!;
    expect(scroller).toHaveClass("overflow-x-auto");
    expect(scroller).toHaveClass("relative");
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

    await screen.findByRole("heading", { name: /welcome back, chidi/i });
    expect(screen.queryByText("₦0.00")).not.toBeInTheDocument();
    // The upcoming card and the history row.
    expect(screen.getAllByText("Free")).toHaveLength(2);
  });
});
