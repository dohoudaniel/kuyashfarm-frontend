import { render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { StoreConfig } from "@kuyash/api/types";
import { ABOUT_PLACES } from "@kuyash/site-kit/site-photos/places/about";

/**
 * /about after DESIGN's page (owner, 16 December 2026, replacing AB-7's
 * trimmed version), in the design system's tokens and sentence case. Blocks,
 * in order: a cream split hero with a stat row; our story; what we do (four
 * cards); our purpose (vision and mission); our approach (grow, process,
 * deliver); our commitments; our impact; the partner call to action.
 * Figures come only from the farm facts and the published division count,
 * never DESIGN's "7+".
 */

const { AboutClient } = await import("@/app/about/AboutClient");

const NO_CONTACT = { address: "", opening_hours: "", support_phone: "", support_email: "", whatsapp_number: "", map_url: "" };
const FACTS = {
  ...NO_CONTACT,
  farm_facts: { farm_size_hectares: "56.00", area_in_use_hectares: "25.50", team_size: 65, screen_houses: 13 },
} as unknown as StoreConfig;
const NOTHING = {
  ...NO_CONTACT,
  farm_facts: { farm_size_hectares: null, area_in_use_hectares: null, team_size: null, screen_houses: null },
} as unknown as StoreConfig;

beforeEach(() => {
  vi.stubEnv("SITE_PHOTOS_SOURCE", "builtin");
});

const H2S = [
  "Built on the land. Driven by possibility.",
  "One connected farm business.",
  "Why we do what we do.",
  "From production to possibility.",
  "The standards we work toward.",
  "Real work. Real progress.",
  "Partner with us for a stronger food future.",
];

describe("/about", () => {
  it("has one main and one h1", () => {
    const { container } = render(<AboutClient config={FACTS} divisions={8} />);
    expect(container.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Built on Nigerian soil. Grown with purpose.");
  });

  it("puts DESIGN's blocks in order after the h1", () => {
    render(<AboutClient config={FACTS} divisions={8} />);
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(H2S);
    const h1 = screen.getByRole("heading", { level: 1 });
    const story = screen.getByRole("heading", { name: H2S[0] });
    expect(h1.compareDocumentPosition(story) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows the stat row from the farm facts and the division count", () => {
    render(<AboutClient config={FACTS} divisions={8} />);
    const stats = within(screen.getByRole("list", { name: "The farm in brief" }));
    expect(stats.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "56 haFarm land",
      "8Divisions",
      "NasarawaState, Nigeria",
    ]);
  });

  it("leaves out a stat it has no figure for", () => {
    render(<AboutClient config={NOTHING} divisions={0} />);
    const stats = within(screen.getByRole("list", { name: "The farm in brief" }));
    expect(stats.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["NasarawaState, Nigeria"]);
  });

  it("shows no figure but the farm facts and the division count", () => {
    const { container } = render(<AboutClient config={NOTHING} divisions={0} />);
    expect(container.textContent).not.toMatch(/\d/);
    const withFacts = render(<AboutClient config={FACTS} divisions={8} />).container.textContent!;
    expect(withFacts.match(/\d+/g)).toEqual(["56", "8", "56"]);
  });

  it("links to our work, the story, the projects, the shop and contact", () => {
    render(<AboutClient config={FACTS} divisions={8} />);
    expect(screen.getByRole("link", { name: /explore our work/i })).toHaveAttribute("href", "/#services");
    expect(screen.getByRole("link", { name: /^our story$/i })).toHaveAttribute("href", "#story");
    expect(screen.getByRole("link", { name: /see what we are building/i })).toHaveAttribute("href", "/projects");
    expect(screen.getByRole("link", { name: /explore products/i })).toHaveAttribute("href", "/market");
    expect(screen.getByRole("link", { name: /contact our team/i })).toHaveAttribute("href", "/contact");
  });

  it("names the farm through the farm facts, and reads well without them", () => {
    const story = () => screen.getByRole("region", { name: H2S[0] });
    const first = render(<AboutClient config={FACTS} divisions={8} />);
    expect(story()).toHaveTextContent("56-hectare");
    first.unmount();

    render(<AboutClient config={NOTHING} divisions={0} />);
    expect(story()).not.toHaveTextContent(/hectare|acre/);
    expect(story()).toHaveTextContent("Uke Karu, Nasarawa State");
  });

  it("lists four things we do, three steps, four commitments and four kinds of impact", () => {
    render(<AboutClient config={FACTS} divisions={8} />);
    const items = (name: string) => within(screen.getByRole("region", { name })).getAllByRole("listitem");
    expect(items(H2S[1]).map((li) => li.querySelector("h3")!.textContent)).toEqual([
      "Farm production",
      "Processing and value addition",
      "Products and distribution",
      "Agricultural education",
    ]);
    expect(items(H2S[3]).map((li) => li.querySelector("h3")!.textContent)).toEqual(["Grow", "Process", "Deliver"]);
    expect(items(H2S[4])).toHaveLength(4);
    expect(items(H2S[5])).toHaveLength(4);
  });

  it("states the vision and the mission", () => {
    render(<AboutClient config={FACTS} divisions={8} />);
    const purpose = within(screen.getByRole("region", { name: H2S[2] }));
    expect(purpose.getByRole("heading", { name: "Our vision" })).toBeInTheDocument();
    expect(purpose.getByRole("heading", { name: "Our mission" })).toBeInTheDocument();
  });

  it("never says across Africa (D-27)", () => {
    const { container } = render(<AboutClient config={FACTS} divisions={8} />);
    expect(container.textContent).not.toMatch(/across africa/i);
    const source = readFileSync(join(process.cwd(), "app/about/AboutClient.tsx"), "utf8");
    expect(source).not.toMatch(/across Africa/i);
  });

  it("describes what each photograph shows", () => {
    const { container } = render(<AboutClient config={FACTS} divisions={8} />);
    const images = [...container.querySelectorAll("img")];
    expect(images.length).toBeGreaterThan(0);
    for (const image of images) {
      const place = ABOUT_PLACES.find((p) => p.key === image.getAttribute("data-place"))!;
      expect(place.offPage, place.key).toBeFalsy();
      // The impact band's photograph is decoration behind text, so it has empty alt.
      if (place.key === "about.impact") {
        expect(image.getAttribute("alt"), place.key).toBe("");
        continue;
      }
      expect(image.getAttribute("alt"), place.key).toBe(place.alt);
      // A description of the picture, not a label or the company's name.
      expect(place.alt, place.key).not.toMatch(/^Kuyash|^$/);
      expect(place.alt.split(" ").length, place.key).toBeGreaterThanOrEqual(4);
    }
  });

  it("shows every about photograph place", () => {
    const { container } = render(<AboutClient config={FACTS} divisions={8} />);
    const shown = new Set([...container.querySelectorAll("img")].map((img) => img.getAttribute("data-place")));
    for (const place of ABOUT_PLACES.filter((p) => p.key !== "about.share-card")) {
      expect(Boolean(place.offPage), place.key).toBe(!shown.has(place.key));
      expect(shown.has(place.key), place.key).toBe(true);
    }
  });
});
