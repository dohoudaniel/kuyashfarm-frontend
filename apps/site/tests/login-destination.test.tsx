import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

/**
 * SA-5: the sign-in page sends each account to its app, by a full page load
 * (another origin), and keeps the router for paths on the site. The rules
 * themselves are in sign-in-destination.test.ts; this pins that every way of
 * signing in uses them: password, password then a second factor, and Google.
 */

const login = vi.fn();
const completeTwoFactor = vi.fn();
const push = vi.fn();
let search = "";
let googleSignedIn: ((user: { apps: string[] }) => void) | undefined;

vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ login, completeTwoFactor }),
}));
vi.mock("@kuyash/api/auth", () => ({ resendVerification: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: push }),
  useSearchParams: () => new URLSearchParams(search),
}));
vi.mock("@/components/auth/GoogleSignInButton", () => ({
  GoogleSignInButton: (props: { onSignedIn?: (user: { apps: string[] }) => void }) => {
    googleSignedIn = props.onSignedIn;
    return null;
  },
}));

const LoginClient = (await import("@/app/login/LoginClient")).default;

const assign = vi.fn();
const realLocation = window.location;

beforeEach(() => {
  vi.clearAllMocks();
  search = "";
  googleSignedIn = undefined;
  vi.stubEnv("ADMIN_APP_URL", "https://admin.kuyashfarm.com");
  vi.stubEnv("STAFF_APP_URL", "https://staff.kuyashfarm.com");
  vi.stubEnv("DRIVER_APP_URL", "https://driver.kuyashfarm.com");
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...realLocation, assign, origin: "https://kuyashfarm.com" },
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  Object.defineProperty(window, "location", { configurable: true, value: realLocation });
});

function submitPassword() {
  render(<LoginClient />);
  fireEvent.change(screen.getByLabelText(/email/i), { target: { name: "email", value: "ada@example.com" } });
  fireEvent.change(screen.getByLabelText(/^password$/i), { target: { name: "password", value: "right-password" } });
  fireEvent.click(screen.getByRole("button", { name: /sign in/i }));
}

describe("signing in with a password", () => {
  it("sends an administrator to the admin app", async () => {
    login.mockResolvedValue({ twoFactorRequired: false, user: { apps: ["admin"] } });
    submitPassword();
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://admin.kuyashfarm.com/"));
    expect(push).not.toHaveBeenCalled();
  });

  it("keeps the screen an app sent the person from", async () => {
    search = `next=${encodeURIComponent("https://staff.kuyashfarm.com/orders?status=paid")}`;
    login.mockResolvedValue({ twoFactorRequired: false, user: { apps: ["staff"] } });
    submitPassword();
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith("https://staff.kuyashfarm.com/orders?status=paid"),
    );
  });

  it("keeps a customer on the site, with the router", async () => {
    search = "next=/saved";
    login.mockResolvedValue({ twoFactorRequired: false, user: { apps: [] } });
    submitPassword();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/saved"));
    expect(assign).not.toHaveBeenCalled();
  });
});

describe("signing in with a second factor", () => {
  it("sends the account to its app once the code is accepted", async () => {
    login.mockResolvedValue({ twoFactorRequired: true, challengeToken: "challenge" });
    completeTwoFactor.mockResolvedValue({ apps: ["admin", "driver"] });
    submitPassword();
    const box = await screen.findByLabelText("Authentication code");
    fireEvent.change(box, { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: /verify/i }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://admin.kuyashfarm.com/"));
  });
});

describe("signing in with Google", () => {
  it("sends a driver to the driver app", async () => {
    render(<LoginClient />);
    expect(googleSignedIn).toBeTypeOf("function");
    googleSignedIn!({ apps: ["driver"] });
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://driver.kuyashfarm.com/"));
  });
});
