import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

/**
 * B3 (backend): an unverified account can no longer sign in with a password.
 * The API answers 403 with error code `email_not_verified`, only after the
 * password matched. The page must say what to do and let them ask for the link
 * again, signed out, rather than showing a generic failure.
 */

const login = vi.fn();
const resendVerification = vi.fn();

vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ login, completeTwoFactor: vi.fn() }),
}));
vi.mock("@kuyash/api/auth", () => ({ resendVerification: (...a: unknown[]) => resendVerification(...a) }));
let search = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search),
}));
vi.mock("@/components/auth/GoogleSignInButton", () => ({ GoogleSignInButton: () => null }));

import { ApiError } from "@kuyash/api/client";
import LoginClient from "@/app/login/LoginClient";

beforeEach(() => {
  vi.clearAllMocks();
  search = "";
});

async function submit(email = "ada@example.com") {
  render(<LoginClient />);
  fireEvent.change(screen.getByLabelText(/email/i), { target: { name: "email", value: email } });
  fireEvent.change(screen.getByLabelText(/^password$/i), {
    target: { name: "password", value: "right-password" },
  });
  fireEvent.click(screen.getByRole("button", { name: /sign in/i }));
}

describe("signing in before verifying", () => {
  it("explains and offers to resend the link to the address typed", async () => {
    login.mockRejectedValue(
      new ApiError("Please verify your email address before signing in.", 403, {}, "email_not_verified"),
    );
    resendVerification.mockResolvedValue(null);

    await submit();

    expect(await screen.findByText(/verify your email address/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /send the link again/i }));

    await waitFor(() => expect(resendVerification).toHaveBeenCalledWith("ada@example.com"));
    expect(await screen.findByText(/an email is on its way/i)).toBeInTheDocument();
  });

  it("passes on the page sign-in was asked to return to (NV-5)", async () => {
    login.mockRejectedValue(
      new ApiError("Please verify your email address before signing in.", 403, {}, "email_not_verified"),
    );
    resendVerification.mockResolvedValue(null);
    search = `next=${encodeURIComponent("/become-distributor")}`;

    await submit();
    fireEvent.click(await screen.findByRole("button", { name: /send the link again/i }));

    await waitFor(() =>
      expect(resendVerification).toHaveBeenCalledWith("ada@example.com", "/become-distributor"),
    );
  });

  it("passes on no outside address (NV-5)", async () => {
    login.mockRejectedValue(
      new ApiError("Please verify your email address before signing in.", 403, {}, "email_not_verified"),
    );
    resendVerification.mockResolvedValue(null);
    search = `next=${encodeURIComponent("//evil.example")}`;

    await submit();
    fireEvent.click(await screen.findByRole("button", { name: /send the link again/i }));

    await waitFor(() => expect(resendVerification).toHaveBeenCalledWith("ada@example.com"));
  });

  it("offers no resend for an ordinary failure", async () => {
    login.mockRejectedValue(new ApiError("Invalid email or password.", 401));

    await submit();

    expect(await screen.findByText(/invalid email or password/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /send the link again/i })).toBeNull();
  });
});

describe("ApiError", () => {
  it("carries the envelope's error code", () => {
    expect(new ApiError("x", 403, {}, "email_not_verified").code).toBe("email_not_verified");
  });
});
