import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Footer } from "@/components/layout/Footer";
import type { StoreConfig } from "@kuyash/api/types";
import { BUILT_IN_PROJECTS, BUILT_IN_SERVICES } from "@kuyash/site-kit/lib/showcase";
import { useCartDrawer } from "@/lib/store/useCartDrawer";

/**
 * The footer (Phase 7 step 3, HN-4; `product-docs/11_HOME_NAV_SPEC.md`).
 *
 * It mirrors the header: Shop, Our work, For businesses and About, then
 * the contact details from the store settings, each line only when its
 * setting is filled in. The tagline is DESIGN's (owner, 8 December), the
 * legal links and the registration line stay.
 *
 * This replaced the "Quick Links" column of the route comparison (8 December),
 * DESIGN's six links merged with ours; the owner's navigation decision of the
 * same day supersedes it.
 */

const EMPTY: StoreConfig = {
  currency: "NGN",
  free_shipping_threshold: "80000.00",
  cod_enabled: false,
  guest_checkout_enabled: true,
  support_email: "",
  support_phone: "",
  address: "",
  opening_hours: "",
  registration_number: "",
  delivery_days: "",
  whatsapp_number: "",
  map_url: "",
  farm_facts: { farm_size_hectares: null, area_in_use_hectares: null, team_size: null, screen_houses: null, people_trained: null, certification: "" },
};

const FULL: StoreConfig = {
  ...EMPTY,
  support_email: "office@example.com",
  support_phone: "+234 800 000 0000",
  address: "A configured address",
  opening_hours: "Mon to Sat, 8am to 5pm",
  whatsapp_number: "0803 000 0000",
  map_url: "https://maps.example.com/kuyash",
};

/** The links under a column heading, as [text, href]. */
function column(name: string) {
  const heading = screen.getByRole("heading", { name });
  return within(heading.parentElement!)
    .getAllByRole("link")
    .map((link) => [link.textContent, link.getAttribute("href")]);
}

function contactBlock() {
  return within(screen.getByRole("heading", { name: "Contact" }).parentElement!);
}

beforeEach(() => {
  useCartDrawer.getState().close();
});

describe("the footer's columns", () => {
  it("Shop: the market, all categories, the cart and order history", async () => {
    render(<Footer />);
    expect(column("Shop")).toEqual([
      ["Market", "/market"],
      ["All categories", "/categories"],
      ["Order history", "/orders"],
    ]);

    const shop = within(screen.getByRole("heading", { name: "Shop" }).parentElement!);
    await userEvent.click(shop.getByRole("button", { name: "Cart" }));
    expect(useCartDrawer.getState().isOpen).toBe(true);
  });

  it("Our work: the divisions, then the projects (spec 22, LK-1)", () => {
    render(<Footer />);
    expect(column("Our work")).toEqual([
      ...BUILT_IN_SERVICES.map((s) => [s.label, s.href]),
      ...BUILT_IN_PROJECTS.map((p) => [p.label, p.href]),
    ]);
    expect(screen.getByRole("list", { name: "Our services" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Coming soon" })).toBeInTheDocument();
  });

  it("For businesses: wholesale and distributor", () => {
    render(<Footer />);
    expect(column("For businesses")).toEqual([
      ["Buy wholesale", "/become-wholesaler"],
      ["Become a distributor", "/become-distributor"],
    ]);
  });

  it("About: our story, blog and contact", () => {
    render(<Footer />);
    expect(column("About")).toEqual([
      ["Our story", "/about"],
      ["Blog", "/blog"],
      ["Contact", "/contact"],
    ]);
  });

  it("has no Investor relations and no Quick links", () => {
    render(<Footer config={FULL} />);
    expect(screen.queryByText(/investor relations/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /quick links/i })).not.toBeInTheDocument();
  });
});

describe("the contact block", () => {
  it("shows every filled-in setting, each as the right kind of link", () => {
    render(<Footer config={FULL} />);
    const block = contactBlock();

    expect(block.getByText("A configured address")).toBeInTheDocument();
    expect(block.getByText("Mon to Sat, 8am to 5pm")).toBeInTheDocument();
    expect(block.getByRole("link", { name: "+234 800 000 0000" })).toHaveAttribute("href", "tel:+2348000000000");
    expect(block.getByRole("link", { name: "office@example.com" })).toHaveAttribute(
      "href",
      "mailto:office@example.com",
    );
    expect(block.getByRole("link", { name: "Get directions" })).toHaveAttribute(
      "href",
      "https://maps.example.com/kuyash",
    );
  });

  it("links WhatsApp as wa.me with the international number in digits", () => {
    render(<Footer config={FULL} />);
    const link = contactBlock().getByRole("link", { name: /whatsapp/i });
    expect(link).toHaveAttribute("href", "https://wa.me/2348030000000");
    expect(link).toHaveTextContent("0803 000 0000");
  });

  it("shows Get directions only when a map link is set", () => {
    render(<Footer config={{ ...FULL, map_url: "" }} />);
    expect(screen.queryByRole("link", { name: "Get directions" })).not.toBeInTheDocument();
  });

  it("renders no contact line for empty settings", () => {
    render(<Footer config={EMPTY} />);
    const block = contactBlock();
    expect(block.queryAllByRole("listitem")).toHaveLength(0);
    expect(block.queryByRole("link")).not.toBeInTheDocument();
  });

  it("renders no contact line without settings at all", () => {
    render(<Footer />);
    expect(contactBlock().queryAllByRole("listitem")).toHaveLength(0);
  });
});

describe("what stays", () => {
  it("links the logo home", () => {
    render(<Footer />);
    const home = screen.getByRole("link", { name: /kuyash integrated farm home/i });
    expect(home).toHaveAttribute("href", "/");
    // Its name comes from the words on screen (axe label-content-name-mismatch):
    // an aria-label that does not contain the visible text fails WCAG 2.5.3.
    expect(home).not.toHaveAttribute("aria-label");
    expect(home.textContent).toMatch(/^Kuyash Integrated Farm/);
  });

  it("carries DESIGN's tagline and closing line", () => {
    render(<Footer />);
    expect(screen.getByText(/nigeria's premier integrated farm/i)).toBeInTheDocument();
    expect(screen.getByText("Designed & built with care in Nigeria.")).toBeInTheDocument();
  });

  it("keeps the legal links", () => {
    render(<Footer />);
    expect(screen.getByRole("link", { name: /privacy/i })).toHaveAttribute("href", "/privacy");
    expect(screen.getByRole("link", { name: /terms/i })).toHaveAttribute("href", "/terms");
    expect(screen.getByRole("link", { name: /cookie/i })).toHaveAttribute("href", "/cookies");
  });
});
