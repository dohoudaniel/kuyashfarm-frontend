import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { ShowcaseRecord, ShowcaseSummary } from "@kuyash/api/showcase";

/**
 * The project template and the `/projects` index (SP-6, spec 12).
 *
 * One template for every project: hero with its status and target, what it
 * is, the plan, why it matters, questions, and "Talk to us about this
 * project". Product links appear only once a project is open; until then the
 * page describes a plan.
 */

const fetchShowcaseList = vi.fn<() => Promise<ShowcaseSummary[]>>();
vi.mock("@kuyash/api/showcase", () => ({
  fetchShowcaseList: () => fetchShowcaseList(),
  fetchShowcaseRecord: vi.fn(async () => null),
}));

const { ProjectTemplate } = await import("@kuyash/site-kit/projects/ProjectTemplate");
const { projectView } = await import("@kuyash/site-kit/projects/content");
const ProjectsIndex = (await import("@/app/projects/page")).default;
const { metadata: indexMetadata } = await import("@/app/projects/page");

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
    stats: [],
    steps: [],
    items: [],
    faqs: [],
    updated_at: "2026-12-07T10:00:00Z",
    ...overrides,
  };
}

function renderProject(slug: string, value: ShowcaseRecord | null = null) {
  const view = projectView(slug, value);
  if (!view) throw new Error(`no view for ${slug}`);
  return render(<ProjectTemplate view={view} />);
}

beforeEach(() => {
  fetchShowcaseList.mockReset();
  fetchShowcaseList.mockResolvedValue([]);
});

describe("a project page", () => {
  it("has one main and one h1, the hero first", () => {
    const { container } = renderProject("water-factory");

    expect(container.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Water factory");
  });

  it("shades the top of the hero photo, so the transparent header reads over a pale photo (D-03)", () => {
    const { container } = renderProject("soap-tissue-factory");
    const hero = container.querySelector("main > section")!;
    const shade = hero.querySelector('[data-hero-shade="top"]');
    expect(shade).not.toBeNull();
    expect(shade).toHaveAttribute("aria-hidden");
    expect(shade!.className).toMatch(/\btop-0\b/);
    expect(shade!.className).toMatch(/from-dark\/70/);
  });

  it("shows its blocks in order", () => {
    renderProject("palm-oil-refinery");

    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual([
      "What it is",
      "The plan",
      "Why it matters",
      "Questions",
      "Talk to us about this project",
    ]);
  });

  it("shows the built-in status pill and no target by default", () => {
    renderProject("water-factory");
    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;

    expect(within(hero).getByText("Building")).toBeInTheDocument();
    expect(within(hero).queryByText(/target/i)).not.toBeInTheDocument();
  });

  it("shows the record's status and target over the built-in ones", () => {
    renderProject("water-factory", record("water-factory", { project_status: "DESIGN", project_target: "Late 2027" }));
    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;

    expect(within(hero).getByText("Design")).toBeInTheDocument();
    expect(within(hero).queryByText("Building")).not.toBeInTheDocument();
    expect(within(hero).getByText("Target: Late 2027")).toBeInTheDocument();
  });

  it("breadcrumbs back to the index", () => {
    renderProject("slaughter-house");
    const trail = screen.getByRole("navigation", { name: "Breadcrumb" });

    expect(within(trail).getByRole("link", { name: "What we are building" })).toHaveAttribute("href", "/projects");
    expect(within(trail).getByText("Slaughter house")).toHaveAttribute("aria-current", "page");
  });

  it("opens and closes each question", async () => {
    renderProject("slaughter-house");
    const question = screen.getByRole("button", { name: "Will slaughter be halal?" });

    expect(question).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(/under halal rites\.$/)).not.toBeVisible();
    await userEvent.click(question);
    expect(question).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/slaughtered under halal rites/)).toBeVisible();
  });

  it("asks people to talk to us, through the contact form", () => {
    renderProject("soap-tissue-factory");

    expect(screen.getByRole("link", { name: "Send us a message" })).toHaveAttribute("href", "/contact");
  });

  it.each(["PLANNING", "DESIGN", "BUILDING"] as const)("links to no product while %s", (status) => {
    const { container } = renderProject(
      "soap-tissue-factory",
      record("soap-tissue-factory", {
        project_status: status,
        items: [{ name: "Toilet tissue", text: "Soft rolls.", image: null }],
      }),
    );

    expect(screen.getByText("Toilet tissue")).toBeInTheDocument();
    expect(container.querySelector('a[href^="/shop"], a[href="/categories"]')).toBeNull();
  });

  it("links to the shop once open", () => {
    renderProject("soap-tissue-factory", record("soap-tissue-factory", { project_status: "OPEN" }));

    expect(screen.getByText("Open")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Visit the shop" })).toHaveAttribute("href", "/categories");
  });

  it("shows only the record's stats, and none built in", () => {
    renderProject("slaughter-house");
    expect(screen.queryByRole("region", { name: "In figures" })).not.toBeInTheDocument();

    renderProject("slaughter-house", record("slaughter-house", { stats: [{ label: "Cold rooms", value: "Two" }] }));
    expect(within(screen.getByRole("region", { name: "In figures" })).getByText("Two")).toBeInTheDocument();
  });

  it("renders a published record that has no built-in page", () => {
    renderProject("honey-house", record("honey-house", { title: "Honey house", project_status: "PLANNING", steps: [{ title: "Hives", text: "We set out hives." }] }));

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Honey house");
    expect(screen.getByText("Hives")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "What it is" })).not.toBeInTheDocument();
  });

  it("has no page for an unknown slug without a record", () => {
    expect(projectView("honey-house", null)).toBeNull();
  });
});

describe("/projects", () => {
  it("is titled and has a canonical address", () => {
    expect(indexMetadata.title).toBe("What we are building");
    expect(indexMetadata.alternates?.canonical).toMatch(/\/projects$/);
  });

  it("lists every built-in project as one link each, with its status, under one h1", async () => {
    const { container } = render(await ProjectsIndex());

    expect(container.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("What we are building");
    const cards = screen.getAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("/projects/"));
    expect(cards.map((a) => a.getAttribute("href"))).toEqual([
      "/projects/palm-oil-refinery",
      "/projects/water-factory",
      "/projects/soap-tissue-factory",
      "/projects/slaughter-house",
    ]);
    expect(within(cards[1]!).getByText("Water factory")).toBeInTheDocument();
    expect(within(cards[1]!).getByText("Building")).toBeInTheDocument();
  });

  it("merges published records: renamed, re-statused, moved, and new ones added", async () => {
    fetchShowcaseList.mockResolvedValue([
      { ...record("water-factory"), title: "Bottled water", project_status: "OPEN", project_target: "Now selling", sort_order: 9 },
      { ...record("honey-house"), title: "Honey house", project_status: "PLANNING", sort_order: 1 },
      { ...record("poultry"), kind: "SERVICE", title: "Not a project" },
    ]);
    render(await ProjectsIndex());

    const cards = screen.getAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("/projects/"));
    expect(cards.map((a) => a.getAttribute("href"))).toEqual([
      "/projects/palm-oil-refinery",
      "/projects/honey-house",
      "/projects/soap-tissue-factory",
      "/projects/slaughter-house",
      "/projects/water-factory",
    ]);
    const water = cards[4]!;
    expect(within(water).getByText("Bottled water")).toBeInTheDocument();
    expect(within(water).getByText("Open")).toBeInTheDocument();
    expect(within(water).getByText("Target: Now selling")).toBeInTheDocument();
    expect(screen.queryByText("Not a project")).not.toBeInTheDocument();
  });
});
