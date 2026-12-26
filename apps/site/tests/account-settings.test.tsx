import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * Profile and settings, as designed for the customer area (part E,
 * 16 December 2026): one page of sections (Profile, Delivery addresses,
 * Sign-in and security, Business accounts) with a Settings nav on wide
 * screens and the design's menu on a phone. Addresses can be edited, not
 * only added and deleted.
 */

const logout = vi.fn();
const auth = {
  user: null as Record<string, unknown> | null,
  isAuthenticated: true,
  isLoading: false,
  updateProfile: vi.fn(),
  setAvatar: vi.fn(),
  clearAvatar: vi.fn(),
  logout,
};
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/profile" }));

const api = vi.hoisted(() => ({
  listAddresses: vi.fn(),
  createAddress: vi.fn(),
  updateAddress: vi.fn(),
  deleteAddress: vi.fn(),
  resendVerification: vi.fn(),
  changePassword: vi.fn(),
  myApplications: vi.fn(),
}));
vi.mock("@kuyash/api/auth", () => ({
  listAddresses: () => api.listAddresses(),
  createAddress: (...a: unknown[]) => api.createAddress(...a),
  updateAddress: (...a: unknown[]) => api.updateAddress(...a),
  deleteAddress: (...a: unknown[]) => api.deleteAddress(...a),
  resendVerification: () => api.resendVerification(),
  changePassword: (...a: unknown[]) => api.changePassword(...a),
}));
vi.mock("@kuyash/api/applications", () => ({
  myApplications: () => api.myApplications(),
  listStates: () => Promise.resolve([{ name: "Lagos" }, { name: "FCT" }]),
}));
vi.mock("@kuyash/api/academy", () => ({ myRegistrations: () => Promise.resolve([]) }));
vi.mock("@kuyash/auth/TwoFactorSection", () => ({ TwoFactorSection: () => <section aria-label="Two-step sign-in" /> }));
vi.mock("@/components/account/SignOutEverywhereSection", () => ({ SignOutEverywhereSection: () => null }));
vi.mock("@/components/account/YourDataSection", () => ({ YourDataSection: () => null }));
vi.mock("@/components/account/BusinessDetailsSection", () => ({
  BusinessDetailsSection: () => <p>Business details form</p>,
}));

const ProfileClient = (await import("@/app/profile/ProfileClient")).default;

const USER = {
  id: "u1",
  email: "ada@example.com",
  full_name: "Ada Obi",
  phone: "",
  avatar: null,
  role: "CUSTOMER",
  account_type: "RETAIL",
  is_email_verified: true,
  gets_bulk_pricing: false,
  is_back_office: false,
  admin_url: null,
  date_joined: "2026-02-10T09:00:00Z",
};

const HOME = {
  id: "a1",
  label: "Home",
  recipient_name: "Ada Obi",
  street: "12 Admiralty Way",
  city: "Lekki",
  state: "Lagos",
  postal_code: "",
  country: "NG",
  phone: "08031234567",
  is_default: true,
  created_at: "2026-12-01T09:00:00Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  auth.user = { ...USER };
  auth.isAuthenticated = true;
  api.listAddresses.mockResolvedValue({ results: [HOME], count: 1 });
  api.myApplications.mockResolvedValue([]);
});

describe("profile and settings, as designed", () => {
  it("has a Settings nav that jumps to each section", async () => {
    render(<ProfileClient />);
    const nav = await screen.findByRole("navigation", { name: "Settings" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Profile", "#profile"],
      ["Delivery addresses", "#addresses"],
      ["Sign-in and security", "#security"],
      ["Business accounts", "#business"],
    ]);
    for (const name of ["Profile", "Delivery addresses", "Sign-in and security"]) {
      expect(screen.getByRole("region", { name })).toBeInTheDocument();
    }
  });

  it("asks for a phone number so the driver can call", async () => {
    render(<ProfileClient />);
    const profile = await screen.findByRole("region", { name: "Profile" });
    expect(within(profile).getByText("Add one so our driver can call you at the gate.")).toBeInTheDocument();
    expect(within(profile).getByText("ada@example.com")).toBeInTheDocument();
    expect(within(profile).getByText("Verified")).toBeInTheDocument();
  });

  it("says an unverified email is not verified, with a way to resend", async () => {
    auth.user = { ...USER, is_email_verified: false };
    render(<ProfileClient />);
    const profile = await screen.findByRole("region", { name: "Profile" });
    expect(within(profile).getByText("Not verified")).toBeInTheDocument();
    expect(within(profile).getByRole("button", { name: "Resend the link" })).toBeInTheDocument();
  });

  it("asks before deleting an address (A4 FE-24)", async () => {
    api.deleteAddress.mockResolvedValue(null);
    render(<ProfileClient />);
    await userEvent.click(await screen.findByRole("button", { name: "Delete Home" }));
    const dialog = screen.getByRole("dialog", { name: "Delete this address?" });
    expect(dialog).toHaveTextContent("12 Admiralty Way");
    expect(api.deleteAddress).not.toHaveBeenCalled();
    api.listAddresses.mockResolvedValue({ results: [], count: 0 });
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete address" }));
    expect(api.deleteAddress).toHaveBeenCalledWith("a1");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Delete Home" })).not.toBeInTheDocument());
  });

  it("says when an address was not deleted (A4 FE-24)", async () => {
    api.deleteAddress.mockRejectedValue(new Error("offline"));
    render(<ProfileClient />);
    await userEvent.click(await screen.findByRole("button", { name: "Delete Home" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete address" }));
    const section = screen.getByRole("region", { name: "Delivery addresses" });
    expect(await within(section).findByRole("alert")).toHaveTextContent("Home was not deleted. Please try again.");
    expect(screen.getByRole("button", { name: "Delete Home" })).toBeInTheDocument();
  });

  it("lists saved addresses with the default marked, and edits one", async () => {
    api.updateAddress.mockResolvedValue({ ...HOME, street: "14 Admiralty Way" });
    render(<ProfileClient />);
    const section = await screen.findByRole("region", { name: "Delivery addresses" });
    const row = await within(section).findByRole("listitem");
    expect(within(row).getByText("Default")).toBeInTheDocument();
    expect(within(row).getByText(/12 Admiralty Way, Lekki, Lagos/)).toBeInTheDocument();

    await userEvent.click(within(row).getByRole("button", { name: "Edit Home" }));
    const street = within(section).getByLabelText(/^Street address/);
    expect(street).toHaveValue("12 Admiralty Way");
    await userEvent.clear(street);
    await userEvent.type(street, "14 Admiralty Way");
    await userEvent.click(within(section).getByRole("button", { name: "Save address" }));

    await waitFor(() =>
      expect(api.updateAddress).toHaveBeenCalledWith("a1", expect.objectContaining({ street: "14 Admiralty Way", is_default: true })),
    );
    // The list is read again: making one the default changes the others.
    await waitFor(() => expect(api.listAddresses).toHaveBeenCalledTimes(2));
  });

  it("adds an address from the section's button", async () => {
    render(<ProfileClient />);
    const section = await screen.findByRole("region", { name: "Delivery addresses" });
    await userEvent.click(within(section).getByRole("button", { name: "Add an address" }));
    expect(within(section).getByLabelText(/^Name for this address/)).toHaveValue("");
  });

  it("opens the password form from its row", async () => {
    render(<ProfileClient />);
    const security = await screen.findByRole("region", { name: "Sign-in and security" });
    const open = within(security).getByRole("button", { name: "Change password" });
    expect(open).toHaveAttribute("aria-expanded", "false");
    expect(within(security).queryByLabelText(/current password/i)).toBeNull();
    await userEvent.click(open);
    expect(open).toHaveAttribute("aria-expanded", "true");
    expect(within(security).getByLabelText(/current password/i)).toBeInTheDocument();
    expect(within(security).getByRole("button", { name: "Save new password" })).toBeInTheDocument();
  });

  it("offers a retail customer the two business applications", async () => {
    render(<ProfileClient />);
    const business = await screen.findByRole("region", { name: "Buying for a business?" });
    expect(within(business).getByRole("link", { name: "Apply for wholesale" })).toHaveAttribute("href", "/become-wholesaler");
    expect(within(business).getByRole("link", { name: "Apply to distribute" })).toHaveAttribute("href", "/become-distributor");
  });

  it("shows a verified business its details instead", async () => {
    auth.user = { ...USER, account_type: "WHOLESALE_VERIFIED" };
    render(<ProfileClient />);
    const business = await screen.findByRole("region", { name: "Business accounts" });
    expect(within(business).getByText("Business details form")).toBeInTheDocument();
    expect(within(business).queryByRole("link", { name: "Apply for wholesale" })).toBeNull();
  });

  it("has the phone menu: saved, classes, the public site and sign out", async () => {
    render(<ProfileClient />);
    const things = await screen.findByRole("region", { name: "Your things" });
    expect(within(things).getByRole("link", { name: /Saved for later/ })).toHaveAttribute("href", "/saved");
    expect(within(things).getByRole("link", { name: /My classes/ })).toHaveAttribute("href", "/academy/dashboard");
    const settings = screen.getByRole("region", { name: "Settings" });
    expect(within(settings).getByRole("link", { name: /Delivery addresses/ })).toHaveAttribute("href", "#addresses");
    expect(within(settings).getByRole("link", { name: /Delivery addresses/ })).toHaveTextContent("Home, Lagos (default)");
    expect(within(settings).getByRole("link", { name: /^Profile/ })).toHaveTextContent(/Add a phone number/);
    expect(screen.getByRole("link", { name: "View the public site" })).toHaveAttribute("href", "/");
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(logout).toHaveBeenCalled();
  });
});

describe("profile in the customer area", () => {
  it("sits in the shell when signed in", async () => {
    const { chromeFor } = await import("@/components/layout/chrome");
    expect(chromeFor("/profile", "in")).toBe("customer");
    expect(chromeFor("/profile", "out")).toBe("public");
  });
});
