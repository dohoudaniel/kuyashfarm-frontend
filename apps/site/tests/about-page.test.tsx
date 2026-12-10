import { render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { StoreConfig } from "@kuyash/api/types";
import { ABOUT_PLACES } from "@kuyash/site-kit/site-photos/places/about";

/**
 * /about, rebuilt (AB-7, D-27). Blocks, in order: a light cream hero with the
 * `h1` and one sentence (no stat row); our story, naming the farm through the
 * farm facts; what we do, linking to "What we grow" and "What we are
 * building"; how we work in three steps; visit and contact (the home page's
 * block). Purpose, commitments, impact, the partner call to action and
 * "across Africa" are gone, and no figure appears but the farm facts.
 */

const { AboutClient } = await import("@/app/about/AboutClient");

const NO_CONTACT = { address: "", opening_hours: "", support_phone: "", support_email: "", whatsapp_number: "", map_url: "" };
const FACTS = {
  ...NO_CONTACT,
  farm_facts: { farm_size_hectares: "56.00", area_in_use_hectares: "25.50", team_size: 65, screen_houses: 13 },
} as unknown as StoreConfig;
const CONTACT = {
  ...FACTS,
  address: "Uke Karu, Nasarawa State",
  support_phone: "0803 987 6543",
  support_email: "hello@kuyashfarm.com",
} as unknown as StoreConfig;
const NOTHING = {
  ...NO_CONTACT,
  farm_facts: { farm_size_hectares: null, area_in_use_hectares: null, team_size: null, screen_houses: null },
} as unknown as StoreConfig;

beforeEach(() => {
  vi.stubEnv("SITE_PHOTOS_SOURCE", "builtin");
});

describe("/about", () => {
  it("has one main and one h1", () => {
    const { container } = render(<AboutClient config={FACTS} />);
    expect(container.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("puts its blocks in order: hero, story, what we do, how we work, visit and contact", () => {
    render(<AboutClient config={FACTS} />);
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(["Our story", "What we do", "How we work", "Visit and contact"]);
    // The h1 comes before all of them.
    const h1 = screen.getByRole("heading", { level: 1 });
    const story = screen.getByRole("heading", { name: "Our story" });
    expect(h1.compareDocumentPosition(story) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("opens on one sentence under the h1, with no stat row", () => {
    const { container } = render(<AboutClient config={FACTS} />);
    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;
    expect(hero.querySelectorAll("p:not(.eyebrow)")).toHaveLength(1);
    expect(container.textContent).not.toMatch(/farm land|divisions/i);
  });

  it("links to what we grow and what we are building", () => {
    render(<AboutClient config={FACTS} />);
    expect(screen.getByRole("link", { name: /what we grow/i })).toHaveAttribute("href", "/#services");
    expect(screen.getByRole("link", { name: /what we are building/i })).toHaveAttribute("href", "/projects");
  });

  it("says how we work in three steps", () => {
    render(<AboutClient config={FACTS} />);
    const block = screen.getByRole("region", { name: "How we work" });
    expect(within(block).getAllByRole("listitem")).toHaveLength(3);
  });

  it("ends on the visit and contact block, from the store settings", () => {
    render(<AboutClient config={CONTACT} />);
    const block = screen.getByRole("region", { name: "Visit and contact" });
    expect(within(block).getByRole("link", { name: "0803 987 6543" })).toHaveAttribute("href", "tel:08039876543");
    expect(within(block).getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
  });

  it("names the farm through the farm facts, and reads well without them", () => {
    const story = () => screen.getByRole("region", { name: "Our story" });
    const first = render(<AboutClient config={FACTS} />);
    expect(story()).toHaveTextContent("56-hectare");
    first.unmount();

    render(<AboutClient config={NOTHING} />);
    expect(story()).not.toHaveTextContent(/hectare|acre/);
    expect(story()).toHaveTextContent("Uke Karu, Nasarawa State");
  });

  it("shows no figure but the farm facts", () => {
    const { container } = render(<AboutClient config={NOTHING} />);
    expect(container.textContent).not.toMatch(/\d/);
    const withFacts = render(<AboutClient config={FACTS} />).container.textContent!;
    expect(withFacts.match(/\d+/g)).toEqual(["56"]);
  });

  it("has lost purpose, commitments, impact, the partner call to action and across Africa", () => {
    const { container } = render(<AboutClient config={FACTS} />);
    expect(container.textContent).not.toMatch(
      /purpose|commitment|impact|partner|across africa|vision|mission|food future/i,
    );
    const source = readFileSync(join(process.cwd(), "app/about/AboutClient.tsx"), "utf8");
    expect(source).not.toMatch(/across Africa/i);
  });

  it("describes what each photograph shows", () => {
    const { container } = render(<AboutClient config={FACTS} />);
    const images = [...container.querySelectorAll("img")];
    expect(images.length).toBeGreaterThan(0);
    for (const image of images) {
      const place = ABOUT_PLACES.find((p) => p.key === image.getAttribute("data-place"))!;
      expect(place.offPage, place.key).toBeFalsy();
      expect(image.getAttribute("alt"), place.key).toBe(place.alt);
      // A description of the picture, not a label or the company's name.
      expect(place.alt, place.key).not.toMatch(/^Kuyash|^$/);
      expect(place.alt.split(" ").length, place.key).toBeGreaterThanOrEqual(4);
    }
  });

  it("marks the places it no longer shows as off the page", () => {
    const { container } = render(<AboutClient config={FACTS} />);
    const shown = new Set([...container.querySelectorAll("img")].map((img) => img.getAttribute("data-place")));
    for (const place of ABOUT_PLACES.filter((p) => p.key !== "about.share-card")) {
      expect(Boolean(place.offPage), place.key).toBe(!shown.has(place.key));
    }
  });
});
