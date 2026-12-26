import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import type { ShowcaseRecord, ShowcaseSummary } from "@kuyash/api/showcase";
import { builtInPosition, footerServiceLinks, navLinks } from "@kuyash/site-kit/lib/showcase";
import { resolvePhoto } from "@kuyash/site-kit/site-photos/registry";

/**
 * Service and project records on the public site (Phase 6, CMS-7).
 *
 * Owner's rule, 7 December 2026: a published record replaces the parts of a
 * page that fit its shapes (hero words and picture, stats, steps, items,
 * FAQs); the rest of the page stays built-in, and so does any block the
 * record leaves empty. Menus and lists are the built-in lists with published
 * records merged in. Unpublished records never reach the
 * site: the API does not send them, so nothing here can show one.
 */

const motionTags = new Map<string, (props: Record<string, unknown>) => unknown>();
vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: unknown }) => children,
  motion: new Proxy(
    {},
    {
      get: (_target, tag: string) => {
        if (!motionTags.has(tag)) {
          motionTags.set(tag, (props: Record<string, unknown>) => props.children);
        }
        return motionTags.get(tag);
      },
    },
  ),
}));

const { ServiceTemplate } = await import("@kuyash/site-kit/showcase/service/ServiceTemplate");
const { serviceView } = await import("@kuyash/site-kit/showcase/service/view");
const { builtInService } = await import("@kuyash/site-kit/data/services-builtin");

/** The poultry page as the service template draws it (SP-4), with no shop category to list. */
function PoultryPage({ record }: { record: ShowcaseRecord | null }) {
  return <ServiceTemplate view={serviceView("poultry", record, builtInService("poultry"), null)} products={[]} />;
}
const { serviceCards } = await import("@/components/home/service-cards");

function summary(overrides: Partial<ShowcaseSummary>): ShowcaseSummary {
  return {
    kind: "SERVICE",
    slug: "poultry",
    title: "Poultry",
    summary: "",
    hero_image: null,
    show_in_nav: true,
    sort_order: 0,
    project_status: "",
    project_target: "",
    ...overrides,
  };
}

const RECORD: ShowcaseRecord = {
  ...summary({ title: "Birds raised by us", summary: "A record summary." }),
  shop_category: null,
  hero_video_url: "",
  stats: [{ label: "Hens on lay", value: "9,999" }],
  steps: [{ title: "Record step one", text: "Step text." }],
  items: [{ name: "Record eggs", text: "Item text.", image: null }],
  faqs: [{ question: "A record question?", answer: "A record answer." }],
  updated_at: "2026-12-07T10:00:00Z",
};

describe("the menu, footer and home lists", () => {
  // Owner, 7 December 2026: records are merged into the built-in lists.
  // Publishing one page renames or moves its entry; it never hides the others.
  const SEVEN = [
    "/services/crop-vegetable-production",
    "/services/fish-farming",
    "/services/livestock",
    "/services/poultry",
    "/services/palm-oil-production",
    "/services/groundnut-oil-production",
    "/services/paper-crate-manufacturing",
  ];

  it("are the built-in lists when nothing is published, paper crates included", () => {
    const { services, projects } = navLinks([]);

    expect(services.map((l) => l.href)).toEqual(SEVEN);
    expect(projects).toHaveLength(4);
    expect(footerServiceLinks([]).map((l) => l.label)).toContain("Paper Crate Manufacturing");
    expect(serviceCards([])).toHaveLength(7);
  });

  it("keep every built-in page when one record is published, renamed in its own place", () => {
    const records = [summary({ slug: "poultry", title: "Birds", sort_order: builtInPosition("poultry")! })];

    const { services, projects } = navLinks(records);

    expect(services.map((l) => l.href)).toEqual(SEVEN);
    expect(services[3]).toEqual({ label: "Birds", href: "/services/poultry" });
    expect(projects).toHaveLength(4);
    expect(footerServiceLinks(records)).toHaveLength(7);
    const cards = serviceCards(records);
    expect(cards.map((c) => c.slug)).toEqual(SEVEN.map((href) => href.split("/").pop()));
    expect(cards[3]!.title).toBe("Birds");
  });

  it("move a record to the position staff set; ties keep the built-in order", () => {
    // Position 0 puts poultry first, level with crops (built-in 0), and the
    // built-in order breaks the tie.
    const records = [summary({ slug: "poultry", title: "Poultry", sort_order: 0 })];

    expect(navLinks(records).services.map((l) => l.label).slice(0, 3)).toEqual([
      "Crop Production",
      "Poultry",
      "Fisheries & Aquaculture",
    ]);

    const last = [summary({ slug: "fish-farming", title: "Fish", sort_order: 99 })];
    expect(navLinks(last).services.at(-1)).toEqual({ label: "Fish", href: "/services/fish-farming" });
  });

  it("leave a record out of the menu when it is not marked for it, but not the footer", () => {
    const records = [summary({ slug: "fish-farming", title: "Fish", sort_order: 1, show_in_nav: false })];

    expect(navLinks(records).services.map((l) => l.href)).not.toContain("/services/fish-farming");
    expect(navLinks(records).services).toHaveLength(6);
    expect(footerServiceLinks(records).map((l) => l.label)).toContain("Fish");
  });

  it("link projects under /projects, and keep the other projects", () => {
    const records = [summary({ kind: "PROJECT", slug: "water-factory", title: "Water", sort_order: 1 })];

    const { projects } = navLinks(records);
    expect(projects).toHaveLength(4);
    expect(projects).toContainEqual({ label: "Water", href: "/projects/water-factory" });
  });

  it("give a home card without a summary the built-in description", () => {
    const [crop] = serviceCards([summary({ slug: "crop-vegetable-production", title: "Crops", summary: "" })]);

    expect(crop!.title).toBe("Crops");
    expect(crop!.description).not.toBe("");
  });

  it("give a home card without a hero image the built-in picture for its slug", () => {
    const card = serviceCards([summary({ slug: "fish-farming", title: "Fish" })]).find(
      (c) => c.slug === "fish-farming",
    );

    // The picture is the slug's place (CMS-8); nothing chosen, it shows the
    // same built-in file.
    expect(card!.override).toBeNull();
    expect(resolvePhoto({}, card!.place).src).toBe("/images/stock/clownfish.webp");
  });
});

describe("a service page", () => {
  // Rewritten for the one service template (SP-4); it checks what the
  // poultry page's own test did.
  it("shows its built-in content with no record", () => {
    render(<PoultryPage record={null} />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Poultry");
    expect(screen.getByText("Start with healthy chicks")).toBeInTheDocument();
    expect(screen.getByText("Broiler chicken")).toBeInTheDocument();
  });

  it("shows the record's hero, stats, steps, items and FAQs when one is published", () => {
    render(<PoultryPage record={RECORD} />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Birds raised by us");
    expect(screen.getByText("A record summary.")).toBeInTheDocument();
    expect(screen.getByText("9,999")).toBeInTheDocument();
    expect(screen.getByText("Record step one")).toBeInTheDocument();
    expect(screen.getByText("Record eggs")).toBeInTheDocument();
    expect(screen.getByText("A record question?")).toBeInTheDocument();
    expect(screen.queryByText("Start with healthy chicks")).not.toBeInTheDocument();
    expect(screen.queryByText("Broiler chicken")).not.toBeInTheDocument();
  });

  it("keeps a built-in section the record leaves empty", () => {
    render(<PoultryPage record={{ ...RECORD, steps: [] }} />);

    expect(screen.getByText("Start with healthy chicks")).toBeInTheDocument();
  });
});
