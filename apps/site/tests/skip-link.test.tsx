import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/**
 * A skip link (A3 section 7; WCAG 2.4.1 Bypass Blocks).
 *
 * The header has a dozen links and menus before any page content. Keyboard
 * and switch users had to tab through all of them on every page. The skip
 * link is the first focusable element and moves focus past the header.
 */

vi.mock("next/navigation", () => ({ usePathname: () => "/shop/vegetables" }));
vi.mock("@/components/layout/Navbar", () => ({ Navbar: () => <nav><a href="#menu">Menu</a></nav> }));
vi.mock("@/components/layout/Footer", () => ({ Footer: () => null }));
vi.mock("@/components/layout/RouteProgress", () => ({ RouteProgress: () => null }));
vi.mock("@/components/layout/ApiStatusBanner", () => ({ ApiStatusBanner: () => null }));
vi.mock("@/components/layout/PageTransition", () => ({
  PageTransition: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const { SiteChrome } = await import("@/components/layout/SiteChrome");

describe("the skip link", () => {
  it("is the first link on the page and points at the content", () => {
    const { container } = render(
      <SiteChrome>
        <h1>Vegetables</h1>
      </SiteChrome>,
    );

    const first = container.querySelector("a");
    expect(first).toHaveTextContent(/skip to main content/i);
    expect(first).toHaveAttribute("href", "#main-content");
  });

  it("lands on an element that can take focus and holds the page", () => {
    render(
      <SiteChrome>
        <h1>Vegetables</h1>
      </SiteChrome>,
    );

    const target = document.getElementById("main-content");
    expect(target).not.toBeNull();
    expect(target).toHaveAttribute("tabindex", "-1");
    expect(target).toContainElement(screen.getByRole("heading", { name: "Vegetables" }));
  });
});
