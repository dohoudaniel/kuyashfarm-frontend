import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * The public header's account menu leads into the customer area: its first
 * link is the customer's Home (owner, 16 December 2026).
 */

vi.mock("@kuyash/auth/destination", () => ({ backOfficeHref: () => null, configuredAppUrls: () => ({}) }));

const { NavUserMenu } = await import("@/components/layout/navbar/NavUserMenu");

describe("the account menu", () => {
  it("opens with a link to the customer's Home", async () => {
    render(
      <NavUserMenu
        user={{ full_name: "Chioma Customer", email: "chioma@example.com", account_type: "RETAIL" } as never}
        isBackOffice={false}
        onLogout={() => {}}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /Chioma/ }));
    const links = screen.getAllByRole("link");
    expect(links[0]).toHaveTextContent("Your account");
    expect(links[0]).toHaveAttribute("href", "/account");
  });
});
