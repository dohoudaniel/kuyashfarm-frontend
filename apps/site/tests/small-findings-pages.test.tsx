/**
 * Small faults on the customer's pages (A4, the low findings).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";

const nav = { search: "", replace: vi.fn(), push: vi.fn() };
vi.mock("next/navigation", () => ({
  // A new object on every render, as after any change of the address.
  useSearchParams: () => new URLSearchParams(nav.search),
  useRouter: () => ({ replace: nav.replace, push: nav.push }),
  usePathname: () => "/login",
}));
const auth: Record<string, unknown> & { signInWithGoogle: ReturnType<typeof vi.fn> } = {
  signInWithGoogle: vi.fn(), refresh: vi.fn(), isAuthenticated: false, isLoading: false, user: null,
};
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth }));
const api = {
  acceptInvitation: vi.fn(), confirmPasswordReset: vi.fn(), getTwoFactorStatus: vi.fn(),
  beginTwoFactorEnrolment: vi.fn(), confirmTwoFactor: vi.fn(), disableTwoFactor: vi.fn(), regenerateRecoveryCodes: vi.fn(),
};
vi.mock("@kuyash/api/auth", () => api);

const { default: AcceptInvitationClient } = await import("@/app/accept-invitation/AcceptInvitationClient");
const { default: ResetPasswordClient } = await import("@/app/reset-password/ResetPasswordClient");
const { GoogleSignInButton } = await import("@/components/auth/GoogleSignInButton");
const { TwoFactorSection } = await import("@kuyash/auth/TwoFactorSection");

beforeEach(() => {
  nav.search = "";
  sessionStorage.clear();
  vi.clearAllMocks();
  Object.assign(auth, { isAuthenticated: false, user: null });
});
afterEach(() => vi.unstubAllEnvs());

describe("continuing with Google", () => {
  beforeEach(() => vi.stubEnv("GOOGLE_CLIENT_ID", "client"));

  it("says what is accepted, with links (AUTH-29; owner, 26 December 2026)", () => {
    render(<GoogleSignInButton />);
    expect(screen.getByText(/by continuing with google you accept/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /terms/i })).toHaveAttribute("href", "/terms");
    expect(screen.getByRole("link", { name: /privacy/i })).toHaveAttribute("href", "/privacy");
  });

  it("exchanges the code once, however often the page draws itself (FE-22)", async () => {
    nav.search = "code=abc&state=s1";
    sessionStorage.setItem("kuyash_oauth_state", "s1");
    let finish: (value: unknown) => void = () => undefined;
    auth.signInWithGoogle.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { rerender } = render(<GoogleSignInButton next="/orders" />);
    rerender(<GoogleSignInButton next="/saved" />);

    expect(auth.signInWithGoogle).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await act(async () => finish({ twoFactorRequired: false, user: {} }));
    await waitFor(() => expect(nav.replace).toHaveBeenCalled());
  });
});

describe("an invitation to somebody who has an account", () => {
  it("comes back to the invitation after signing in (AUTH-30)", async () => {
    nav.search = "token=inv.1:a";
    api.acceptInvitation.mockRejectedValue(
      new ApiError("An account already exists for that address. Sign in to it first, then open this link again.", 400),
    );
    render(<AcceptInvitationClient />);
    await userEvent.type(screen.getByLabelText("Your name"), "Ada Obi");
    await userEvent.type(screen.getByLabelText("Choose a password"), "test-pass-1234");
    await userEvent.type(screen.getByLabelText("Confirm password"), "test-pass-1234");
    await userEvent.click(screen.getByRole("button", { name: "Create my account" }));

    const link = await screen.findByRole("link", { name: /sign in/i });
    const next = new URL(link.getAttribute("href")!, "https://site.example").searchParams.get("next");
    expect(next).toBe("/accept-invitation?token=inv.1%3Aa");
  });

  it("asks a signed-in person for nothing but a yes (AUTH-30)", async () => {
    nav.search = "token=inv.1:a";
    Object.assign(auth, { isAuthenticated: true, user: { email: "ada@example.com" } });
    api.acceptInvitation.mockResolvedValue({});
    render(<AcceptInvitationClient />);
    expect(screen.getByText("ada@example.com")).toBeInTheDocument();
    expect(screen.queryByLabelText("Choose a password")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Accept the invitation" }));
    expect(api.acceptInvitation).toHaveBeenCalledWith({ token: "inv.1:a" });
    expect(await screen.findByRole("heading", { name: "Your account is ready" })).toBeInTheDocument();
    expect(auth.refresh).toHaveBeenCalled();
  });

  it("gives the form to somebody signed in with another address (AUTH-30)", async () => {
    nav.search = "token=inv.1:a";
    Object.assign(auth, { isAuthenticated: true, user: { email: "ada@example.com" } });
    render(<AcceptInvitationClient />);
    await userEvent.click(screen.getByRole("button", { name: /another address/i }));
    expect(screen.getByLabelText("Choose a password")).toBeInTheDocument();
  });
});

describe("a reset link that no longer works", () => {
  it("offers a new one (AUTH-32)", async () => {
    nav.search = "uid=u&token=t";
    api.confirmPasswordReset.mockRejectedValue(
      new ApiError("This reset link is invalid or has expired.", 400, { token: ["This reset link is invalid or has expired."] }),
    );
    render(<ResetPasswordClient />);
    const [first, second] = [screen.getByLabelText("New password"), screen.getByLabelText(/confirm|again/i)];
    await userEvent.type(first, "test-pass-1234");
    await userEvent.type(second, "test-pass-1234");
    await userEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByRole("link", { name: "Request a new link" })).toHaveAttribute("href", "/forgot-password");
  });
});

describe("two-factor on an account that only signs in with Google", () => {
  it("says how to get the password it asks for (AUTH-28)", async () => {
    api.getTwoFactorStatus.mockResolvedValue({
      enabled: true, method: "TOTP", confirmed_at: null, recovery_codes_remaining: 8,
      recommended: false, required: false, has_password: false,
    });
    render(<TwoFactorSection />);
    expect(await screen.findByRole("link", { name: /set a password/i })).toHaveAttribute("href", "/forgot-password");
    expect(screen.queryByLabelText(/confirm your password/i)).not.toBeInTheDocument();
  });
});
