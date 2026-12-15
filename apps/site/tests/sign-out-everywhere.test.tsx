import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";

/**
 * "Sign out everywhere" (owner decision, 15 December 2026).
 *
 * Changing or resetting a password already ends every other session, but a
 * customer who only suspected another device was signed in could not end it
 * without changing the password. The Security tab now has a button for it;
 * this device stays signed in (the API returns a fresh token).
 */

const authApi = {
  listAddresses: vi.fn(),
  resendVerification: vi.fn(),
  changePassword: vi.fn(),
  deleteAddress: vi.fn(),
  createAddress: vi.fn(),
  uploadAvatar: vi.fn(),
  removeAvatar: vi.fn(),
  signOutEverywhere: vi.fn(),
};

vi.mock("@kuyash/api/auth", () => authApi);
vi.mock("@kuyash/api/applications", () => ({
  myApplications: () => Promise.resolve([]),
  listStates: () => Promise.resolve([]),
}));
vi.mock("@kuyash/api/academy", () => ({ myRegistrations: () => Promise.resolve([]) }));
// The Security tab holds "Your data", whose account deletion navigates away.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/profile",
  useSearchParams: () => new URLSearchParams(),
}));

const setAvatar = vi.fn();
const clearAvatar = vi.fn();

const BASE_USER = {
  id: "u1",
  email: "cejiro@kuyashfarms.com",
  full_name: "",
  phone: "",
  avatar: null as string | null,
  role: "CUSTOMER",
  account_type: "RETAIL",
  is_email_verified: true,
  gets_bulk_pricing: false,
  is_back_office: false,
  admin_url: null,
  date_joined: "2026-02-10T09:00:00Z",
};

const auth = {
  user: { ...BASE_USER },
  isAuthenticated: true,
  isLoading: false,
  updateProfile: vi.fn(),
  setAvatar,
  clearAvatar,
};

vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth }));

const ProfileClient = (await import("@/app/profile/ProfileClient")).default;

beforeEach(() => {
  vi.clearAllMocks();
  authApi.listAddresses.mockResolvedValue({ results: [] });
});

async function openSecurity() {
  render(<ProfileClient />);
  await userEvent.click(await screen.findByRole("tab", { name: /security/i }));
  return screen.getByRole("region", { name: "Signed-in devices" });
}

describe("sign out everywhere", () => {
  it("is in the Security tab, and says this device stays signed in", async () => {
    const section = await openSecurity();

    expect(section).toHaveTextContent(/this device stays signed in/i);
  });

  it("signs the other devices out and says so", async () => {
    authApi.signOutEverywhere.mockResolvedValue(undefined);
    await openSecurity();

    await userEvent.click(screen.getByRole("button", { name: "Sign out everywhere else" }));

    expect(authApi.signOutEverywhere).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("status")).toHaveTextContent(/your other devices are signed out/i);
  });

  it("says why when it is refused", async () => {
    authApi.signOutEverywhere.mockRejectedValue(new ApiError("Too many requests. Try again shortly.", 429));
    await openSecurity();

    await userEvent.click(screen.getByRole("button", { name: "Sign out everywhere else" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Too many requests. Try again shortly.");
  });
});

describe("the API call", () => {
  it("adopts the fresh token the API returns for this device", async () => {
    vi.resetModules();
    vi.doUnmock("@kuyash/api/auth");
    const client = { post: vi.fn(async () => ({ access_token: "fresh" })), setAccessToken: vi.fn() };
    vi.doMock("@kuyash/api/client", () => ({ apiClient: client, ApiError }));
    const { signOutEverywhere } = await import("@kuyash/api/auth");

    await signOutEverywhere();

    expect(client.post).toHaveBeenCalledWith("/auth/sign-out-everywhere/");
    expect(client.setAccessToken).toHaveBeenCalledWith("fresh");
  });
});
