import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

/**
 * A closed account signing in (owner decision, 15 December 2026).
 *
 * After the right password the API answers 403 with code `account_closed`
 * and a message naming the support address; a wrong password still gets the
 * vague 401. The page shows the API's words as sent, and offers nothing a
 * closed account cannot use (no "send the link again").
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

describe("signing in to a closed account", () => {
  const CLOSED = "This account is closed. Contact us at support@kuyashfarm.com if you think this is a mistake.";

  it("says the account is closed, and who to contact", async () => {
    login.mockRejectedValue(new ApiError(CLOSED, 403, {}, "account_closed"));

    await submit();

    expect(await screen.findByText(CLOSED)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /send the link again/i })).toBeNull();
  });
});
