/**
 * "Check your email" was a dead end (A4 AUTH-12): no way to ask again, and no
 * way to correct a mistyped address but to fill the whole form in again. And
 * sign-in's "Send the link again" said it was sent when it was not.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError, NetworkError } from "@kuyash/api/client";

const register = vi.fn();
const login = vi.fn();
const resendVerification = vi.fn();
let search = "";
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ register, login, completeTwoFactor: vi.fn() }) }));
vi.mock("@kuyash/api/auth", () => ({ resendVerification: (...a: unknown[]) => resendVerification(...a) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search),
}));
vi.mock("@/components/auth/GoogleSignInButton", () => ({ GoogleSignInButton: () => null }));

const { default: RegisterPage } = await import("@/app/register/page");
const { default: LoginClient } = await import("@/app/login/LoginClient");

const box = (id: string) => document.getElementById(id) as HTMLInputElement;

async function signUp() {
  render(<RegisterPage />);
  const typed = { name: "Chidi Nwosu", email: "chidi@exmaple.com", password: "right-password-1", confirmPassword: "right-password-1" };
  for (const [id, value] of Object.entries(typed)) fireEvent.change(box(id), { target: { value } });
  await userEvent.click(screen.getByRole("checkbox"));
  await userEvent.click(screen.getByRole("button", { name: /create account/i }));
  await screen.findByRole("heading", { name: /check your email/i });
}

beforeEach(() => {
  vi.clearAllMocks();
  search = "";
  register.mockResolvedValue(undefined);
  resendVerification.mockResolvedValue(null);
});

describe("check your email", () => {
  it("sends the link again to the same address, with the page to return to", async () => {
    search = "next=%2Fbecome-distributor";
    await signUp();
    await userEvent.click(screen.getByRole("button", { name: /send it again/i }));
    expect(resendVerification).toHaveBeenCalledWith("chidi@exmaple.com", "/become-distributor");
    expect(await screen.findByRole("status")).toHaveTextContent(/another email is on its way/i);
  });

  it.each([
    ["the connection dropped", new NetworkError(), /could not reach the server/i],
    ["the server refused", new ApiError("Too many tries. Wait an hour.", 429), /wait an hour/i],
  ])("says so when %s, and can be asked again", async (_why, failure, words) => {
    resendVerification.mockRejectedValueOnce(failure);
    await signUp();
    await userEvent.click(screen.getByRole("button", { name: /send it again/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    expect(screen.queryByText(/on its way/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /send it again/i }));
    expect(await screen.findByRole("status")).toBeInTheDocument();
  });

  it("goes back to correct the address, keeping what was typed", async () => {
    await signUp();
    await userEvent.click(screen.getByRole("button", { name: /wrong address/i }));
    await waitFor(() => expect(box("email")).toHaveFocus());
    expect(box("name").value).toBe("Chidi Nwosu");
    expect(box("password").value).toBe("right-password-1");
    fireEvent.change(box("email"), { target: { value: "chidi@example.com" } });
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));
    await screen.findByRole("heading", { name: /check your email/i });
    expect(register).toHaveBeenLastCalledWith(expect.objectContaining({ email: "chidi@example.com" }));
  });
});

describe("sign-in's Send the link again", () => {
  it("does not say it was sent when it was not", async () => {
    login.mockRejectedValue(new ApiError("Please verify your email address.", 403, {}, "email_not_verified"));
    resendVerification.mockRejectedValue(new NetworkError());
    render(<LoginClient />);
    fireEvent.change(box("email"), { target: { value: "ada@example.com" } });
    fireEvent.change(box("password"), { target: { value: "right-password" } });
    fireEvent.click(screen.getByRole("button", { name: /^sign in$/i }));
    await userEvent.click(await screen.findByRole("button", { name: /send the link again/i }));
    expect(await screen.findByText(/could not reach the server/i)).toBeInTheDocument();
    expect(screen.queryByText(/on its way/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /send the link again/i })).toBeEnabled();
  });
});
