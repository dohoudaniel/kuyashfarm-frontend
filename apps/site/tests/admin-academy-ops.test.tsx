import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";
import { abilitiesOf } from "./accounts";

/**
 * Academy operations with an API and no screen (Phase 4 task 4; A1 section 8):
 *
 *  * programme management — `staff/academy/programs/`. Classes belong to a
 *    programme, and the public programme list reads this table, so without a
 *    screen nobody could add one;
 *  * the seat check — does a class's seat counter match the bookings that
 *    hold seats;
 *  * releasing an unpaid hold (Phase 1, ACAD-2) — gives a seat back when a
 *    booking awaiting payment will not be paid.
 */

const admin = {
  listRegistrations: vi.fn(),
  markAttended: vi.fn(),
  recordClassPayment: vi.fn(),
  releaseHold: vi.fn(),
  listStaffClasses: vi.fn(),
  listInstructors: vi.fn(),
  createClass: vi.fn(),
  updateClass: vi.fn(),
  deleteClass: vi.fn(),
  createInstructor: vi.fn(),
  deleteInstructor: vi.fn(),
  checkSeats: vi.fn(),
  listStaffPrograms: vi.fn(),
  createProgram: vi.fn(),
  updateProgram: vi.fn(),
  deleteProgram: vi.fn(),
};
vi.mock("@kuyash/api/admin", () =>
  Object.fromEntries(
    Object.keys(admin).map((name) => [
      name,
      (...a: unknown[]) => (admin as Record<string, (...x: unknown[]) => unknown>)[name]!(...a),
    ]),
  ),
);

// Prices are an administrator's (A4 SEC-8), so the screen asks who is signed in.
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ user: { role: "ADMIN", abilities: abilitiesOf("ADMIN") } }),
}));

const AcademyClient = (await import("@kuyash/backoffice/academy/AcademyClient")).default;
const { ManageClasses } = await import("@kuyash/backoffice/academy/ManageClasses");

function page(results: unknown[]) {
  return { results, count: results.length, page: 1, pages: 1, next: null, previous: null };
}

// A class already held unless a test says otherwise: attendance is recorded
// from the day of the class (P8-F-10).
function registration(status: string, scheduled_date = "2026-01-10T09:00:00Z") {
  return {
    id: `r-${status}`,
    reference: `KFA-${status}`,
    full_name: "Ada Obi",
    email: "ada@example.com",
    phone: "08030000000",
    class_title: "Poultry basics",
    scheduled_date,
    status,
  };
}

const cls = {
  id: "c1",
  title: "Poultry basics",
  slug: "poultry-basics",
  instructor: "i1",
  program: "p1",
  scheduled_date: "2027-02-01T09:00:00Z",
  location: "Kuyash Integrated Farm",
  price: "25000.00",
  total_seats: 20,
  seats_taken: 3,
  seats_left: 17,
  is_active: true,
  description: "",
};

const program = {
  id: "p1",
  title: "Poultry Production",
  slug: "poultry-production",
  description: "",
  duration: "3 months",
  level: "BEGINNER",
  price: "100000.00",
  certification: "",
  outcomes: [],
  category: "Livestock",
  icon: "Bird",
  sort_order: 0,
  is_active: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  admin.listRegistrations.mockResolvedValue(page([registration("PENDING_PAYMENT"), registration("CONFIRMED")]));
  admin.releaseHold.mockResolvedValue({});
  admin.listStaffClasses.mockResolvedValue(page([cls]));
  admin.listInstructors.mockResolvedValue([{ id: "i1", name: "Ejiro", title: "", is_active: true }]);
  admin.listStaffPrograms.mockResolvedValue([program]);
  admin.checkSeats.mockResolvedValue({ registrations_holding_seats: 3, seats_taken: 3, reconciles: true });
  admin.createProgram.mockResolvedValue(program);
  admin.updateProgram.mockResolvedValue(program);
  admin.deleteProgram.mockResolvedValue(null);
  admin.createClass.mockResolvedValue(cls);
});

describe("releasing an unpaid hold", () => {
  it("is offered only on a booking awaiting payment", async () => {
    render(<AcademyClient />);

    expect(await screen.findByRole("button", { name: /release seat held by KFA-PENDING_PAYMENT/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /release seat held by KFA-CONFIRMED/i })).not.toBeInTheDocument();
  });

  it("asks first in a dialog, then releases and says so", async () => {
    // The in-app ConfirmDialog, not the browser's confirm() (BO-5).
    const native = vi.spyOn(window, "confirm");
    render(<AcademyClient />);
    await userEvent.click(await screen.findByRole("button", { name: /release seat held by KFA-PENDING_PAYMENT/i }));

    const dialog = await screen.findByRole("dialog", { name: /release/i });
    expect(dialog).toHaveTextContent(/Ada Obi/);
    expect(dialog).toHaveTextContent(/KFA-PENDING_PAYMENT/);
    expect(dialog).toHaveTextContent(/booking is cancelled/i);
    expect(admin.releaseHold).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByRole("button", { name: /^release seat$/i }));
    await waitFor(() => expect(admin.releaseHold).toHaveBeenCalledWith("KFA-PENDING_PAYMENT"));
    expect(await screen.findByText(/seat released/i)).toBeInTheDocument();
    expect(native).not.toHaveBeenCalled();
  });

  it("does nothing when the dialog is cancelled", async () => {
    render(<AcademyClient />);
    await userEvent.click(await screen.findByRole("button", { name: /release seat held by KFA-PENDING_PAYMENT/i }));

    const dialog = await screen.findByRole("dialog", { name: /release/i });
    await userEvent.click(within(dialog).getByRole("button", { name: /^cancel$/i }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(admin.releaseHold).not.toHaveBeenCalled();
  });

  it("shows the refusal when the booking was paid in the meantime", async () => {
    admin.releaseHold.mockRejectedValue(new ApiError("This booking is paid; cancel and refund it instead.", 409));
    render(<AcademyClient />);
    await userEvent.click(await screen.findByRole("button", { name: /release seat held by KFA-PENDING_PAYMENT/i }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: /^release seat$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/booking is paid/i);
  });
});

describe("paying at the farm (spec 18 AP-3)", () => {
  beforeEach(() => {
    admin.listRegistrations.mockResolvedValue(
      page([registration("PENDING_PAYMENT"), registration("CONFIRMED"), registration("CANCELLED")]),
    );
    admin.recordClassPayment.mockResolvedValue({});
    admin.markAttended.mockResolvedValue({});
  });

  it("offers only what the API would accept for each booking", async () => {
    render(<AcademyClient />);

    const pending = (await screen.findByText("KFA-PENDING_PAYMENT")).closest("tr")!;
    expect(within(pending).getByRole("button", { name: /^record payment/i })).toBeInTheDocument();
    expect(within(pending).getByRole("button", { name: /^paid and attended/i })).toBeInTheDocument();
    expect(within(pending).queryByRole("button", { name: /^mark attended/i })).toBeNull();

    const confirmed = screen.getByText("KFA-CONFIRMED").closest("tr")!;
    expect(within(confirmed).getByRole("button", { name: /^mark attended/i })).toBeInTheDocument();
    expect(within(confirmed).queryByRole("button", { name: /^record payment/i })).toBeNull();

    const cancelled = screen.getByText("KFA-CANCELLED").closest("tr")!;
    expect(within(cancelled).queryByRole("button")).toBeNull();
  });

  it("records a payment with its method and reference", async () => {
    render(<AcademyClient />);

    await userEvent.click(
      await screen.findByRole("button", { name: /^record payment for KFA-PENDING_PAYMENT/i }),
    );
    const form = screen.getByRole("form", { name: /payment for KFA-PENDING_PAYMENT/i });
    await userEvent.selectOptions(within(form).getByRole("combobox", { name: /paid by/i }), "Bank transfer");
    await userEvent.type(within(form).getByRole("textbox", { name: /reference/i }), "TRF-0091");
    await userEvent.click(within(form).getByRole("button", { name: "Record payment" }));

    await waitFor(() =>
      expect(admin.recordClassPayment).toHaveBeenCalledWith("KFA-PENDING_PAYMENT", {
        method: "TRANSFER",
        reference: "TRF-0091",
      }),
    );
    expect(admin.markAttended).not.toHaveBeenCalled();
    expect(await screen.findByText(/payment recorded for ada obi/i)).toBeInTheDocument();
  });

  it("pays and checks in at once, cash by default", async () => {
    render(<AcademyClient />);

    await userEvent.click(
      await screen.findByRole("button", { name: /^paid and attended: KFA-PENDING_PAYMENT/i }),
    );
    const form = screen.getByRole("form", { name: /payment for KFA-PENDING_PAYMENT/i });
    await userEvent.click(within(form).getByRole("button", { name: "Record payment and mark attended" }));

    await waitFor(() =>
      expect(admin.markAttended).toHaveBeenCalledWith("KFA-PENDING_PAYMENT", {
        method: "CASH",
        reference: "",
      }),
    );
    expect(admin.recordClassPayment).not.toHaveBeenCalled();
  });

  it("marks a confirmed booking attended with nothing else", async () => {
    render(<AcademyClient />);

    await userEvent.click(await screen.findByRole("button", { name: /^mark attended/i }));

    await waitFor(() => expect(admin.markAttended).toHaveBeenCalledWith("KFA-CONFIRMED"));
  });
});

describe("attendance waits for the day of the class (P8-F-10)", () => {
  const nextYear = `${new Date().getFullYear() + 1}-01-01T09:00:00Z`;

  it("offers no check-in on a booking for a class still to come", async () => {
    admin.listRegistrations.mockResolvedValue(
      page([
        { ...registration("CONFIRMED", nextYear), id: "r-c", reference: "KFA-LATER-C" },
        { ...registration("PENDING_PAYMENT", nextYear), id: "r-p", reference: "KFA-LATER-P" },
      ]),
    );
    render(<AcademyClient />);

    const confirmed = (await screen.findByText("KFA-LATER-C")).closest("tr")!;
    expect(within(confirmed).queryByRole("button", { name: /mark attended/i })).toBeNull();
    expect(confirmed).toHaveTextContent(/attendance from 1 jan/i);

    const pending = screen.getByText("KFA-LATER-P").closest("tr")!;
    expect(within(pending).queryByRole("button", { name: /paid and attended/i })).toBeNull();
    // Paying ahead and giving the seat back still make sense before the day.
    expect(within(pending).getByRole("button", { name: /^record payment/i })).toBeInTheDocument();
    expect(within(pending).getByRole("button", { name: /^release seat/i })).toBeInTheDocument();
  });

  it("offers it on the day itself", async () => {
    admin.listRegistrations.mockResolvedValue(
      page([registration("CONFIRMED", new Date(Date.now() + 60_000).toISOString())]),
    );
    render(<AcademyClient />);

    expect(await screen.findByRole("button", { name: /mark attended/i })).toBeInTheDocument();
  });
});

describe("the seat check", () => {
  it("says when the counter matches the bookings", async () => {
    render(<ManageClasses />);
    await userEvent.click(await screen.findByRole("button", { name: /check seats for poultry basics/i }));

    await waitFor(() => expect(admin.checkSeats).toHaveBeenCalledWith("poultry-basics"));
    expect(await screen.findByText(/3 seats taken, matching 3 bookings/i)).toBeInTheDocument();
  });

  it("warns when it does not", async () => {
    admin.checkSeats.mockResolvedValue({ registrations_holding_seats: 2, seats_taken: 3, reconciles: false });
    render(<ManageClasses />);
    await userEvent.click(await screen.findByRole("button", { name: /check seats for poultry basics/i }));

    const warning = await screen.findByRole("alert");
    expect(warning).toHaveTextContent(/does not match/i);
    expect(warning).toHaveTextContent(/3/);
    expect(warning).toHaveTextContent(/2/);
  });
});

describe("programmes", () => {
  it("lists every programme, active or hidden", async () => {
    admin.listStaffPrograms.mockResolvedValue([program, { ...program, id: "p2", slug: "old", title: "Old course", is_active: false }]);
    render(<ManageClasses />);

    const section = await screen.findByRole("region", { name: /programmes/i });
    expect(within(section).getByText("Poultry Production")).toBeInTheDocument();
    expect(within(section).getByText("Old course")).toBeInTheDocument();
    expect(within(section).getByText(/hidden/i)).toBeInTheDocument();
  });

  it("adds a programme, with one outcome per line", async () => {
    render(<ManageClasses />);
    const section = await screen.findByRole("region", { name: /programmes/i });

    await userEvent.type(within(section).getByLabelText(/^programme title/i), "Aquaculture");
    await userEvent.type(within(section).getByLabelText(/duration/i), "2 months");
    await userEvent.type(within(section).getByLabelText(/^price/i), "80000");
    await userEvent.type(within(section).getByLabelText(/outcomes/i), "Build a pond{enter}Breed catfish");
    await userEvent.click(within(section).getByRole("button", { name: /add programme/i }));

    await waitFor(() =>
      expect(admin.createProgram).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Aquaculture",
          duration: "2 months",
          price: "80000",
          outcomes: ["Build a pond", "Breed catfish"],
        }),
      ),
    );
  });

  it("hides a programme rather than deleting it", async () => {
    render(<ManageClasses />);
    const section = await screen.findByRole("region", { name: /programmes/i });

    await userEvent.click(within(section).getByRole("button", { name: /hide poultry production/i }));
    await waitFor(() => expect(admin.updateProgram).toHaveBeenCalledWith("poultry-production", { is_active: false }));
  });

  it("shows the refusal to delete a programme that still has classes", async () => {
    admin.deleteProgram.mockRejectedValue(new ApiError("Classes still belong to this programme. Deactivate it instead.", 400));
    render(<ManageClasses />);
    const section = await screen.findByRole("region", { name: /programmes/i });

    await userEvent.click(within(section).getByRole("button", { name: /delete poultry production/i }));
    const dialog = await screen.findByRole("dialog", { name: /delete/i });
    expect(dialog).toHaveTextContent(/Poultry Production/);
    await userEvent.click(within(dialog).getByRole("button", { name: /^delete programme$/i }));

    await waitFor(() => expect(admin.deleteProgram).toHaveBeenCalledWith("poultry-production"));
    expect(await screen.findByRole("alert")).toHaveTextContent(/deactivate it instead/i);
  });

  it("asks before deleting a programme, and cancelling deletes nothing", async () => {
    const native = vi.spyOn(window, "confirm");
    render(<ManageClasses />);
    const section = await screen.findByRole("region", { name: /programmes/i });

    await userEvent.click(within(section).getByRole("button", { name: /delete poultry production/i }));
    const dialog = await screen.findByRole("dialog", { name: /delete/i });
    await userEvent.click(within(dialog).getByRole("button", { name: /^cancel$/i }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(admin.deleteProgram).not.toHaveBeenCalled();
    expect(native).not.toHaveBeenCalled();
  });

  it("lets a new class belong to a programme", async () => {
    render(<ManageClasses />);
    const form = await screen.findByRole("region", { name: /schedule a class/i });

    await userEvent.type(within(form).getByLabelText(/^title/i), "Broiler week");
    await userEvent.selectOptions(within(form).getByLabelText(/^programme/i), "p1");
    await userEvent.selectOptions(within(form).getByLabelText(/instructor/i), "i1");
    await userEvent.type(within(form).getByLabelText(/date and time/i), "2027-03-01T09:00");
    await userEvent.type(within(form).getByLabelText(/price \(₦/i), "0");
    await userEvent.click(within(form).getByRole("button", { name: /^schedule$/i }));

    await waitFor(() => expect(admin.createClass).toHaveBeenCalledWith(expect.objectContaining({ program: "p1" })));
  });
});

describe("names per row (P8-F-11)", () => {
  it("names a class's Hide button after the class", async () => {
    render(<ManageClasses />);
    expect(await screen.findByRole("button", { name: "Hide Poultry basics" })).toBeInTheDocument();
  });

  it("names Mark attended after the booking", async () => {
    render(<AcademyClient />);
    expect(await screen.findByRole("button", { name: "Mark attended: KFA-CONFIRMED" })).toBeInTheDocument();
  });
});

describe("deleting a class", () => {
  it("asks in a dialog first, then deletes", async () => {
    const native = vi.spyOn(window, "confirm");
    admin.deleteClass.mockResolvedValue(null);
    render(<ManageClasses />);

    await userEvent.click(await screen.findByRole("button", { name: /^delete poultry basics$/i }));
    const dialog = await screen.findByRole("dialog", { name: /delete/i });
    expect(dialog).toHaveTextContent(/Poultry basics/);
    expect(admin.deleteClass).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByRole("button", { name: /^delete class$/i }));
    await waitFor(() => expect(admin.deleteClass).toHaveBeenCalledWith("poultry-basics"));
    expect(native).not.toHaveBeenCalled();
  });

  it("deletes nothing when the dialog is cancelled", async () => {
    render(<ManageClasses />);

    await userEvent.click(await screen.findByRole("button", { name: /^delete poultry basics$/i }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: /^cancel$/i }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(admin.deleteClass).not.toHaveBeenCalled();
  });
});
