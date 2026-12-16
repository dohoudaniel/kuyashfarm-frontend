import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

/**
 * F7 (technical audit, 7 December 2026): open redirect after sign-in.
 *
 * `/login?next=…` sends the person on after they sign in. It took any value,
 * so `/login?next=https://evil.example` was a real Kuyash sign-in page that
 * delivered a freshly signed-in customer to another site: a phishing link
 * that passes every "check the address bar" test. Only a path on this site
 * is followed now; anything else goes home.
 */

const login = vi.fn();
const push = vi.fn();
let search = "";

vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ login, completeTwoFactor: vi.fn() }),
}));
vi.mock("@kuyash/api/auth", () => ({ resendVerification: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: push }),
  useSearchParams: () => new URLSearchParams(search),
}));
vi.mock("@/components/auth/GoogleSignInButton", () => ({ GoogleSignInButton: () => null }));

const LoginClient = (await import("@/app/login/LoginClient")).default;
const { safeNext } = await import("@kuyash/auth/safe-redirect");

beforeEach(() => {
  vi.clearAllMocks();
  login.mockResolvedValue({ twoFactorRequired: false });
});

async function signInWith(next: string) {
  search = `next=${encodeURIComponent(next)}`;
  render(<LoginClient />);
  fireEvent.change(screen.getByLabelText(/email/i), { target: { name: "email", value: "ada@example.com" } });
  fireEvent.change(screen.getByLabelText(/^password$/i), { target: { name: "password", value: "right-password" } });
  fireEvent.click(screen.getByRole("button", { name: /sign in/i }));
  await waitFor(() => expect(push).toHaveBeenCalled());
  return push.mock.calls.at(-1)![0];
}

describe("where sign-in sends you", () => {
  it("follows a path on this site", async () => {
    expect(await signInWith("/admin")).toBe("/admin");
  });

  it("never leaves the site", async () => {
    // A refused link lands on the customer's own Home (owner, 16 December
    // 2026), which is still this site.
    expect(await signInWith("https://evil.example/login")).toBe("/account");
  });
});

describe("safeNext", () => {
  it.each([
    ["/admin", "/admin"],
    ["/shop/fish/catfish?size=large#reviews", "/shop/fish/catfish?size=large#reviews"],
    ["/academy/dashboard", "/academy/dashboard"],
  ])("keeps the site path %s", (input, output) => {
    expect(safeNext(input)).toBe(output);
  });

  it.each([
    "https://evil.example",
    "http://evil.example/admin",
    "//evil.example",
    "/\\evil.example",
    "\\\\evil.example",
    "javascript:alert(1)",
    "evil.example",
    " /admin",
    "/%2F%2Fevil.example",
    "",
  ])("sends %j home", (input) => {
    expect(safeNext(input)).toBe("/");
  });

  it("sends a missing value home", () => {
    expect(safeNext(null)).toBe("/");
  });
});
