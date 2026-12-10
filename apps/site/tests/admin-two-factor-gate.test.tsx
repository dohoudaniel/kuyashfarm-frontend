import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The back office asks for two-factor first (launch checklist C; owner
 * decision 2026-12-07).
 *
 * The API refuses back-office requests from a STAFF or ADMIN account with no
 * confirmed second factor (403 `two_factor_enrolment_required`). Without this
 * screen such an account would land on a back office where every panel
 * failed. Instead it is shown the set-up first. Once it is on, the new
 * recovery codes stay on screen until the person chooses to continue.
 */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ isLoading: false, isAuthenticated: true, isBackOffice: true }),
}));

const auth = { getTwoFactorStatus: vi.fn() };
vi.mock("@kuyash/api/auth", () => ({ getTwoFactorStatus: () => auth.getTwoFactorStatus() }));

// The real set-up form is tested on its own; here it only has to report.
vi.mock("@/components/account/TwoFactorSection", () => ({
  TwoFactorSection: ({ onStatus }: { onStatus?: (s: unknown) => void }) => (
    <button type="button" onClick={() => onStatus?.(status({ enabled: true }))}>
      finish set-up
    </button>
  ),
}));

const { AdminGuard } = await import("@/app/admin/AdminGuard");

function status(over: Partial<{ enabled: boolean; required: boolean }> = {}) {
  return {
    enabled: false,
    method: null,
    confirmed_at: null,
    recovery_codes_remaining: 0,
    recommended: true,
    required: true,
    ...over,
  };
}

beforeEach(() => vi.clearAllMocks());

describe("the back office without a second factor", () => {
  it("shows the set-up, not the back office", async () => {
    auth.getTwoFactorStatus.mockResolvedValue(status());
    render(<AdminGuard>back office</AdminGuard>);

    expect(await screen.findByRole("heading", { name: /turn on two-factor sign-in/i })).toBeInTheDocument();
    expect(screen.queryByText("back office")).not.toBeInTheDocument();
  });

  it("lets the person continue once it is on, keeping the recovery codes on screen until then", async () => {
    auth.getTwoFactorStatus.mockResolvedValue(status());
    render(<AdminGuard>back office</AdminGuard>);

    await userEvent.click(await screen.findByRole("button", { name: "finish set-up" }));
    expect(screen.queryByText("back office")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /continue to the back office/i }));
    expect(screen.getByText("back office")).toBeInTheDocument();
  });
});

describe("no gate", () => {
  it("when two-factor is already on", async () => {
    auth.getTwoFactorStatus.mockResolvedValue(status({ enabled: true }));
    render(<AdminGuard>back office</AdminGuard>);
    expect(await screen.findByText("back office")).toBeInTheDocument();
  });

  it("when the API does not require it", async () => {
    auth.getTwoFactorStatus.mockResolvedValue(status({ required: false }));
    render(<AdminGuard>back office</AdminGuard>);
    expect(await screen.findByText("back office")).toBeInTheDocument();
  });

  it("when the status cannot be read: the API still enforces it", async () => {
    auth.getTwoFactorStatus.mockRejectedValue(new Error("offline"));
    render(<AdminGuard>back office</AdminGuard>);
    expect(await screen.findByText("back office")).toBeInTheDocument();
  });
});
