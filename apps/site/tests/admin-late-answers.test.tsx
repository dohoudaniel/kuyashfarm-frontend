/**
 * Two quick changes of a filter: the answer that arrives last may be the
 * first one asked for, and the list must not go back to it (A4 FE-30).
 */
import { beforeEach, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentType } from "react";
import { abilitiesOf } from "./accounts";

const api = vi.hoisted(() => {
  const empty = { results: [], count: 0, page: 1, pages: 1, next: null, previous: null };
  return {
    listStaffOrders: vi.fn(), listStaffUsers: vi.fn(), listStaffApplications: vi.fn(), listRegistrations: vi.fn(),
    getOrderCounts: vi.fn(async () => ({ total: 0, by_status: {}, payment_failed: 0 })),
    getSettings: vi.fn(async () => ({})), listRuns: vi.fn(async () => []), getUserSummary: vi.fn(async () => null),
    listStaffClasses: vi.fn(async () => empty), listInstructors: vi.fn(async () => empty),
  };
});
vi.mock("@kuyash/api/admin", async (original) => ({ ...(await original<object>()), ...api }));
// One object: a new user on every render is a new user to an effect.
const auth = { isAuthenticated: true, user: { id: "me", email: "me@example.com", role: "ADMIN", abilities: abilitiesOf("ADMIN") } };
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(), usePathname: () => "/admin",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const Orders = (await import("@kuyash/backoffice/orders/OrdersClient")).default;
const Users = (await import("@kuyash/backoffice/users/UsersClient")).default;
const Applications = (await import("@kuyash/backoffice/applications/ApplicationsClient")).default;
const Academy = (await import("@kuyash/backoffice/academy/AcademyClient")).default;

const page = (row: object) => ({ results: [row], count: 1, page: 1, pages: 1, next: null, previous: null });
const order = (name: string) => ({
  id: name, order_number: name, status: "CONFIRMED", payment_status: "PAID", payment_method: "PAYSTACK", currency: "NGN",
  grand_total: "7500.00", item_count: 1, placed_at: "2026-08-05T10:00:00Z", payment_failed: false, email: "a@example.com",
  customer_name: name, account_type: "RETAIL", city: "Abuja", delivery: null,
});
const person = (name: string) => ({
  id: name, email: `${name}@example.com`, full_name: name, phone: "", avatar: null, role: "STAFF", account_type: "RETAIL",
  is_email_verified: true, is_active: true, date_joined: "2026-02-10T09:00:00Z", order_count: 0, total_spent: "0.00", last_order_at: null,
});
const application = (name: string) => ({
  id: name, application_type: "DISTRIBUTOR", status: "SUBMITTED", business_name: name, business_address: "", contact_person: "Ada",
  contact_email: "a@example.com", contact_phone: "08039876543", computed_tier: null, decision_reason: "", review_notes: "",
  reviewed_by_email: "", submitted_at: "2026-12-05T10:00:00Z", reviewed_at: null, states: [], documents: [], specialty_areas: [],
});
const booking = (name: string) => ({
  id: name, reference: name, full_name: name, email: "a@example.com", phone: "0803", class_title: "Poultry",
  scheduled_date: "2026-01-10T09:00:00Z", status: "CONFIRMED",
});

beforeEach(() => Object.values(api).forEach((fn) => fn.mockClear()));

const SCREENS: [string, ComponentType, "listStaffOrders" | "listStaffUsers" | "listStaffApplications" | "listRegistrations", (name: string) => object, string][] = [
  ["orders", Orders, "listStaffOrders", order, "Filter by payment"],
  ["users", Users, "listStaffUsers", person, "Filter by role"],
  ["applications", Applications, "listStaffApplications", application, "Filter by status"],
  ["bookings", Academy, "listRegistrations", booking, "Filter by status"],
];

it.each(SCREENS)("%s keep the newest answer", async (_name, Screen, list, row, filter) => {
  const answers: ((value: unknown) => void)[] = [];
  api[list].mockResolvedValueOnce(page(row("Opening")));
  api[list].mockImplementation(() => new Promise((resolve) => answers.push(resolve)));
  render(<Screen />);
  await screen.findAllByText(/Opening/);

  const options = () => [...(screen.getByLabelText(filter) as HTMLSelectElement).options].map((o) => o.value);
  const other = options().filter((value) => value !== (screen.getByLabelText(filter) as HTMLSelectElement).value);
  await userEvent.selectOptions(screen.getByLabelText(filter), other[0]!);
  await waitFor(() => expect(answers).toHaveLength(1));
  await userEvent.selectOptions(screen.getByLabelText(filter), other[1]!);
  await waitFor(() => expect(answers).toHaveLength(2));

  await act(async () => answers[1]!(page(row("Newest"))));
  await screen.findAllByText(/Newest/);
  await act(async () => answers[0]!(page(row("Stale"))));
  expect(screen.queryAllByText(/Stale/)).toHaveLength(0);
  expect(screen.queryAllByText(/Newest/).length).toBeGreaterThan(0);
});

it("keeps the search box, and the cursor in it, while the bookings are searched", async () => {
  api.listRegistrations.mockResolvedValueOnce(page(booking("Opening")));
  api.listRegistrations.mockImplementation(() => new Promise(() => undefined));
  render(<Academy />);
  const box = await screen.findByLabelText("Search bookings");
  await userEvent.type(box, "Ada");
  await waitFor(() => expect(api.listRegistrations).toHaveBeenLastCalledWith(expect.objectContaining({ search: "Ada" })));
  expect(box).toHaveFocus();
  expect(box).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Loading");
});
