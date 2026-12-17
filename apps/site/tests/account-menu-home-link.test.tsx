import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * The public header's account menu leads into the customer area: its first
 * link is the customer's Home (owner, 16 December 2026).
 */

vi.mock("@kuyash/auth/destination", () => ({ backOfficeHref: () => null, configuredAppUrls: () => ({}) }));
vi.mock("@kuyash/api/orders", () => ({ listOrders: () => Promise.resolve({ results: [] }) }));

const { NavUserMenu } = await import("@/components/layout/navbar/NavUserMenu");

describe("the account menu", () => {
  it("leads to the customer's Home", async () => {
    render(
      <NavUserMenu
        user={{ full_name: "Chioma Customer", email: "chioma@example.com", account_type: "RETAIL" } as never}
        isBackOffice={false}
        onLogout={() => {}}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /Chioma/ }));
    // The tile-grid menu (owner, 17 December 2026) puts the way to Home at
    // the foot, beside Sign out, as "Go to your account". It was the first
    // link, "Your account".
    expect(screen.getByRole("link", { name: /go to your account/i })).toHaveAttribute("href", "/account");
  });
});
