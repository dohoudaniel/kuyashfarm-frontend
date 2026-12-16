import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/**
 * In the customer area a phone has a tab bar at the foot of the screen. The
 * chat button sits above it there instead of covering the Account tab; on a
 * wide screen, where the sidebar replaces the tab bar, it stays in its corner.
 */

const nav = vi.hoisted(() => ({ pathname: "/account" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@kuyash/api/cart", () => ({ getStoreConfig: () => Promise.resolve(null) }));

const { ChatWidget } = await import("@/components/chat/ChatWidget");

describe("the chat button in the customer area", () => {
  it("clears the phone tab bar", () => {
    render(<ChatWidget />);
    const button = screen.getByRole("button", { name: "Chat with us" });
    expect(button).toHaveClass("bottom-28", "lg:bottom-6");
    expect(button).not.toHaveClass("bottom-4");
  });

  it("clears the market's cart bar too, which sits above the tab bar", () => {
    nav.pathname = "/shop";
    render(<ChatWidget />);
    const button = screen.getByRole("button", { name: "Chat with us" });
    expect(button).toHaveClass("bottom-44", "lg:bottom-6");
    expect(button).not.toHaveClass("bottom-28");
    nav.pathname = "/account";
  });
});
