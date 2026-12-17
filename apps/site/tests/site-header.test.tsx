import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { BUILT_IN_PROJECTS, BUILT_IN_SERVICES } from "@kuyash/site-kit/lib/showcase";

/**
 * The header (Phase 7 step 3, HN-3; `product-docs/11_HOME_NAV_SPEC.md`;
 * spec 22, LK-1).
 *
 * Shop · Our work · Academy · For businesses · About, then the cart and
 * "Sign in" or the account menu. The menus are disclosure buttons: they open
 * with the keyboard, close on Escape (focus back on the button), on a click
 * outside and on navigation. The current section carries `aria-current`, never
 * on a 404 (D-28).
 */

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const auth = {
  user: null as null | Record<string, unknown>,
  isAuthenticated: false,
  isBackOffice: false,
  logout: vi.fn(),
};
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("@kuyash/site-kit/store/useCartStore", () => ({
  useCartStore: (select: (s: { load: () => void }) => unknown) => select({ load: () => {} }),
}));
vi.mock("@/components/cart/CartButton", () => ({
  default: ({ onClick }: { onClick: () => void }) => (
    <button type="button" onClick={onClick}>
      Cart, empty
    </button>
  ),
}));
vi.mock("@/components/cart/CartDrawer", () => ({ default: () => null }));

// Animations are not under test; exits would otherwise keep panels mounted.
const motionTags = new Map<string, unknown>();
vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  // The account menu asks, to drop its slide under reduced motion.
  useReducedMotion: () => false,
  motion: new Proxy(
    {},
    {
      get: (_target, tag: string) => {
        if (!motionTags.has(tag)) {
          const Tag = tag as "div";
          const Component = (props: Record<string, unknown>) => {
            const rest = { ...props };
            for (const key of ["initial", "animate", "exit", "transition"]) delete rest[key];
            return <Tag {...(rest as object)} />;
          };
          motionTags.set(tag, Component);
        }
        return motionTags.get(tag);
      },
    },
  ),
}));

const { Navbar } = await import("@/components/layout/Navbar");
const { NotFoundSignal } = await import("@/components/layout/NotFoundSignal");

function desktop() {
  return within(document.getElementById("site-nav-links")!);
}

beforeEach(() => {
  pathname = "/";
  auth.user = null;
  auth.isAuthenticated = false;
});

describe("the header's links", () => {
  it("lists Shop, Our work, Academy, For businesses and About in that order", () => {
    render(<Navbar />);
    const items = [...document.getElementById("site-nav-links")!.children].map((li) => li.textContent?.trim());
    expect(items).toEqual(["Shop", "Our work", "Academy", "For businesses", "About"]);
    expect(desktop().getByRole("link", { name: "Shop" })).toHaveAttribute("href", "/market");
    expect(desktop().getByRole("link", { name: "Academy" })).toHaveAttribute("href", "/academy");
    for (const name of ["Our work", "For businesses", "About"]) {
      expect(desktop().getByRole("button", { name })).toHaveAttribute("aria-expanded", "false");
    }
  });

  it("has no Blog link at the top level", () => {
    render(<Navbar />);
    expect(desktop().queryByRole("link", { name: "Blog" })).not.toBeInTheDocument();
  });

  it("says Sign in, in sentence case", () => {
    render(<Navbar />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(screen.queryByText("Sign In")).not.toBeInTheDocument();
  });

  it("keeps the cart button", () => {
    render(<Navbar />);
    expect(screen.getAllByRole("button", { name: "Cart, empty" }).length).toBeGreaterThan(0);
  });
});

describe("the menus", () => {
  it("Our work lists the divisions under Our services and the projects under Coming soon", async () => {
    render(<Navbar />);
    const button = desktop().getByRole("button", { name: "Our work" });
    await userEvent.click(button);

    expect(button).toHaveAttribute("aria-expanded", "true");
    const panel = document.getElementById(button.getAttribute("aria-controls")!)!;
    expect(panel).not.toBeNull();
    const services = within(panel).getByRole("list", { name: "Our services" });
    expect(within(services).getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual(
      BUILT_IN_SERVICES.map((s) => [s.label, s.href]),
    );
    const soon = within(panel).getByRole("list", { name: "Coming soon" });
    expect(within(soon).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(
      BUILT_IN_PROJECTS.map((p) => p.href),
    );
  });

  it("For businesses holds wholesale and distributor", async () => {
    render(<Navbar />);
    const button = desktop().getByRole("button", { name: "For businesses" });
    await userEvent.click(button);
    const panel = document.getElementById(button.getAttribute("aria-controls")!)!;
    expect(within(panel).getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Buy wholesale", "/become-wholesaler"],
      ["Become a distributor", "/become-distributor"],
    ]);
  });

  it("About holds our story, the blog and contact, and no projects", async () => {
    render(<Navbar />);
    const button = desktop().getByRole("button", { name: "About" });
    await userEvent.click(button);
    const panel = within(document.getElementById(button.getAttribute("aria-controls")!)!);

    expect(panel.getByRole("link", { name: "Our story" })).toHaveAttribute("href", "/about");
    expect(panel.getByRole("link", { name: "Blog" })).toHaveAttribute("href", "/blog");
    expect(panel.getByRole("link", { name: "Contact" })).toHaveAttribute("href", "/contact");
    expect(panel.queryByRole("list", { name: "Coming soon" })).not.toBeInTheDocument();
  });

  it("opens with the keyboard and closes on Escape, focus back on the button", async () => {
    render(<Navbar />);
    const button = desktop().getByRole("button", { name: "About" });
    button.focus();
    await userEvent.keyboard("{Enter}");
    expect(button).toHaveAttribute("aria-expanded", "true");

    await userEvent.tab();
    expect(document.activeElement?.textContent).toBe("Our story");
    await userEvent.keyboard("{Escape}");

    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
    expect(screen.queryByRole("link", { name: "Our story" })).not.toBeInTheDocument();
  });

  it("closes on a click outside", async () => {
    render(<Navbar />);
    const button = desktop().getByRole("button", { name: "Our work" });
    await userEvent.click(button);
    fireEvent.mouseDown(document.body);
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("closes on navigation", async () => {
    const { rerender } = render(<Navbar />);
    await userEvent.click(desktop().getByRole("button", { name: "Our work" }));
    pathname = "/services/poultry";
    rerender(<Navbar />);
    expect(desktop().getByRole("button", { name: "Our work" })).toHaveAttribute("aria-expanded", "false");
  });

  it("opens when the mouse moves over it and closes when the mouse leaves, like DESIGN's", async () => {
    render(<Navbar />);
    const button = desktop().getByRole("button", { name: "Our work" });
    await userEvent.hover(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    await userEvent.unhover(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("stays open when a mouse user clicks the button the hover opened", async () => {
    render(<Navbar />);
    const button = desktop().getByRole("button", { name: "Our work" });
    await userEvent.hover(button);
    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
  });

  it("Our work opens with a short header and its two groups side by side", async () => {
    render(<Navbar />);
    const button = desktop().getByRole("button", { name: "Our work" });
    await userEvent.click(button);
    const panel = document.getElementById(button.getAttribute("aria-controls")!)!;
    expect(within(panel).getByText("What Kuyash grows, raises and builds.")).toBeInTheDocument();
    const columns = within(panel).getByRole("list", { name: "Our services" }).closest("[data-columns]");
    expect(columns).toHaveAttribute("data-columns", "2");
  });

  it("About opens with the same short header as Our work", async () => {
    render(<Navbar />);
    const button = desktop().getByRole("button", { name: "About" });
    await userEvent.click(button);
    const panel = document.getElementById(button.getAttribute("aria-controls")!)!;
    expect(within(panel).getByText("Our story, our blog and how to reach us.")).toBeInTheDocument();
  });

  it("For businesses opens with the same short header", async () => {
    render(<Navbar />);
    const button = desktop().getByRole("button", { name: "For businesses" });
    await userEvent.click(button);
    const panel = document.getElementById(button.getAttribute("aria-controls")!)!;
    expect(within(panel).getByText("Buy in bulk, or sell our produce in your area.")).toBeInTheDocument();
  });

  it("a one-group menu keeps a single column", async () => {
    render(<Navbar />);
    const button = desktop().getByRole("button", { name: "About" });
    await userEvent.click(button);
    const panel = document.getElementById(button.getAttribute("aria-controls")!)!;
    expect(panel.querySelector("[data-columns]")).toHaveAttribute("data-columns", "1");
  });

  it("opens one menu at a time", async () => {
    render(<Navbar />);
    await userEvent.click(desktop().getByRole("button", { name: "Our work" }));
    await userEvent.click(desktop().getByRole("button", { name: "About" }));
    expect(desktop().getByRole("button", { name: "Our work" })).toHaveAttribute("aria-expanded", "false");
  });
});

describe("the phone menu", () => {
  it("shows the same groups as headed lists", async () => {
    render(<Navbar />);
    const toggle = screen.getByRole("button", { name: "Menu" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    const panel = within(document.getElementById(toggle.getAttribute("aria-controls")!)!);
    expect(panel.getByRole("link", { name: "Shop" })).toHaveAttribute("href", "/market");
    expect(panel.getByRole("link", { name: "Academy" })).toHaveAttribute("href", "/academy");
    const work = panel.getByRole("list", { name: "Our work" });
    expect(within(work).getByRole("list", { name: "Our services" })).toBeInTheDocument();
    expect(within(panel.getByRole("list", { name: "Our services" })).getAllByRole("link")).toHaveLength(
      BUILT_IN_SERVICES.length,
    );
    const business = panel.getByRole("list", { name: "For businesses" });
    expect(within(business).getByRole("link", { name: "Buy wholesale" })).toBeInTheDocument();
    const about = panel.getByRole("list", { name: "About" });
    expect(within(about).getByRole("link", { name: "Blog" })).toHaveAttribute("href", "/blog");
    expect(panel.getByRole("list", { name: "Coming soon" })).toBeInTheDocument();
    expect(panel.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  });

  it("closes on Escape and gives focus back to the menu button", async () => {
    render(<Navbar />);
    const toggle = screen.getByRole("button", { name: "Menu" });
    await userEvent.click(toggle);
    const panel = document.getElementById(toggle.getAttribute("aria-controls")!)!;
    within(panel).getByRole("link", { name: "Shop" }).focus();
    await userEvent.keyboard("{Escape}");

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveFocus();
    expect(document.getElementById(toggle.getAttribute("aria-controls")!)).toBeNull();
  });

  it("closes on navigation", async () => {
    const { rerender } = render(<Navbar />);
    await userEvent.click(screen.getByRole("button", { name: "Menu" }));
    pathname = "/categories";
    rerender(<Navbar />);
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute("aria-expanded", "false");
  });
});

describe("the active state", () => {
  it("marks Shop on the market and on a shop page", () => {
    pathname = "/market";
    const { unmount } = render(<Navbar />);
    expect(desktop().getByRole("link", { name: "Shop" })).toHaveAttribute("aria-current", "page");
    unmount();

    pathname = "/shop/vegetables";
    render(<Navbar />);
    expect(desktop().getByRole("link", { name: "Shop" })).toHaveAttribute("aria-current", "true");
  });

  it("marks the menu that holds the current page, and the page inside it", async () => {
    pathname = "/services/poultry";
    render(<Navbar />);
    const button = desktop().getByRole("button", { name: "Our work" });
    expect(button).toHaveAttribute("aria-current", "true");
    expect(desktop().getByRole("button", { name: "About" })).not.toHaveAttribute("aria-current");

    await userEvent.click(button);
    expect(screen.getByRole("link", { name: "Poultry" })).toHaveAttribute("aria-current", "page");
  });

  it("marks About on an article", () => {
    pathname = "/blog/raising-broilers";
    render(<Navbar />);
    expect(desktop().getByRole("button", { name: "About" })).toHaveAttribute("aria-current", "true");
  });

  it("marks nothing for an address that is not a known page", () => {
    pathname = "/services/fish-farming/00";
    const { container } = render(<Navbar />);
    expect(container.querySelector("[aria-current]")).toBeNull();
  });

  it("marks nothing on a 404, even under a real section, and stays solid", () => {
    pathname = "/shop/does-not-exist";
    const { container } = render(
      <>
        <Navbar />
        <NotFoundSignal />
      </>,
    );
    expect(container.querySelector("[aria-current]")).toBeNull();
    expect(container.querySelector("nav")?.className).toMatch(/bg-dark/);
  });

  it("marks the section again once the 404 is left", () => {
    pathname = "/shop/does-not-exist";
    const { rerender } = render(
      <>
        <Navbar />
        <NotFoundSignal />
      </>,
    );
    pathname = "/market";
    act(() => rerender(<Navbar />));
    expect(desktop().getByRole("link", { name: "Shop" })).toHaveAttribute("aria-current", "page");
  });
});

describe("the account menu", () => {
  it("replaces Sign in for a signed-in user", () => {
    auth.user = { full_name: "Chidi Okafor", email: "chidi@example.com", account_type: "CUSTOMER", avatar: null };
    auth.isAuthenticated = true;
    render(<Navbar />);
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /chidi/i })).toHaveAttribute("aria-expanded", "false");
  });
});

describe("the transparent header's own scrim (D-03)", () => {
  // White header text over a photo needs a dark backdrop of its own: a pale
  // photo (the soap factory) or a page whose hero has no top shade must not
  // leave it on bare page colour. axe also measures it against the scrim.
  it("carries a dark gradient while it is transparent over a dark hero", () => {
    pathname = "/projects/soap-tissue-factory";
    render(<Navbar />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(nav.className).toMatch(/bg-linear-to-b/);
    expect(nav.className).toMatch(/from-dark\/60/);
  });

  it("is solid, with no gradient, on a page that opens light", () => {
    pathname = "/about";
    render(<Navbar />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(nav.className).toMatch(/bg-dark\/95/);
    expect(nav.className).not.toMatch(/bg-linear-to-b/);
  });
});
