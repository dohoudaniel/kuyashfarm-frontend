import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";

import { Footer } from "@/components/layout/Footer";

/**
 * The footer against DESIGN (route comparison, 8 December).
 *
 * Items 6 to 8: "Our Services" went to `#services`, a dead link on every page
 * but home; the logo was not a link home; DESIGN's closing line was missing.
 * Owner decisions: Quick Links merge DESIGN's six with our shop links, and
 * the tagline is DESIGN's.
 */

function quickLinks() {
  const heading = screen.getByRole("heading", { name: /quick links/i });
  return within(heading.parentElement!).getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")]);
}

describe("the footer", () => {
  it("lists DESIGN's quick links and our shop links", () => {
    render(<Footer />);
    expect(quickLinks()).toEqual([
      ["Home", "/"],
      ["About Us", "/about"],
      ["Our Services", "/#services"],
      ["Shop", "/categories"],
      ["Kuyash Academy", "/academy"],
      ["Blog & News", "/blog"],
      ["Contact Us", "/contact"],
      ["Wholesale Pricing", "/become-wholesaler"],
      ["Become a Distributor", "/become-distributor"],
      ["My orders", "/orders"],
    ]);
  });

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
});
