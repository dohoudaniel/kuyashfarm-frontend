import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ComponentType } from "react";

import type { ShowcaseRecord } from "@/lib/api/showcase";

/**
 * The six other service pages read their published record (Phase 6, CMS-7),
 * as poultry does (tests/showcase.test.tsx): the record replaces the hero's
 * words and picture and whichever of stats, steps and items the page has;
 * the rest stays built-in, and so does the whole page with no record.
 */

const motionTags = new Map<string, (props: Record<string, unknown>) => unknown>();
vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: unknown }) => children,
  useInView: () => false,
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

const RECORD: ShowcaseRecord = {
  kind: "SERVICE",
  slug: "a-service",
  title: "A record title",
  summary: "A record summary.",
  hero_image: null,
  show_in_nav: true,
  sort_order: 0,
  project_status: "",
  project_target: "",
  shop_category: null,
  hero_video_url: "",
  stats: [{ label: "Record stat", value: "9,999" }],
  steps: [{ title: "Record step one", text: "Record step text." }],
  items: [{ name: "Record item", text: "Record item text.", image: null }],
  faqs: [],
  updated_at: "2026-12-07T10:00:00Z",
};

interface PageCase {
  name: string;
  load: () => Promise<{ default: ComponentType }>;
  /** Built-in text a record does not touch, shown with no record. */
  builtIn: string;
  /** Record blocks this page maps; texts each replaces. */
  stats?: string[];
  steps?: string[];
  items?: string[];
  /** Record text the page shows for its items (the item's name, at least). */
  itemTexts?: string[];
}

const PAGES: PageCase[] = [
  {
    name: "crop and vegetable production",
    load: () => import("@/app/services/crop-vegetable-production/page"),
    builtIn: "Soil Health & Land Preparation",
    stats: ["Hectares Under Cultivation"],
    steps: ["Soil Health & Land Preparation"],
    items: ["Fast-cycling cash crop with very high market demand."],
    itemTexts: ["Record item text."],
  },
  {
    name: "fish farming",
    load: () => import("@/app/services/fish-farming/page"),
    builtIn: "Pond & Tank Preparation",
    steps: ["Pond & Tank Preparation"],
  },
  {
    name: "groundnut oil production",
    load: () => import("@/app/services/groundnut-oil-production/page"),
    builtIn: "Cold-Press Extraction",
    stats: ["Cold-press mechanical"],
    steps: ["Cold-Press Extraction"],
  },
  {
    name: "livestock",
    load: () => import("@/app/services/livestock/page"),
    builtIn: "Breed Selection & Sourcing",
    stats: ["Meat & browser stock"],
    steps: ["Breed Selection & Sourcing"],
    items: ["Yankasa sheep"],
    itemTexts: ["Record item text."],
  },
  {
    name: "palm oil production",
    load: () => import("@/app/services/palm-oil-production/page"),
    builtIn: "Land Preparation & Nursery",
    stats: ["Oil Extraction Rate"],
    steps: ["Land Preparation & Nursery"],
    items: ["Crude Palm Oil (CPO)"],
    itemTexts: ["Record item text."],
  },
  {
    name: "paper crate manufacturing",
    load: () => import("@/app/services/paper-crate-manufacturing/page"),
    builtIn: "Pulping",
    steps: ["Pulping"],
    items: ["Stackable Trays"],
  },
];

describe.each(PAGES)("the $name page", (page) => {
  it("shows its built-in content with no record", async () => {
    const Page = (await page.load()).default;
    render(
      <ShowcaseProvider record={null}>
        <Page />
      </ShowcaseProvider>,
    );

    expect(screen.getAllByText(page.builtIn).length).toBeGreaterThan(0);
    expect(screen.queryByText("A record title")).not.toBeInTheDocument();
  });

  it("shows the record's hero and blocks in place of the built-in ones", async () => {
    const Page = (await page.load()).default;
    render(
      <ShowcaseProvider record={RECORD}>
        <Page />
      </ShowcaseProvider>,
    );

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("A record title");
    expect(screen.getByText("A record summary.")).toBeInTheDocument();
    if (page.stats) {
      expect(screen.getAllByText("9,999").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Record stat").length).toBeGreaterThan(0);
    }
    if (page.steps) expect(screen.getAllByText("Record step one").length).toBeGreaterThan(0);
    if (page.items) expect(screen.getAllByText("Record item").length).toBeGreaterThan(0);
    for (const text of page.itemTexts ?? []) {
      expect(screen.getAllByText(text).length).toBeGreaterThan(0);
    }
    for (const replaced of [...(page.stats ?? []), ...(page.steps ?? []), ...(page.items ?? [])]) {
      expect(screen.queryByText(replaced)).not.toBeInTheDocument();
    }
  });
});
