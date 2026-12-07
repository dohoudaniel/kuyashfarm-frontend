import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * F9: registration asks for acceptance of the terms and privacy policy, and
 * sends it. The server records which versions were in force.
 */

const register = vi.fn();
vi.mock("@/lib/context/AuthContext", () => ({ useAuth: () => ({ register }) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const { default: RegisterPage } = await import("@/app/register/page");

const PASSWORD = "Correct-Horse-9271";

async function fillIn() {
  await userEvent.type(document.getElementById("name")!, "Chidi Nwosu");
  await userEvent.type(document.getElementById("email")!, "chidi@example.com");
  await userEvent.type(document.getElementById("password")!, PASSWORD);
  await userEvent.type(document.getElementById("confirmPassword")!, PASSWORD);
}

beforeEach(() => {
  vi.clearAllMocks();
  register.mockResolvedValue(undefined);
});

describe("accepting the terms at registration", () => {
  it("links to both documents", () => {
    render(<RegisterPage />);

    expect(
      screen.getByRole("link", { name: /terms & conditions/i }),
    ).toHaveAttribute("href", "/terms");
    expect(
      screen.getByRole("link", { name: /privacy policy/i }),
    ).toHaveAttribute("href", "/privacy");
  });

  it("does not register without it", async () => {
    render(<RegisterPage />);
    await fillIn();

    // `required` stops a real browser; the check behind it stops everything else.
    screen
      .getByRole("checkbox", { name: /i accept the/i })
      .removeAttribute("required");
    await userEvent.click(
      screen.getByRole("button", { name: /create account/i }),
    );

    expect(register).not.toHaveBeenCalled();
    expect(
      await screen.findByText(/accept the terms and privacy policy/i),
    ).toBeInTheDocument();
  });

  it("sends the acceptance", async () => {
    render(<RegisterPage />);
    await fillIn();

    await userEvent.click(
      screen.getByRole("checkbox", { name: /i accept the/i }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: /create account/i }),
    );

    await waitFor(() =>
      expect(register).toHaveBeenCalledWith(
        expect.objectContaining({ accept_terms: true }),
      ),
    );
  });
});
