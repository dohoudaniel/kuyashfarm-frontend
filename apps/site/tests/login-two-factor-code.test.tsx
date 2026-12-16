import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

/**
 * The sign-in code box (TF-1, owner report, 10 December 2026).
 *
 * It took any number of characters: twelve digits went in and were sent. And
 * because it always asked a phone for the number keypad, a recovery code,
 * which has letters, could not be typed on a phone at all. Now the box takes
 * six digits from the app, and a link switches it to a recovery code.
 */

const login = vi.fn();
const completeTwoFactor = vi.fn();

vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ login, completeTwoFactor }),
}));
vi.mock("@kuyash/api/auth", () => ({ resendVerification: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(""),
}));
vi.mock("@/components/auth/GoogleSignInButton", () => ({ GoogleSignInButton: () => null }));

const LoginClient = (await import("@/app/login/LoginClient")).default;

beforeEach(() => {
  vi.clearAllMocks();
  login.mockResolvedValue({ twoFactorRequired: true, challengeToken: "challenge" });
  completeTwoFactor.mockResolvedValue(undefined);
});

async function reachCodeStep(): Promise<HTMLInputElement> {
  render(<LoginClient />);
  fireEvent.change(screen.getByLabelText(/email/i), { target: { name: "email", value: "ada@example.com" } });
  fireEvent.change(screen.getByLabelText(/^password$/i), { target: { name: "password", value: "right-password" } });
  fireEvent.click(screen.getByRole("button", { name: /sign in/i }));
  return (await screen.findByLabelText("Authentication code")) as HTMLInputElement;
}

describe("the app code", () => {
  it("takes six digits and no more", async () => {
    const box = await reachCodeStep();
    fireEvent.change(box, { target: { value: "024846666666" } });
    expect(box.value).toBe("024846");
    expect(box).toHaveAttribute("maxLength", "6");
  });

  it("keeps only the digits of a pasted code", async () => {
    const box = await reachCodeStep();
    fireEvent.change(box, { target: { value: "123 456" } });
    expect(box.value).toBe("123456");
    fireEvent.change(box, { target: { value: "12a3" } });
    expect(box.value).toBe("123");
  });

  it("asks a phone for the number keypad", async () => {
    const box = await reachCodeStep();
    expect(box).toHaveAttribute("inputMode", "numeric");
    expect(box).toHaveAttribute("autoComplete", "one-time-code");
  });
});

describe("a recovery code", () => {
  it("is one tap away, with a keyboard that has letters", async () => {
    await reachCodeStep();
    fireEvent.click(screen.getByRole("button", { name: "Use a recovery code instead" }));
    const box = screen.getByLabelText("Recovery code") as HTMLInputElement;
    expect(box).toHaveAttribute("inputMode", "text");
    expect(box).toHaveAttribute("maxLength", "19");
    expect(box).toHaveFocus();
  });

  it("takes letters, in capitals, up to the code's length", async () => {
    await reachCodeStep();
    fireEvent.click(screen.getByRole("button", { name: "Use a recovery code instead" }));
    const box = screen.getByLabelText("Recovery code") as HTMLInputElement;
    fireEvent.change(box, { target: { value: "abcd-efgh-2345-wxyz-extra" } });
    expect(box.value).toBe("ABCD-EFGH-2345-WXYZ");
  });

  it("is sent as typed, and the app code comes back with the other link", async () => {
    await reachCodeStep();
    fireEvent.click(screen.getByRole("button", { name: "Use a recovery code instead" }));
    fireEvent.change(screen.getByLabelText("Recovery code"), { target: { value: "ABCD-EFGH-2345-WXYZ" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));
    await waitFor(() => expect(completeTwoFactor).toHaveBeenCalledWith("challenge", "ABCD-EFGH-2345-WXYZ"));

    fireEvent.click(screen.getByRole("button", { name: "Use the code from your app" }));
    expect((screen.getByLabelText("Authentication code") as HTMLInputElement).value).toBe("");
  });
});

describe("after a wrong code (P8-B-4)", () => {
  // The box kept the six wrong digits, and at six it takes no more, so the
  // next code could not be typed until the old one was deleted by hand.
  it("empties the box and puts the cursor back in it", async () => {
    const box = await reachCodeStep();
    completeTwoFactor.mockRejectedValue(new Error("That code is not right."));
    fireEvent.change(box, { target: { value: "000000" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));

    expect(await screen.findByText("That code is not right.")).toBeInTheDocument();
    const again = screen.getByLabelText("Authentication code") as HTMLInputElement;
    expect(again.value).toBe("");
    expect(again).toHaveFocus();
  });

  it("empties a wrong recovery code too", async () => {
    await reachCodeStep();
    completeTwoFactor.mockRejectedValue(new Error("That code is not right."));
    fireEvent.click(screen.getByRole("button", { name: "Use a recovery code instead" }));
    fireEvent.change(screen.getByLabelText("Recovery code"), { target: { value: "ABCD-EFGH-2345-WXYZ" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));

    expect(await screen.findByText("That code is not right.")).toBeInTheDocument();
    expect((screen.getByLabelText("Recovery code") as HTMLInputElement).value).toBe("");
  });
});

describe("the step's own instructions", () => {
  it("ask for a recovery code once the box takes one", async () => {
    await reachCodeStep();
    expect(screen.getByText(/code from your authenticator app/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Use a recovery code instead" }));
    expect(screen.queryByText(/code from your authenticator app/i)).not.toBeInTheDocument();
    expect(screen.getByText(/one of your recovery codes/i)).toBeInTheDocument();
  });
});
