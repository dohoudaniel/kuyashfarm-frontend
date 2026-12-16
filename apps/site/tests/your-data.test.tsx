import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";
import { Toaster } from "@kuyash/ui/Toast";

/** F3: download a copy of your data, and delete your account. */

let role = "CUSTOMER";
const logout = vi.fn();
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ user: { id: "u1", role }, logout }),
}));
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, push: vi.fn() }) }));

const auth = { exportMyData: vi.fn(), deleteMyAccount: vi.fn() };
vi.mock("@kuyash/api/auth", () => ({
  exportMyData: (...a: unknown[]) => auth.exportMyData(...a),
  deleteMyAccount: (...a: unknown[]) => auth.deleteMyAccount(...a),
}));

const { YourDataSection } = await import("@/components/account/YourDataSection");

beforeEach(() => {
  vi.clearAllMocks();
  role = "CUSTOMER";
  logout.mockRejectedValue(new Error("refresh token already revoked"));
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});

describe("your data", () => {
  it("downloads the export as a file", async () => {
    auth.exportMyData.mockResolvedValue({ account: { email: "a@b.com" } });
    render(<YourDataSection />);

    await userEvent.click(screen.getByRole("button", { name: /download my data/i }));

    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalled());
  });

  it("deletes with the password, then signs out and leaves", async () => {
    auth.deleteMyAccount.mockResolvedValue(undefined);
    render(<YourDataSection />);

    await userEvent.click(screen.getByRole("button", { name: /delete my account$/i }));
    await userEvent.type(screen.getByLabelText(/your password/i), "test-pass-1234");
    await userEvent.click(screen.getByRole("button", { name: /permanently/i }));

    await waitFor(() =>
      expect(auth.deleteMyAccount).toHaveBeenCalledWith({ password: "test-pass-1234" }),
    );
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
  });

  it("lets a Google-only account confirm with its email", async () => {
    auth.deleteMyAccount.mockResolvedValue(undefined);
    render(<YourDataSection />);

    await userEvent.click(screen.getByRole("button", { name: /delete my account$/i }));
    await userEvent.click(screen.getByRole("button", { name: /google/i }));
    await userEvent.type(screen.getByLabelText(/email address/i), "a@b.com");
    await userEvent.click(screen.getByRole("button", { name: /permanently/i }));

    await waitFor(() =>
      expect(auth.deleteMyAccount).toHaveBeenCalledWith({ confirm_email: "a@b.com" }),
    );
  });

  it("shows a wrong password and stays", async () => {
    auth.deleteMyAccount.mockRejectedValue(
      new ApiError("Validation failed", 400, { password: ["That password is not right."] }),
    );
    render(<YourDataSection />);

    await userEvent.click(screen.getByRole("button", { name: /delete my account$/i }));
    await userEvent.type(screen.getByLabelText(/your password/i), "nope");
    await userEvent.click(screen.getByRole("button", { name: /permanently/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/not right/i);
    expect(replace).not.toHaveBeenCalled();
  });

  it("does not offer deletion to a back-office account", () => {
    role = "STAFF";
    render(<YourDataSection />);

    expect(screen.queryByRole("button", { name: /delete my account/i })).toBeNull();
    expect(screen.getByText(/back-office access/i)).toBeInTheDocument();
  });
});

describe("after deleting (P8-B-6)", () => {
  // The person was signed out and sent home with no word, so nothing said the
  // deletion had worked. The toast is raised on the site-wide Toaster, which
  // stays mounted across the move to the home page.
  it("says the account was deleted", async () => {
    auth.deleteMyAccount.mockResolvedValue(undefined);
    render(
      <>
        <Toaster />
        <YourDataSection />
      </>,
    );

    await userEvent.click(screen.getByRole("button", { name: /delete my account$/i }));
    await userEvent.type(screen.getByLabelText(/your password/i), "test-pass-1234");
    await userEvent.click(screen.getByRole("button", { name: /permanently/i }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    expect(await screen.findByText(/your account has been deleted/i)).toBeInTheDocument();
  });

  it("says nothing of the kind when the deletion was refused", async () => {
    auth.deleteMyAccount.mockRejectedValue(
      new ApiError("Validation failed", 400, { password: ["That password is not right."] }),
    );
    render(
      <>
        <Toaster />
        <YourDataSection />
      </>,
    );

    await userEvent.click(screen.getByRole("button", { name: /delete my account$/i }));
    await userEvent.type(screen.getByLabelText(/your password/i), "nope");
    await userEvent.click(screen.getByRole("button", { name: /permanently/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/not right/i);
    expect(screen.queryByText(/your account has been deleted/i)).not.toBeInTheDocument();
  });
});
