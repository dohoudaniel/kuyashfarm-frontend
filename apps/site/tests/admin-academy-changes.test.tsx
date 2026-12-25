import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";
import { abilitiesOf } from "./accounts";

/**
 * A4: staff could not move a class, call one off or cancel a paid student's
 * booking (BIZ-2), and the register stopped at 20 rows whatever was searched
 * for (FE-5). Owner, 24 December 2026: "Cancel class" is its own button, and
 * "Hide" warns that the people booked still expect the class.
 */

const admin = {
  listRegistrations: vi.fn(),
  listStaffClasses: vi.fn(),
  listInstructors: vi.fn(),
  listStaffPrograms: vi.fn(),
  updateClass: vi.fn(),
  cancelClass: vi.fn(),
};
vi.mock("@kuyash/api/admin", () =>
  Object.fromEntries(
    [...Object.keys(admin), "markAttended", "recordClassPayment", "releaseHold", "createClass", "deleteClass",
      "createInstructor", "updateInstructor", "deleteInstructor", "checkSeats", "createProgram", "updateProgram",
      "deleteProgram"].map((name) => [
      name,
      (...a: unknown[]) => (admin as Record<string, (...x: unknown[]) => unknown>)[name]?.(...a),
    ]),
  ),
);
const cancelRegistration = vi.fn();
vi.mock("@kuyash/api/academy", async (original) => ({
  ...(await original<typeof import("@kuyash/api/academy")>()),
  cancelRegistration: (...a: unknown[]) => cancelRegistration(...a),
}));

// Prices are an administrator's (A4 SEC-8), so the screen asks who is signed in.
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ user: { role: "ADMIN", abilities: abilitiesOf("ADMIN") } }),
}));

const AcademyClient = (await import("@kuyash/backoffice/academy/AcademyClient")).default;
const { ManageClasses } = await import("@kuyash/backoffice/academy/ManageClasses");

const page = (results: unknown[], extra = {}) => ({
  results, count: results.length, page: 1, pages: 1, next: null, previous: null, ...extra,
});

const CLS = {
  id: "c1", title: "Poultry basics", slug: "poultry-basics", instructor: "i1", program: null,
  // 10:00 at the farm.
  scheduled_date: "2099-02-01T09:00:00Z",
  location: "Kuyash Integrated Farm", price: "25000.00", total_seats: 20, seats_taken: 3, seats_left: 17,
  is_active: true, cancelled_at: null, description: "",
};
const booking = (status: string, extra = {}) => ({
  id: `r-${status}`, reference: `KFA-${status}`, full_name: "Ada Obi", email: "ada@example.com",
  phone: "08030000000", class_title: "Poultry basics", scheduled_date: CLS.scheduled_date, status,
  refund_status: "", ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  admin.listRegistrations.mockResolvedValue(page([booking("CONFIRMED")]));
  admin.listStaffClasses.mockResolvedValue(page([CLS]));
  admin.listInstructors.mockResolvedValue([{ id: "i1", name: "Ejiro", title: "", is_active: true }]);
  admin.listStaffPrograms.mockResolvedValue([]);
  admin.updateClass.mockResolvedValue(CLS);
  admin.cancelClass.mockResolvedValue({ told: 3, refunded_online: 1, refund_by_hand: [] });
  cancelRegistration.mockResolvedValue({});
});

/** The first screen of a run loads its code too, which outlasts the usual second on a busy machine. */
const FIRST_LOAD = { timeout: 5000 };

describe("moving a class", () => {
  async function open() {
    render(<ManageClasses />);
    await userEvent.click(await screen.findByRole("button", { name: "Change the date or place of Poultry basics" }, FIRST_LOAD));
    return screen.getByRole("form", { name: /date and place of poultry basics/i });
  }

  it("shows the farm's time, says who will be told, and sends the new date", async () => {
    const form = await open();
    const date = within(form).getByLabelText(/date and time/i);
    expect(date).toHaveValue("2099-02-01T10:00");
    expect(form).toHaveTextContent(/3 people are booked/i);
    expect(form).toHaveTextContent(/emailed/i);

    await userEvent.clear(date);
    await userEvent.type(date, "2099-02-08T14:30");
    await userEvent.click(within(form).getByRole("button", { name: "Save and tell 3 people" }));

    await waitFor(() =>
      expect(admin.updateClass).toHaveBeenCalledWith("poultry-basics", { scheduled_date: "2099-02-08T13:30:00.000Z" }),
    );
    expect(await screen.findByText(/3 people are being emailed/i)).toBeInTheDocument();
  });

  it("sends nothing when nothing changed", async () => {
    const form = await open();
    await userEvent.click(within(form).getByRole("button", { name: /^save/i }));

    expect(admin.updateClass).not.toHaveBeenCalled();
    expect(screen.queryByRole("form", { name: /date and place/i })).not.toBeInTheDocument();
  });

  it("promises no email when nobody is booked", async () => {
    admin.listStaffClasses.mockResolvedValue(page([{ ...CLS, seats_taken: 0 }]));
    const form = await open();
    expect(within(form).getByRole("button", { name: "Save" })).toBeInTheDocument();
    expect(form).not.toHaveTextContent(/emailed/i);
  });
});

describe("cancelling a class", () => {
  async function open() {
    render(<ManageClasses />);
    await userEvent.click(await screen.findByRole("button", { name: "Cancel the class Poultry basics" }, FIRST_LOAD));
    return screen.getByRole("form", { name: /cancel poultry basics/i });
  }

  it("needs a reason, then tells and refunds everyone", async () => {
    const form = await open();
    expect(form).toHaveTextContent(/3 people are booked/i);
    expect(form).toHaveTextContent(/refunded in full/i);
    const confirm = within(form).getByRole("button", { name: "Cancel class and tell 3 people" });

    await userEvent.click(confirm);
    expect(admin.cancelClass).not.toHaveBeenCalled();
    expect(within(form).getByText(/say why/i)).toBeInTheDocument();

    await userEvent.type(within(form).getByLabelText(/reason/i), "The trainer is ill");
    await userEvent.click(confirm);
    await waitFor(() => expect(admin.cancelClass).toHaveBeenCalledWith("poultry-basics", "The trainer is ill"));
    expect(await screen.findByText(/3 people told.*1 online payment/i)).toBeInTheDocument();
  });

  it("lists who is owed money by hand", async () => {
    admin.cancelClass.mockResolvedValue({
      told: 1, refunded_online: 0,
      refund_by_hand: [{ reference: "KFA-1", full_name: "Bola Ade", phone: "08031112222", amount: "25000.00" }],
    });
    const form = await open();
    await userEvent.type(within(form).getByLabelText(/reason/i), "Flood");
    await userEvent.click(within(form).getByRole("button", { name: /^cancel class/i }));

    const owed = await screen.findByRole("region", { name: /return by hand/i });
    expect(owed).toHaveTextContent("Bola Ade");
    expect(owed).toHaveTextContent("08031112222");
    expect(owed).toHaveTextContent("₦25,000");
  });

  it("brings the result into view: it is at the top, the class may be far below", async () => {
    const scrolled = vi.fn();
    Element.prototype.scrollIntoView = scrolled;
    const form = await open();
    expect(scrolled).not.toHaveBeenCalled();
    await userEvent.type(within(form).getByLabelText(/reason/i), "Flood");
    await userEvent.click(within(form).getByRole("button", { name: /^cancel class/i }));

    await screen.findByText(/3 people told/i);
    await waitFor(() => expect(scrolled).toHaveBeenCalled());
  });

  it("can be backed out of", async () => {
    const form = await open();
    await userEvent.click(within(form).getByRole("button", { name: "Keep the class" }));
    expect(admin.cancelClass).not.toHaveBeenCalled();
  });

  it("offers nothing more on a cancelled class", async () => {
    admin.listStaffClasses.mockResolvedValue(
      page([{ ...CLS, is_active: false, cancelled_at: "2099-01-01T09:00:00Z", seats_taken: 0 }]),
    );
    render(<ManageClasses />);
    expect(await screen.findByText("Cancelled")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /publish poultry|cancel the class|date or place/i })).toBeNull();
  });

  it("is not offered once the class has happened", async () => {
    admin.listStaffClasses.mockResolvedValue(page([{ ...CLS, scheduled_date: "2020-01-01T09:00:00Z" }]));
    render(<ManageClasses />);
    expect(await screen.findByText("Poultry basics")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /cancel the class/i })).toBeNull();
  });
});

describe("hiding a class", () => {
  it("warns that the people booked still expect it", async () => {
    render(<ManageClasses />);
    await userEvent.click(await screen.findByRole("button", { name: "Hide Poultry basics" }));

    const dialog = await screen.findByRole("dialog", { name: /hide/i });
    expect(dialog).toHaveTextContent(/3 people are booked/i);
    expect(dialog).toHaveTextContent(/nobody is told/i);
    expect(admin.updateClass).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Hide class" }));
    await waitFor(() => expect(admin.updateClass).toHaveBeenCalledWith("poultry-basics", { is_active: false }));
  });

  it("asks nothing when nobody is booked", async () => {
    admin.listStaffClasses.mockResolvedValue(page([{ ...CLS, seats_taken: 0 }]));
    render(<ManageClasses />);
    await userEvent.click(await screen.findByRole("button", { name: "Hide Poultry basics" }));
    await waitFor(() => expect(admin.updateClass).toHaveBeenCalled());
  });
});

describe("finding a class", () => {
  it("searches, and loads the next page", async () => {
    admin.listStaffClasses.mockImplementation(async (params?: { page?: number }) =>
      params?.page === 2
        ? page([{ ...CLS, id: "c2", slug: "fish", title: "Fish farming" }], { count: 2 })
        : page([CLS], { count: 2, next: "…?page=2" }),
    );
    render(<ManageClasses />);
    await userEvent.click(await screen.findByRole("button", { name: "Show more classes" }));
    expect(await screen.findByText("Fish farming")).toBeInTheDocument();
    expect(screen.getByText("Poultry basics")).toBeInTheDocument();

    await userEvent.type(screen.getByRole("searchbox", { name: /search classes/i }), "fish");
    await waitFor(() => expect(admin.listStaffClasses).toHaveBeenLastCalledWith({ search: "fish", page: 1 }));
  });
});

describe("the register", () => {
  it("filters by class", async () => {
    render(<AcademyClient />);
    const filter = await screen.findByRole("combobox", { name: /filter by class/i });
    await within(filter).findByRole("option", { name: /poultry basics/i });
    await userEvent.selectOptions(filter, "poultry-basics");

    await waitFor(() =>
      expect(admin.listRegistrations).toHaveBeenLastCalledWith(
        expect.objectContaining({ classSlug: "poultry-basics", page: 1 }),
      ),
    );
  });

  it("says how many there are and loads the rest", async () => {
    admin.listRegistrations.mockImplementation(async (params?: { page?: number }) =>
      params?.page === 2
        ? page([booking("ATTENDED")], { count: 2 })
        : page([booking("CONFIRMED")], { count: 2, next: "…?page=2" }),
    );
    render(<AcademyClient />);
    expect(await screen.findByText("1 of 2 bookings shown.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show more bookings" }));

    expect(await screen.findByText("KFA-ATTENDED")).toBeInTheDocument();
    expect(screen.getByText("KFA-CONFIRMED")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show more bookings" })).toBeNull();
  });

  it("cancels a student's booking after asking", async () => {
    render(<AcademyClient />);
    await userEvent.click(await screen.findByRole("button", { name: "Cancel booking: KFA-CONFIRMED" }));
    const dialog = await screen.findByRole("dialog", { name: /cancel this booking/i });
    expect(dialog).toHaveTextContent(/Ada Obi/);
    expect(dialog).toHaveTextContent(/refunded in full/i);
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel booking" }));

    await waitFor(() => expect(cancelRegistration).toHaveBeenCalledWith("KFA-CONFIRMED"));
    expect(await screen.findByText(/booking is cancelled/i)).toBeInTheDocument();
  });

  it("offers no refund to someone who did not turn up", async () => {
    admin.listRegistrations.mockResolvedValue(page([booking("CONFIRMED", { scheduled_date: "2020-01-01T09:00:00Z" })]));
    render(<AcademyClient />);
    await screen.findByText("KFA-CONFIRMED");
    expect(screen.queryByRole("button", { name: /cancel booking/i })).toBeNull();
  });

  it("says where a cancelled booking's money is", async () => {
    admin.listRegistrations.mockResolvedValue(page([booking("CANCELLED", { refund_status: "BY_HAND" })]));
    render(<AcademyClient />);
    expect(await screen.findByText("Refund by hand")).toBeInTheDocument();
  });

  it("shows why a booking could not be cancelled", async () => {
    cancelRegistration.mockRejectedValue(new ApiError("Someone who attended cannot be un-registered.", 400));
    render(<AcademyClient />);
    await userEvent.click(await screen.findByRole("button", { name: /cancel booking/i }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Cancel booking" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/cannot be un-registered/i);
  });
});
