import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import type { ShowcaseRecord, ShowcaseSummary } from "@/lib/api/showcase";
import { footerServiceLinks, navLinks } from "@/lib/showcase";

/**
 * Service and project records on the public site (Phase 6, CMS-7).
 *
 * Owner's rule, 7 December 2026: a published record replaces the parts of a
 * page that fit its shapes (hero words and picture, stats, steps, items,
 * FAQs); the rest of the page stays built-in, and so does any block the
 * record leaves empty. Menus and lists come from published records, per kind,
 * falling back to the built-in list. Unpublished records never reach the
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

const { ShowcaseProvider } = await import("@/components/showcase/ShowcaseContext");
const PoultryPage = (await import("@/app/services/poultry/page")).default;
const { serviceCards } = await import("@/components/sections/Services");

function summary(overrides: Partial<ShowcaseSummary>): ShowcaseSummary {
  return {
    kind: "SERVICE",
    slug: "poultry",
    title: "Poultry",
    summary: "",
    hero_image: null,
    show_in_nav: true,
    sort_order: 0,
    ...overrides,
  };
}

const RECORD: ShowcaseRecord = {
  ...summary({ title: "Birds raised by us", summary: "A record summary." }),
  hero_video_url: "",
  stats: [{ label: "Hens on lay", value: "9,999" }],
  steps: [{ title: "Record step one", text: "Step text." }],
  items: [{ name: "Record eggs", text: "Item text.", image: null }],
  faqs: [{ question: "A record question?", answer: "A record answer." }],
  updated_at: "2026-12-07T10:00:00Z",
};

describe("the menu, footer and home lists", () => {
  it("are the built-in lists when nothing is published, paper crates included", () => {
    const { services, projects } = navLinks([]);

    expect(services.map((l) => l.href)).toContain("/services/paper-crate-manufacturing");
    expect(projects).toHaveLength(4);
    expect(footerServiceLinks([]).map((l) => l.label)).toContain("Paper Crate Manufacturing");
    expect(serviceCards([])).toHaveLength(7);
  });

  it("follow published records in staff order, per kind", () => {
    const records = [
      summary({ slug: "fish-farming", title: "Fish", sort_order: 2 }),
      summary({ slug: "poultry", title: "Poultry", sort_order: 1 }),
    ];

    const { services, projects } = navLinks(records);

    expect(services).toEqual([
      { label: "Poultry", href: "/services/poultry" },
      { label: "Fish", href: "/services/fish-farming" },
    ]);
    // No project published: the built-in projects stay.
    expect(projects.map((l) => l.href)).toContain("/projects/water-factory");
    expect(serviceCards(records).map((c) => c.slug)).toEqual(["poultry", "fish-farming"]);
  });

  it("leave a record out of the menu when it is not marked for it, but not the footer", () => {
    const records = [
      summary({ slug: "poultry", title: "Poultry", sort_order: 1 }),
      summary({ slug: "fish-farming", title: "Fish", sort_order: 2, show_in_nav: false }),
    ];

    expect(navLinks(records).services.map((l) => l.label)).toEqual(["Poultry"]);
    expect(footerServiceLinks(records).map((l) => l.label)).toEqual(["Poultry", "Fish"]);
  });

  it("link projects under /projects", () => {
    const records = [summary({ kind: "PROJECT", slug: "water-factory", title: "Water" })];

    expect(navLinks(records).projects).toEqual([{ label: "Water", href: "/projects/water-factory" }]);
  });

  it("give a home card without a hero image the built-in picture for its slug", () => {
    const [card] = serviceCards([summary({ slug: "fish-farming", title: "Fish" })]);

    expect(card!.image).toBe("/images/stock/clownfish.webp");
  });
});

describe("a service page", () => {
  it("shows its built-in content with no record", () => {
    render(
      <ShowcaseProvider record={null}>
        <PoultryPage />
      </ShowcaseProvider>,
    );

    expect(screen.getByText(/raised right/i)).toBeInTheDocument();
    expect(screen.getByText("Day-Old Chick Sourcing")).toBeInTheDocument();
    expect(screen.getByText("Broiler Chicken")).toBeInTheDocument();
  });

  it("shows the record's hero, stats, steps, items and FAQs when one is published", () => {
    render(
      <ShowcaseProvider record={RECORD}>
        <PoultryPage />
      </ShowcaseProvider>,
    );

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Birds raised by us");
    expect(screen.getByText("A record summary.")).toBeInTheDocument();
    expect(screen.getByText("9,999")).toBeInTheDocument();
    expect(screen.getByText("Record step one")).toBeInTheDocument();
    expect(screen.getByText("Record eggs")).toBeInTheDocument();
    expect(screen.getByText("A record question?")).toBeInTheDocument();
    expect(screen.queryByText("Day-Old Chick Sourcing")).not.toBeInTheDocument();
    expect(screen.queryByText("Broiler Chicken")).not.toBeInTheDocument();
  });

  it("keeps a built-in section the record leaves empty", () => {
    render(
      <ShowcaseProvider record={{ ...RECORD, steps: [] }}>
        <PoultryPage />
      </ShowcaseProvider>,
    );

    expect(screen.getByText("Day-Old Chick Sourcing")).toBeInTheDocument();
  });
});
