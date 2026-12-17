import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

/**
 * The application form's free text stops where the server does (owner
 * request, 17 December): the API caps the business address at 500 characters
 * and the storage and references answers at 2000.
 */

vi.mock("@kuyash/api/applications", async (original) => ({
  ...(await original<typeof import("@kuyash/api/applications")>()),
  listStates: () => Promise.resolve([]),
  listTiers: () => Promise.resolve([]),
  myApplications: () => Promise.resolve([]),
}));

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

describe("the application form's free text", () => {
  it("has the server's ceilings", async () => {
    const { container } = render(<ApplicationForm applicationType="DISTRIBUTOR" />);
    await screen.findByRole("button", { name: "Poultry" });

    const field = (name: string) => container.querySelector(`textarea[name="${name}"]`);
    expect(field("business_address")).toHaveAttribute("maxlength", "500");
    expect(field("warehouse_info")).toHaveAttribute("maxlength", "2000");
    expect(field("trade_references")).toHaveAttribute("maxlength", "2000");
  });
});
