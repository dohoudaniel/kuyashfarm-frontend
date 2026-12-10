import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { ServiceTemplate } from "@kuyash/site-kit/showcase/service/ServiceTemplate";
import { serviceView } from "@kuyash/site-kit/showcase/service/view";
import type { ShowcaseRecord } from "@kuyash/api/showcase";
import { BUILT_IN_SERVICE_PAGES } from "@kuyash/site-kit/data/services-builtin";

/**
 * Every service page reads its published record (Phase 6, CMS-7), now
 * through the one template (Phase 7 step 4, SP-3/SP-4). Rewritten from the
 * seven per-page tests when the page files went; it still checks what they
 * did, for each of the seven divisions: with no record the built-in content
 * shows, and a record replaces the hero's words and the steps and items it
 * fills, field by field. Stats are the record's only (spec 12), so the
 * built-in stat each page used to show is gone rather than replaced.
 */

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

function renderService(slug: string, record: ShowcaseRecord | null) {
  const builtIn = BUILT_IN_SERVICE_PAGES.find((p) => p.slug === slug)!;
  // No category, so the items list shows: it is the block a record replaces.
  return render(<ServiceTemplate view={serviceView(slug, record && { ...record, slug }, builtIn, null)} products={[]} />);
}

describe.each(BUILT_IN_SERVICE_PAGES)("the $slug page", (page) => {
  it("shows its built-in content with no record", () => {
    renderService(page.slug, null);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(page.title);
    expect(screen.getByText(page.steps[0]!.title)).toBeInTheDocument();
    expect(screen.getByText(page.items[0]!.name)).toBeInTheDocument();
    expect(screen.getByText(page.faqs[0]!.question)).toBeInTheDocument();
    expect(screen.queryByText("A record title")).not.toBeInTheDocument();
  });

  it("shows the record's hero and blocks in place of the built-in ones", () => {
    renderService(page.slug, RECORD);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("A record title");
    expect(screen.getByText("A record summary.")).toBeInTheDocument();
    expect(screen.getByText("9,999")).toBeInTheDocument();
    expect(screen.getByText("Record stat")).toBeInTheDocument();
    expect(screen.getByText("Record step one")).toBeInTheDocument();
    expect(screen.getByText("Record item")).toBeInTheDocument();
    expect(screen.getByText("Record item text.")).toBeInTheDocument();
    expect(screen.queryByText(page.steps[0]!.title)).not.toBeInTheDocument();
    expect(screen.queryByText(page.items[0]!.name)).not.toBeInTheDocument();
    // The record has no FAQs: the built-in ones stay.
    expect(screen.getByText(page.faqs[0]!.question)).toBeInTheDocument();
  });

  it("keeps a built-in section the record leaves empty", () => {
    renderService(page.slug, { ...RECORD, steps: [] });

    expect(screen.getByText(page.steps[0]!.title)).toBeInTheDocument();
  });
});
