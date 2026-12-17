import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

/**
 * Owner, 17 December 2026: a signed-in customer who opened /login saw the
 * sign-in form, with their own account menu above it. Signing in is done, so
 * the sign-in and create-account pages send them where a fresh sign-in would
 * (`destinationAfterSignIn`): a customer to their Home in the customer area,
 * or to a safe `?next=`; an administrator to their app. The form never shows
 * to them, and nothing moves until the session check has finished.
 */

const replace = vi.fn();
let search = "";
let auth: { user: { apps: string[]; full_name: string } | null; isLoading: boolean } = {
  user: null,
  isLoading: false,
};

vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ ...auth, login: vi.fn(), completeTwoFactor: vi.fn(), register: vi.fn() }),
}));
vi.mock("@kuyash/api/auth", () => ({ resendVerification: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace }),
  useSearchParams: () => new URLSearchParams(search),
}));
vi.mock("@/components/auth/GoogleSignInButton", () => ({ GoogleSignInButton: () => null }));

const LoginClient = (await import("@/app/login/LoginClient")).default;
const { default: RegisterPage } = await import("@/app/register/page");

const assign = vi.fn();
const locationReplace = vi.fn();
const realLocation = window.location;

const customer = { apps: [], full_name: "Chioma Customer" };

beforeEach(() => {
  vi.clearAllMocks();
  search = "";
  auth = { user: null, isLoading: false };
  vi.stubEnv("ADMIN_APP_URL", "https://admin.kuyashfarm.com");
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...realLocation, assign, replace: locationReplace, origin: "https://kuyashfarm.com" },
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  Object.defineProperty(window, "location", { configurable: true, value: realLocation });
});

describe("the sign-in page, already signed in", () => {
  it("sends a customer to their Home in the customer area, without showing the form", async () => {
    auth = { user: customer, isLoading: false };
    render(<LoginClient />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/account"));
    expect(screen.queryByLabelText(/email/i)).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/taking you to your account/i);
  });

  it("follows a safe next", async () => {
    auth = { user: customer, isLoading: false };
    search = `next=${encodeURIComponent("/orders")}`;
    render(<LoginClient />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/orders"));
  });

  it("refuses a next on another site", async () => {
    auth = { user: customer, isLoading: false };
    search = `next=${encodeURIComponent("https://evil.example/")}`;
    render(<LoginClient />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/account"));
  });

  it("sends an administrator to the admin app by a full page load", async () => {
    auth = { user: { apps: ["admin"], full_name: "Ada Admin" }, isLoading: false };
    render(<LoginClient />);
    await waitFor(() => expect(locationReplace).toHaveBeenCalledWith("https://admin.kuyashfarm.com/"));
    expect(replace).not.toHaveBeenCalled();
  });

  it("waits for the session check, showing neither form nor redirect", () => {
    auth = { user: null, isLoading: true };
    render(<LoginClient />);
    expect(replace).not.toHaveBeenCalled();
    expect(locationReplace).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(/email/i)).not.toBeInTheDocument();
  });

  it("shows the form to someone signed out", () => {
    render(<LoginClient />);
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});

describe("the create-account page, already signed in", () => {
  it("sends a customer to their Home instead of the form", async () => {
    auth = { user: customer, isLoading: false };
    render(<RegisterPage />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/account"));
    expect(screen.queryByLabelText(/email/i)).not.toBeInTheDocument();
  });

  it("shows the form to someone signed out", () => {
    render(<RegisterPage />);
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
  });
});
