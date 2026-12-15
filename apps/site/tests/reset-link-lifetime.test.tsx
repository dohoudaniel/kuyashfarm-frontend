import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

/**
 * How long a reset link lasts, as the two pages say it (P8-B-3).
 *
 * The forgot-password page said three days and the reset page an hour; the
 * API allowed three days. The owner chose one hour (15 December 2026), the
 * API now refuses a link after it, and both pages say so.
 */

vi.mock("@kuyash/api/auth", () => ({ requestPasswordReset: vi.fn(async () => {}), confirmPasswordReset: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams("uid=u1&token=t1"),
}));

const ForgotPasswordClient = (await import("@/app/forgot-password/ForgotPasswordClient")).default;
const ResetPasswordClient = (await import("@/app/reset-password/ResetPasswordClient")).default;

describe("the reset link's lifetime (P8-B-3)", () => {
  it("is an hour after asking for a link", async () => {
    render(<ForgotPasswordClient />);
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: "ada@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: /send reset link/i }));

    const sent = await screen.findByRole("heading", { name: "Check your email" });
    expect(sent.parentElement).toHaveTextContent(/expires in an hour/);
    expect(sent.parentElement).not.toHaveTextContent(/three days/);
  });

  it("is an hour on the page the link opens", () => {
    render(<ResetPasswordClient />);
    expect(screen.getByText(/expire after an hour/)).toBeInTheDocument();
  });
});
