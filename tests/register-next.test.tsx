import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * `/register?next=` (AB-6, D-09 and D-20): "Create an account" on a business
 * page returns the visitor to that page.
 *
 * Registration ends at "check your email": the API signs nobody in, and the
 * verification link it emails carries no `next` (the backend builds it, and
 * `RegisterRequest` has no field for one). So `next` rides on every link to
 * sign-in this page shows, and sign-in follows it. An outside `next` is refused
 * by the same check sign-in uses (`safeNext`).
 */

const register = vi.fn();
let search = "";

vi.mock("@/lib/context/AuthContext", () => ({ useAuth: () => ({ register }) }));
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

describe("sign-in's own link to registration", () => {
  it("keeps the next it was given", async () => {
    vi.resetModules();
    vi.doMock("@/lib/context/AuthContext", () => ({
      useAuth: () => ({ login: vi.fn(), completeTwoFactor: vi.fn() }),
    }));
    vi.doMock("@/lib/api/auth", () => ({ resendVerification: vi.fn() }));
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
