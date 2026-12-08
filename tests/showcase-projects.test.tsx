import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import type { ShowcaseRecord } from "@/lib/api/showcase";

/**
 * Project records on the four project pages (Phase 6, CMS-7).
 *
 * Owner's rule, 7 December 2026: a published record replaces the parts of a
 * page that fit its shapes (hero words and picture, and whichever of stats,
 * steps, items and FAQs the page has); the rest stays built-in.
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
const PalmOilRefineryPage = (await import("@/app/projects/palm-oil-refinery/page")).default;
const SlaughterHousePage = (await import("@/app/projects/slaughter-house/page")).default;
const SoapTissueFactoryPage = (await import("@/app/projects/soap-tissue-factory/page")).default;
const WaterFactoryPage = (await import("@/app/projects/water-factory/page")).default;

function record(slug: string, overrides: Partial<ShowcaseRecord> = {}): ShowcaseRecord {
  return {
    kind: "PROJECT",
    slug,
    title: "A record title",
    summary: "A record summary.",
    hero_image: null,
    show_in_nav: true,
    sort_order: 0,
    project_status: "",
    project_target: "",
    shop_category: null,
    hero_video_url: "",
    stats: [{ label: "Record stat label", value: "7,777" }],
    steps: [{ title: "Record step one", text: "Record step text." }],
    items: [{ name: "Record item one", text: "Record item text.", image: null }],
    faqs: [{ question: "A record question?", answer: "A record answer." }],
    updated_at: "2026-12-07T10:00:00Z",
    ...overrides,
  };
}

function renderWith(Page: () => React.ReactNode, value: ShowcaseRecord | null) {
  return render(
    <ShowcaseProvider record={value}>
      <Page />
    </ShowcaseProvider>,
  );
}

function expectRecordHero() {
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("A record title");
  expect(screen.getByText("A record summary.")).toBeInTheDocument();
}

describe("the palm oil refinery page", () => {
  it("shows its built-in content with no record", () => {
    renderWith(PalmOilRefineryPage, null);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/from palm harvest/i);
    expect(screen.getByText("Degumming")).toBeInTheDocument();
    expect(screen.getByText("What products will the refinery produce?")).toBeInTheDocument();
  });

  it("shows the record's hero, steps and FAQs", () => {
    renderWith(PalmOilRefineryPage, record("palm-oil-refinery"));

    expectRecordHero();
    expect(screen.getByText("Record step one")).toBeInTheDocument();
    expect(screen.getByText("Record step text.")).toBeInTheDocument();
    expect(screen.getByText("A record question?")).toBeInTheDocument();
    expect(screen.queryByText("Degumming")).not.toBeInTheDocument();
    expect(screen.queryByText("What products will the refinery produce?")).not.toBeInTheDocument();
    // Built-in sections stay.
    expect(screen.getByText("Processing & Value Addition")).toBeInTheDocument();
  });
});

describe("the slaughter house page", () => {
  it("shows its built-in content with no record", () => {
    renderWith(SlaughterHousePage, null);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/modern processing/i);
    expect(screen.getByText("Goats & Sheep")).toBeInTheDocument();
    expect(screen.getByText("Post-Mortem Inspection")).toBeInTheDocument();
    expect(screen.getByText("Time to Chill")).toBeInTheDocument();
    expect(screen.getByText("Is the facility halal-certified?")).toBeInTheDocument();
  });

  it("shows the record's hero, items, steps, stats and FAQs", () => {
    renderWith(SlaughterHousePage, record("slaughter-house"));

    expectRecordHero();
    expect(screen.getByText("Record item one")).toBeInTheDocument();
    expect(screen.getByText("Record step one")).toBeInTheDocument();
    expect(screen.getByText("7,777")).toBeInTheDocument();
    expect(screen.getByText("A record question?")).toBeInTheDocument();
    expect(screen.queryByText("Goats & Sheep")).not.toBeInTheDocument();
    expect(screen.queryByText("Post-Mortem Inspection")).not.toBeInTheDocument();
    expect(screen.queryByText("Time to Chill")).not.toBeInTheDocument();
    expect(screen.queryByText("Is the facility halal-certified?")).not.toBeInTheDocument();
    // The record item keeps its built-in counterpart's link.
    expect(screen.getByText("Record item one").closest("a")).toHaveAttribute("href", "/shop/all");
  });
});

describe("the soap and tissue factory page", () => {
  it("shows its built-in content with no record", () => {
    renderWith(SoapTissueFactoryPage, null);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/clean living/i);
    expect(screen.getAllByText("Kitchen Towels").length).toBeGreaterThan(0);
    expect(screen.getByText("Saponification (Soap)")).toBeInTheDocument();
    expect(screen.getByText("Local Jobs Created")).toBeInTheDocument();
  });

  it("shows the record's hero, products, steps and stats", () => {
    renderWith(SoapTissueFactoryPage, record("soap-tissue-factory"));

    expectRecordHero();
    expect(screen.getAllByText("Record item one").length).toBeGreaterThan(0);
    expect(screen.getByText("Record step one")).toBeInTheDocument();
    expect(screen.getByText("7,777")).toBeInTheDocument();
    expect(screen.queryByText("Kitchen Towels")).not.toBeInTheDocument();
    expect(screen.queryByText("Saponification (Soap)")).not.toBeInTheDocument();
    expect(screen.queryByText("Local Jobs Created")).not.toBeInTheDocument();
  });
});

describe("the water factory page", () => {
  it("shows its built-in content with no record", () => {
    renderWith(WaterFactoryPage, null);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/pure water/i);
    expect(screen.getByText(/raw water intake/i)).toBeInTheDocument();
    expect(screen.getByText("Premium bottled drinking water (various sizes)")).toBeInTheDocument();
  });

  it("shows the record's hero, steps and product names", () => {
    renderWith(WaterFactoryPage, record("water-factory"));

    expectRecordHero();
    expect(screen.getByText(/record step one/i)).toBeInTheDocument();
    expect(screen.getByText("Record item one")).toBeInTheDocument();
    expect(screen.queryByText(/raw water intake/i)).not.toBeInTheDocument();
    expect(screen.queryByText("Premium bottled drinking water (various sizes)")).not.toBeInTheDocument();
  });
});
