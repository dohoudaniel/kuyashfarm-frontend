import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";
import { abilitiesOf, appsOf } from "./accounts";

/**
 * P8-F-3: the back office could not give anyone the driver app.
 *
 * "Add driver" asked for a name, a phone and a vehicle, with no account email,
 * and no screen listed drivers to edit, link to a sign-in or deactivate. The
 * API had all of it (`user_email` on the driver, administrators only, spec 24
 * decision 4), and the driver app's refusal told people to "ask an
 * administrator to link your account".
 */

const admin = {
  listRuns: vi.fn(),
  listDrivers: vi.fn(),
  planRun: vi.fn(),
  addStop: vi.fn(),
  startRun: vi.fn(),
  reorderStops: vi.fn(),
  assignDriver: vi.fn(),
  createDriver: vi.fn(),
  updateDriver: vi.fn(),
};
vi.mock("@kuyash/api/admin", () =>
  Object.fromEntries(
    Object.keys(admin).map((key) => [key, (...args: unknown[]) => admin[key as keyof typeof admin](...args)]),
  ),
);

let role = "ADMIN";
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({
    isLoading: false,
    isAuthenticated: true,
    isBackOffice: true,
    user: { role, full_name: "Ada", abilities: abilitiesOf(role), apps: appsOf(role) },
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/admin/delivery",
  useSearchParams: () => new URLSearchParams(),
}));

const DeliveryClient = (await import("@kuyash/backoffice/delivery/DeliveryClient")).default;

const MUSA = {
  id: "d1",
  full_name: "Musa Bello",
  phone: "08039876543",
  vehicle_registration: "LAG-244",
  vehicle_description: "",
  is_active: true,
  login_email: "musa@example.com",
};
const BOLA = {
  id: "d2",
  full_name: "Bola Ade",
  phone: "08031112222",
  vehicle_registration: "",
  vehicle_description: "",
  is_active: false,
  login_email: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  role = "ADMIN";
  admin.listRuns.mockResolvedValue([]);
  admin.listDrivers.mockResolvedValue([MUSA, BOLA]);
  admin.createDriver.mockResolvedValue({});
  admin.updateDriver.mockResolvedValue({});
});

function drivers() {
  return within(screen.getByRole("region", { name: "Drivers" }));
}

/** The board has loaded again after a change, and is showing. */
async function reloaded() {
  await waitFor(() => expect(admin.listDrivers.mock.calls.length).toBeGreaterThanOrEqual(2));
  // Let the reload finish: its mocked requests resolve within a turn.
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  await screen.findByRole("region", { name: "Drivers" });
}

function row(name: string) {
  return within(drivers().getByText(name).closest("li")!);
}

describe("adding a driver", () => {
  it("links an account when an email is given", async () => {
    render(<DeliveryClient />);
    await userEvent.click(await screen.findByRole("button", { name: /^add driver$/i }));
    const form = screen.getByRole("form", { name: /add a driver/i });
    await userEvent.type(within(form).getByLabelText(/full name/i), "Chidi Eze");
    await userEvent.type(within(form).getByLabelText(/phone/i), "08035556666");
    await userEvent.type(within(form).getByLabelText(/account email/i), " chidi@example.com ");
    await userEvent.click(within(form).getByRole("button", { name: "Add driver" }));

    await waitFor(() =>
      expect(admin.createDriver).toHaveBeenCalledWith({
        full_name: "Chidi Eze",
        phone: "08035556666",
        vehicle_registration: "",
        user_email: "chidi@example.com",
      }),
    );
  });

  it("refuses an email that is not one, and sends nothing", async () => {
    render(<DeliveryClient />);
    await userEvent.click(await screen.findByRole("button", { name: /^add driver$/i }));
    const form = screen.getByRole("form", { name: /add a driver/i });
    await userEvent.type(within(form).getByLabelText(/full name/i), "Chidi Eze");
    await userEvent.type(within(form).getByLabelText(/phone/i), "08035556666");
    await userEvent.type(within(form).getByLabelText(/account email/i), "chidi");
    await userEvent.click(within(form).getByRole("button", { name: "Add driver" }));

    expect(admin.createDriver).not.toHaveBeenCalled();
    expect(within(form).getAllByRole("alert").length).toBeGreaterThan(0);
  });
});

describe("the drivers list", () => {
  it("shows each driver, the account that signs in, and who is inactive", async () => {
    render(<DeliveryClient />);
    await screen.findByRole("region", { name: "Drivers" });

    expect(row("Musa Bello").getByText("musa@example.com")).toBeInTheDocument();
    expect(row("Bola Ade").getByText("No account linked")).toBeInTheDocument();
    expect(row("Bola Ade").getByText("Inactive")).toBeInTheDocument();
  });

  it("links an account to a driver who has none", async () => {
    render(<DeliveryClient />);
    await screen.findByRole("region", { name: "Drivers" });
    await userEvent.click(row("Bola Ade").getByRole("button", { name: "Edit Bola Ade" }));
    const form = screen.getByRole("form", { name: /edit bola ade/i });
    await userEvent.type(within(form).getByLabelText(/account email/i), "bola@example.com");
    await userEvent.click(within(form).getByRole("button", { name: "Save driver" }));

    await waitFor(() =>
      expect(admin.updateDriver).toHaveBeenCalledWith("d2", {
        full_name: "Bola Ade",
        phone: "08031112222",
        vehicle_registration: "",
        user_email: "bola@example.com",
      }),
    );
    // Said after the board reloads, not lost with it.
    await reloaded();
    expect(screen.getByText("Bola Ade saved. bola@example.com can now sign in to the driver app.")).toBeInTheDocument();
  });

  it("unlinks the account when its email is cleared", async () => {
    render(<DeliveryClient />);
    await screen.findByRole("region", { name: "Drivers" });
    await userEvent.click(row("Musa Bello").getByRole("button", { name: "Edit Musa Bello" }));
    const form = screen.getByRole("form", { name: /edit musa bello/i });
    expect(within(form).getByLabelText(/account email/i)).toHaveValue("musa@example.com");
    await userEvent.clear(within(form).getByLabelText(/account email/i));
    await userEvent.click(within(form).getByRole("button", { name: "Save driver" }));

    await waitFor(() =>
      expect(admin.updateDriver).toHaveBeenCalledWith("d1", expect.objectContaining({ user_email: null })),
    );
  });

  it("leaves the link alone when the email is unchanged", async () => {
    render(<DeliveryClient />);
    await screen.findByRole("region", { name: "Drivers" });
    await userEvent.click(row("Musa Bello").getByRole("button", { name: "Edit Musa Bello" }));
    const form = screen.getByRole("form", { name: /edit musa bello/i });
    await userEvent.clear(within(form).getByLabelText(/vehicle/i));
    await userEvent.type(within(form).getByLabelText(/vehicle/i), "LAG-999");
    await userEvent.click(within(form).getByRole("button", { name: "Save driver" }));

    await waitFor(() =>
      expect(admin.updateDriver).toHaveBeenCalledWith("d1", {
        full_name: "Musa Bello",
        phone: "08039876543",
        vehicle_registration: "LAG-999",
      }),
    );
  });

  it("shows the API's reason when it refuses the email", async () => {
    admin.updateDriver.mockRejectedValue(
      new ApiError("Validation failed.", 400, {
        user_email: ["No account uses this email. Ask them to sign up first."],
      }),
    );
    render(<DeliveryClient />);
    await screen.findByRole("region", { name: "Drivers" });
    await userEvent.click(row("Bola Ade").getByRole("button", { name: "Edit Bola Ade" }));
    const form = screen.getByRole("form", { name: /edit bola ade/i });
    await userEvent.type(within(form).getByLabelText(/account email/i), "nobody@example.com");
    await userEvent.click(within(form).getByRole("button", { name: "Save driver" }));

    expect(await within(form).findByText(/No account uses this email/)).toBeInTheDocument();
  });

  it("deactivates and reactivates a driver", async () => {
    render(<DeliveryClient />);
    await screen.findByRole("region", { name: "Drivers" });

    await userEvent.click(row("Musa Bello").getByRole("button", { name: "Deactivate Musa Bello" }));
    await waitFor(() => expect(admin.updateDriver).toHaveBeenCalledWith("d1", { is_active: false }));
    await reloaded();
    expect(screen.getByText("Musa Bello is inactive and cannot be given a run.")).toBeInTheDocument();

    await userEvent.click(row("Bola Ade").getByRole("button", { name: "Reactivate Bola Ade" }));
    await waitFor(() => expect(admin.updateDriver).toHaveBeenCalledWith("d2", { is_active: true }));
  });

  it("is read-only for staff, who may not change drivers (spec 24, decision 4)", async () => {
    role = "STAFF";
    render(<DeliveryClient />);
    await screen.findByRole("region", { name: "Drivers" });

    expect(row("Musa Bello").getByText("musa@example.com")).toBeInTheDocument();
    expect(drivers().queryByRole("button")).toBeNull();
  });
});
