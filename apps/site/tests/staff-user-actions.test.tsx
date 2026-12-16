import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";

import { expectOnAdminTable } from "./admin-table";
import { abilitiesOf } from "./accounts";

/**
 * F1: administrators deactivate, reactivate and move back-office members
 * between roles. The API enforces every rule; the screen does not offer a
 * control that can only fail.
 */

let me = { id: "me", role: "ADMIN", abilities: abilitiesOf("ADMIN") };
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ isAuthenticated: true, user: me }),
}));

const admin = {
  listStaffUsers: vi.fn(),
  getStaffUser: vi.fn(),
  getUserSummary: vi.fn(),
  deactivateUser: vi.fn(),
  reactivateUser: vi.fn(),
  changeUserRole: vi.fn(),
};
vi.mock("@kuyash/api/admin", () =>
  Object.fromEntries(
    Object.keys(admin).map((key) => [
      key,
      (...args: unknown[]) => admin[key as keyof typeof admin](...args),
    ]),
  ),
);
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/users",
}));

const UsersClient = (await import("@kuyash/backoffice/users/UsersClient")).default;

const STAFF_MEMBER = {
  id: "u2",
  email: "tunde@example.com",
  full_name: "Tunde Bello",
  phone: "",
  avatar: null,
  role: "STAFF",
  account_type: "RETAIL",
  is_email_verified: true,
  is_active: true,
  date_joined: "2026-02-10T09:00:00Z",
  order_count: 0,
  total_spent: "0.00",
  last_order_at: null,
};
const DETAIL = { ...STAFF_MEMBER, applications: [], academy_registrations: [] };

beforeEach(() => {
  vi.clearAllMocks();
  me = { id: "me", role: "ADMIN", abilities: abilitiesOf("ADMIN") };
  admin.listStaffUsers.mockResolvedValue({
    results: [STAFF_MEMBER],
    count: 1,
    next: null,
    previous: null,
  });
  admin.getUserSummary.mockResolvedValue(null);
  admin.getStaffUser.mockResolvedValue(DETAIL);
});

async function openTunde() {
  render(<UsersClient />);
  await userEvent.click(await screen.findByText("Tunde Bello"));
  return screen.findByRole("dialog");
}

describe("the list (BF-3)", () => {
  it("is on AdminTable, each account a card on a phone", async () => {
    render(<UsersClient />);
    await expectOnAdminTable("Users", ["Person", "Role", "Account type", "Orders", "Spent", "Joined"]);
  });

  it("opens an account from anywhere on its row, once", async () => {
    render(<UsersClient />);
    await userEvent.click(await screen.findByText("tunde@example.com"));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(admin.getStaffUser).toHaveBeenCalledTimes(1);
    expect(admin.getStaffUser).toHaveBeenCalledWith("u2");
  });

  it("opens an account once when its name is pressed", async () => {
    render(<UsersClient />);
    await userEvent.click(await screen.findByRole("button", { name: "Tunde Bello" }));
    await screen.findByRole("dialog");
    expect(admin.getStaffUser).toHaveBeenCalledTimes(1);
  });
});

describe("an administrator", () => {
  it("deactivates an account with a reason, after confirming", async () => {
    admin.deactivateUser.mockResolvedValue({ ...DETAIL, is_active: false });
    await openTunde();

    await userEvent.click(screen.getByRole("button", { name: /deactivate account/i }));
    await userEvent.type(screen.getByLabelText(/reason/i), "Left the company");
    await userEvent.click(screen.getByRole("button", { name: /confirm deactivation/i }));

    await waitFor(() =>
      expect(admin.deactivateUser).toHaveBeenCalledWith("u2", "Left the company"),
    );
    expect(await screen.findByRole("button", { name: /reactivate/i })).toBeInTheDocument();
  });

  it("moves a staff member to administrator", async () => {
    admin.changeUserRole.mockResolvedValue({ ...DETAIL, role: "ADMIN" });
    await openTunde();

    await userEvent.selectOptions(screen.getByLabelText(/back-office role/i), "ADMIN");
    await userEvent.click(screen.getByRole("button", { name: /change role/i }));

    await waitFor(() => expect(admin.changeUserRole).toHaveBeenCalledWith("u2", "ADMIN"));
  });

  it("shows the server's refusal", async () => {
    admin.changeUserRole.mockRejectedValue(
      new ApiError("This is the last active administrator.", 400),
    );
    await openTunde();

    await userEvent.selectOptions(screen.getByLabelText(/back-office role/i), "CUSTOMER");
    await userEvent.click(screen.getByRole("button", { name: /change role/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/last active administrator/i);
  });

  it("is not offered actions on their own account", async () => {
    me = { id: "u2", role: "ADMIN", abilities: abilitiesOf("ADMIN") };
    await openTunde();

    expect(screen.queryByRole("button", { name: /deactivate/i })).toBeNull();
    expect(screen.getByText(/your own account/i)).toBeInTheDocument();
  });
});

describe("the page's description (P8-F-12)", () => {
  it("does not call the page read-only for an administrator, who has actions on it", async () => {
    render(<UsersClient />);
    await screen.findByText("tunde@example.com");
    expect(screen.queryByText(/read-only/i)).toBeNull();
  });

  it("does for staff", async () => {
    me = { id: "me", role: "STAFF", abilities: abilitiesOf("STAFF") };
    render(<UsersClient />);
    expect(await screen.findByText(/read-only/i)).toBeInTheDocument();
  });
});

describe("a member of staff", () => {
  it("sees no administrator actions", async () => {
    me = { id: "me", role: "STAFF", abilities: abilitiesOf("STAFF") };
    await openTunde();

    expect(screen.queryByRole("region", { name: /administrator actions/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /deactivate/i })).toBeNull();
  });
});
