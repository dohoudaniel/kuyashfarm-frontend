import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

/**
 * The application form's toggle buttons, signed in (Phase 7 step 7, VR-7).
 *
 * The probe only reached `/become-distributor` and `/become-wholesaler`
 * signed out, where they show a sign-in prompt. Signed in, the product-area
 * and state buttons were 34 to 38 px tall, under the 44 px minimum.
 */

vi.mock("@kuyash/api/applications", async (original) => ({
  ...(await original<typeof import("@kuyash/api/applications")>()),
  listStates: () =>
    Promise.resolve([
      { id: "s1", name: "Lagos", code: "LA", zone: "SOUTH_WEST" },
      { id: "s2", name: "Kano", code: "KN", zone: "NORTH_WEST" },
    ]),
  listTiers: () => Promise.resolve([]),
  myApplications: () => Promise.resolve([]),
}));

// One object for every render, as the real context gives: the form's prefill
// effect depends on `user`, so a fresh object each time re-renders forever.
const AUTH = {
  user: { full_name: "Amaka Eze", email: "amaka@example.com", phone: "08031234567" },
  isAuthenticated: true,
  isLoading: false,
};
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => AUTH }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/become-distributor",
}));

const { ApplicationForm } = await import("@/components/applications/ApplicationForm");

describe("the application form's toggle buttons", () => {
  it("are at least 44 px tall: product areas and states", async () => {
    render(<ApplicationForm applicationType="DISTRIBUTOR" />);
    const states = await screen.findByRole("group", { name: /coverage area/i });
    await within(states).findByRole("button", { name: "Lagos" });
    for (const button of within(states).getAllByRole("button")) expect(button).toHaveClass("min-h-11");
    expect(screen.getByRole("button", { name: "Poultry" })).toHaveClass("min-h-11");
  });
});
