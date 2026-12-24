import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";

/**
 * Turning two-factor on asks for the password first (audit A4, AUTH-5).
 *
 * A device already signed out by its owner could turn it on and lock them out
 * for good. An account that only signs in with Google has no password to ask.
 */

const auth = {
  getTwoFactorStatus: vi.fn(),
  beginTwoFactorEnrolment: vi.fn(),
  confirmTwoFactor: vi.fn(),
};
vi.mock("@kuyash/api/auth", () => ({
  getTwoFactorStatus: () => auth.getTwoFactorStatus(),
  beginTwoFactorEnrolment: (password: string) => auth.beginTwoFactorEnrolment(password),
  confirmTwoFactor: (code: string) => auth.confirmTwoFactor(code),
  disableTwoFactor: vi.fn(),
  regenerateRecoveryCodes: vi.fn(),
}));

const { TwoFactorSection } = await import("@kuyash/auth/TwoFactorSection");

const OFF = {
  enabled: false,
  method: null,
  confirmed_at: null,
  recovery_codes_remaining: 0,
  recommended: false,
  required: false,
  has_password: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  auth.getTwoFactorStatus.mockResolvedValue(OFF);
  auth.beginTwoFactorEnrolment.mockResolvedValue({
    secret: "JBSWY3DPEHPK3PXP",
    otpauth_uri: "otpauth://x",
    qr_code: "data:image/png;base64,iVBORw0KGgo=",
  });
});

async function setUp() {
  render(<TwoFactorSection />);
  await waitFor(() => expect(auth.getTwoFactorStatus).toHaveBeenCalled());
  await userEvent.click(await screen.findByRole("button", { name: /set up two-factor/i }));
}

describe("setting up two-factor", () => {
  it("asks for the password, then shows the code to scan", async () => {
    await setUp();
    expect(auth.beginTwoFactorEnrolment).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText(/enter your password/i), "my password");
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));

    expect(await screen.findByAltText(/qr code/i)).toBeInTheDocument();
    expect(auth.beginTwoFactorEnrolment).toHaveBeenCalledWith("my password");
  });

  it("says when the password is wrong and lets them try again", async () => {
    auth.beginTwoFactorEnrolment.mockRejectedValue(new ApiError("That password is not right.", 400));
    await setUp();

    await userEvent.type(screen.getByLabelText(/enter your password/i), "wrong");
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("That password is not right.");
    expect(screen.getByLabelText(/enter your password/i)).toBeInTheDocument();
  });

  it("does not ask a Google account for a password it does not have", async () => {
    auth.getTwoFactorStatus.mockResolvedValue({ ...OFF, has_password: false });
    render(<TwoFactorSection />);
    await waitFor(() => expect(auth.getTwoFactorStatus).toHaveBeenCalled());
    await screen.findByRole("button", { name: /set up two-factor/i });
    await userEvent.click(screen.getByRole("button", { name: /set up two-factor/i }));

    expect(await screen.findByAltText(/qr code/i)).toBeInTheDocument();
    expect(auth.beginTwoFactorEnrolment).toHaveBeenCalledWith("");
  });

  it("passes on what to do when that sign-in is not recent", async () => {
    auth.getTwoFactorStatus.mockResolvedValue({ ...OFF, has_password: false });
    auth.beginTwoFactorEnrolment.mockRejectedValue(
      new ApiError("Sign in with Google again and come straight back.", 403, {}, "sign_in_again"),
    );
    await setUp();

    expect(await screen.findByRole("alert")).toHaveTextContent(/sign in with google again/i);
  });
});
