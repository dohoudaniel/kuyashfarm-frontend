import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * `/register?next=` (AB-6, D-09 and D-20): "Create an account" on a business
 * page returns the visitor to that page.
 *
 * Registration ends at "check your email": the API signs nobody in. So `next`
 * rides on every link to sign-in this page shows, and sign-in follows it; and
 * since spec 17 (NV-4) it is also sent with the registration, so the emailed
 * verification link carries it too. An outside `next` is refused by the same
 * check sign-in uses (`safeNext`) and never sent.
 */

const register = vi.fn();
let search = "";

vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ register }) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search),
}));

const { default: RegisterPage } = await import("@/app/register/page");

const PASSWORD = "Correct-Horse-9271";

async function register_(next: string | null) {
  search = next === null ? "" : `next=${encodeURIComponent(next)}`;
  render(<RegisterPage />);
}

async function submit() {
  await userEvent.type(document.getElementById("name")!, "Chidi Nwosu");
  await userEvent.type(document.getElementById("email")!, "chidi@example.com");
  await userEvent.type(document.getElementById("password")!, PASSWORD);
  await userEvent.type(document.getElementById("confirmPassword")!, PASSWORD);
  await userEvent.click(screen.getByRole("checkbox"));
  await userEvent.click(screen.getByRole("button", { name: /create account/i }));
  return screen.findByRole("heading", { name: /check your email/i });
}

beforeEach(() => {
  vi.clearAllMocks();
  register.mockResolvedValue(undefined);
});

describe("where registration sends you", () => {
  it("carries a path on this site to sign-in, before and after submitting", async () => {
    await register_("/become-distributor");
    expect(screen.getByRole("link", { name: /^sign in$/i })).toHaveAttribute(
      "href",
      "/login?next=%2Fbecome-distributor",
    );

    await submit();
    expect(screen.getByRole("link", { name: /go to sign in/i })).toHaveAttribute(
      "href",
      "/login?next=%2Fbecome-distributor",
    );
  });

  it.each(["https://evil.example/login", "//evil.example", "/\\evil.example", "javascript:alert(1)"])(
    "refuses the outside address %j",
    async (next) => {
      await register_(next);
      expect(screen.getByRole("link", { name: /^sign in$/i })).toHaveAttribute("href", "/login");

      await submit();
      expect(screen.getByRole("link", { name: /go to sign in/i })).toHaveAttribute("href", "/login");
    },
  );

  it("links to plain sign-in without a next", async () => {
    await register_(null);
    expect(screen.getByRole("link", { name: /^sign in$/i })).toHaveAttribute("href", "/login");
  });
});

describe("next on the verification link (NV-4)", () => {
  it("sends a path on this site to the API, which puts it on the emailed link", async () => {
    await register_("/become-distributor");
    await submit();
    expect(register).toHaveBeenCalledWith(expect.objectContaining({ next: "/become-distributor" }));
  });

  it.each(["https://evil.example/login", "//evil.example", "/\\evil.example", "javascript:alert(1)"])(
    "sends no next for the outside address %j",
    async (next) => {
      await register_(next);
      await submit();
      expect(register.mock.calls[0][0]).not.toHaveProperty("next");
    },
  );

  it("sends no next without one, or for home", async () => {
    await register_(null);
    await submit();
    expect(register.mock.calls[0][0]).not.toHaveProperty("next");
  });
});

describe("sign-in's own link to registration", () => {
  it("keeps the next it was given", async () => {
    vi.resetModules();
    vi.doMock("@kuyash/auth/AuthContext", () => ({
      useAuth: () => ({ login: vi.fn(), completeTwoFactor: vi.fn() }),
    }));
    vi.doMock("@kuyash/api/auth", () => ({ resendVerification: vi.fn() }));
    vi.doMock("@/components/auth/GoogleSignInButton", () => ({ GoogleSignInButton: () => null }));
    search = `next=${encodeURIComponent("/become-wholesaler")}`;
    const LoginClient = (await import("@/app/login/LoginClient")).default;
    render(<LoginClient />);
    expect(screen.getByRole("link", { name: /create one/i })).toHaveAttribute(
      "href",
      "/register?next=%2Fbecome-wholesaler",
    );
  });
});

describe("after submitting (P8-B-1)", () => {
  // The form is long and the message replaces it: without moving focus the
  // page stays scrolled where the button was, on the footer, and a screen
  // reader hears nothing.
  it("takes the visitor to 'Check your email'", async () => {
    await register_(null);
    const heading = await submit();
    expect(heading).toHaveFocus();
  });
});
