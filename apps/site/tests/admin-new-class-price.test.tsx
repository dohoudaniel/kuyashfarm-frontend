import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { abilitiesOf } from "./accounts";

/**
 * A new class or programme waits for its price (A4 SEC-8; owner, 25 December
 * 2026). Only an administrator sets one. Staff make the class without it, and
 * it cannot be published until an administrator has said what it costs.
 */

const admin = {
  listStaffClasses: vi.fn(), listInstructors: vi.fn(), listStaffPrograms: vi.fn(),
  createClass: vi.fn(), updateClass: vi.fn(), createProgram: vi.fn(), updateProgram: vi.fn(),
};
vi.mock("@kuyash/api/admin", () =>
  Object.fromEntries(
    [...Object.keys(admin), "cancelClass", "checkSeats", "deleteClass", "createInstructor", "updateInstructor",
      "deleteInstructor", "deleteProgram"].map((name) => [
      name,
      (...a: unknown[]) => (admin as Record<string, (...x: unknown[]) => unknown>)[name]?.(...a),
    ]),
  ),
);
let role = "STAFF";
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ user: { role, abilities: abilitiesOf(role) } }),
}));

const { ManageClasses } = await import("@kuyash/backoffice/academy/ManageClasses");

const WAITING = {
  id: "c1", title: "Broiler week", slug: "broiler-week", instructor: "i1", program: null,
  scheduled_date: "2099-02-01T09:00:00Z", location: "The farm", price: "0.00", price_pending: true,
  total_seats: 20, seats_taken: 0, seats_left: 20, is_active: false, cancelled_at: null, description: "",
};
const COURSE = {
  id: "p1", title: "Aquaculture", slug: "aquaculture", duration: "", level: "ALL_LEVELS", price: "0.00",
  price_pending: true, category: "", is_active: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  role = "STAFF";
  admin.listStaffClasses.mockResolvedValue({ results: [WAITING], count: 1, page: 1, pages: 1, next: null, previous: null });
  admin.listInstructors.mockResolvedValue([{ id: "i1", name: "Ejiro", title: "", is_active: true }]);
  admin.listStaffPrograms.mockResolvedValue([COURSE]);
  for (const save of [admin.createClass, admin.updateClass, admin.createProgram, admin.updateProgram]) save.mockResolvedValue({});
});

const region = (name: RegExp) => screen.findByRole("region", { name });

describe("a new class", () => {
  it("is made by staff without a price, and says it waits for one", async () => {
    render(<ManageClasses />);
    const form = await region(/schedule a class/i);
    expect(within(form).queryByRole("textbox", { name: /price/i })).not.toBeInTheDocument();
    expect(form).toHaveTextContent(/an administrator sets the price/i);

    await userEvent.type(within(form).getByLabelText(/^title/i), "Layers week");
    await userEvent.selectOptions(within(form).getByLabelText(/instructor/i), "i1");
    await userEvent.type(within(form).getByLabelText(/date and time/i), "2099-03-01T09:00");
    await userEvent.click(within(form).getByRole("button", { name: /^schedule$/i }));

    await waitFor(() => expect(admin.createClass).toHaveBeenCalled());
    expect(admin.createClass.mock.calls[0]![0]).not.toHaveProperty("price");
    expect(await screen.findByRole("status")).toHaveTextContent(/hidden until an administrator sets the price/i);
  });

  it("has its date picked, and read back in words as the farm's time (A4 UX-11)", async () => {
    render(<ManageClasses />);
    const form = await region(/schedule a class/i);
    const date = within(form).getByLabelText(/date and time/i);
    expect(date).toHaveAttribute("type", "datetime-local");

    await userEvent.click(within(form).getByRole("button", { name: /^schedule$/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Choose the date and time.");
    expect(admin.createClass).not.toHaveBeenCalled();

    await userEvent.type(date, "2099-03-01T09:00");
    expect(form).toHaveTextContent("Sunday 1 March 2099, 9:00 am, farm time");
    await userEvent.click(within(form).getByRole("button", { name: /^schedule$/i }));
    await waitFor(() => expect(admin.createClass).toHaveBeenCalled());
    expect(admin.createClass.mock.calls[0]![0]).toMatchObject({ scheduled_date: "2099-03-01T08:00:00.000Z" });
  });

  it("cannot be published by staff while it waits, and is not called free", async () => {
    render(<ManageClasses />);
    const list = await region(/^classes$/i);
    expect(await within(list).findByText(/no price yet/i)).toBeInTheDocument();
    expect(list).not.toHaveTextContent("₦0");
    expect(within(list).queryByRole("button", { name: /publish/i })).not.toBeInTheDocument();
    expect(within(list).queryByRole("button", { name: /set the price/i })).not.toBeInTheDocument();
  });

  it("gets its price from an administrator, zero only when it is typed", async () => {
    role = "ADMIN";
    render(<ManageClasses />);
    const list = await region(/^classes$/i);
    await userEvent.click(await within(list).findByRole("button", { name: /set the price of broiler week/i }));
    const form = within(list).getByRole("form", { name: /price of broiler week/i });

    await userEvent.click(within(form).getByRole("button", { name: /save price/i }));
    expect(form).toHaveTextContent(/use a number like 25000/i);
    expect(admin.updateClass).not.toHaveBeenCalled();

    await userEvent.type(within(form).getByLabelText(/price/i), "0");
    await userEvent.click(within(form).getByRole("button", { name: /save price/i }));
    await waitFor(() => expect(admin.updateClass).toHaveBeenCalledWith("broiler-week", { price: "0" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/you can publish it now/i);
  });
});

describe("a new programme", () => {
  it("is made by staff without a price and waits for one", async () => {
    render(<ManageClasses />);
    const section = await region(/programmes/i);
    expect(within(section).getByText(/no price yet/i)).toBeInTheDocument();
    expect(within(section).queryByRole("button", { name: /publish/i })).not.toBeInTheDocument();
    expect(within(section).queryByRole("textbox", { name: /price/i })).not.toBeInTheDocument();

    await userEvent.type(within(section).getByLabelText(/^programme title/i), "Beekeeping");
    await userEvent.click(within(section).getByRole("button", { name: /add programme/i }));
    await waitFor(() => expect(admin.createProgram).toHaveBeenCalled());
    expect(admin.createProgram.mock.calls[0]![0]).not.toHaveProperty("price");
  });

  it("gets its price from an administrator", async () => {
    role = "ADMIN";
    render(<ManageClasses />);
    const section = await region(/programmes/i);
    await userEvent.click(within(section).getByRole("button", { name: /set the price of aquaculture/i }));
    const form = within(section).getByRole("form", { name: /price of aquaculture/i });
    await userEvent.type(within(form).getByLabelText(/price/i), "80000");
    await userEvent.click(within(form).getByRole("button", { name: /save price/i }));
    await waitFor(() => expect(admin.updateProgram).toHaveBeenCalledWith("aquaculture", { price: "80000" }));
  });
});
