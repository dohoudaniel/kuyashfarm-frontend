import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import type { ShowcaseRecord, ShowcaseSummary } from "@kuyash/api/showcase";

/**
 * Project pages: one route, `app/projects/[slug]/page.tsx` (SP-3, spec 12).
 *
 * It replaced the four hand-built page folders. What those pages' tests
 * checked still holds, now against the template: with no record a page shows
 * its built-in content; a published record wins field by field (hero words,
 * steps, FAQs, stats, items) and the built-in fills the rest. A slug is served
 * when it is built in or has a published project record; anything else is a
 * 404. Every address keeps its metadata, canonical and share card.
 */

const fetchShowcaseRecord = vi.fn<(slug: string) => Promise<ShowcaseRecord | null>>();
const fetchShowcaseList = vi.fn<() => Promise<ShowcaseSummary[]>>();
vi.mock("@kuyash/api/showcase", () => ({
  fetchShowcaseRecord: (slug: string) => fetchShowcaseRecord(slug),
  fetchShowcaseList: () => fetchShowcaseList(),
}));

class NotFound extends Error {}
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  notFound: () => {
    throw new NotFound("404");
  },
}));

vi.mock("@kuyash/api/catalogue", () => ({
  fetchProductsPublic: async () => ({ results: [], pages: 1 }),
  fetchCategoriesPublic: async () => [],
}));
vi.mock("@kuyash/api/academy", () => ({ fetchClassesPublic: async () => [] }));
vi.mock("@/lib/api/blog", () => ({ fetchPosts: async () => ({ posts: [], live: false }) }));

process.env.SITE_PHOTOS_SOURCE = "builtin";

const route = await import("@/app/projects/[slug]/page");
const sitemap = (await import("@/app/sitemap")).default;
const { SITE_URL } = await import("@/lib/site");

const BUILT_IN = ["palm-oil-refinery", "water-factory", "soap-tissue-factory", "slaughter-house"];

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

const params = (slug: string) => ({ params: Promise.resolve({ slug }) });

async function renderPage(slug: string) {
  return render(await route.default(params(slug)));
}

beforeEach(() => {
  fetchShowcaseRecord.mockReset();
  fetchShowcaseRecord.mockResolvedValue(null);
  fetchShowcaseList.mockReset();
  fetchShowcaseList.mockResolvedValue([]);
});

describe("the project route", () => {
  it("pre-renders the built-in slugs and renders others on request", async () => {
    expect(await route.generateStaticParams()).toEqual(BUILT_IN.map((slug) => ({ slug })));
    // Unset means true: a newly published record renders on request.
    expect((route as { dynamicParams?: boolean }).dynamicParams).not.toBe(false);
  });

  it.each(BUILT_IN)("renders %s from its built-in content with no record", async (slug) => {
    await renderPage(slug);

    expect(fetchShowcaseRecord).toHaveBeenCalledWith(slug);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "The plan" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Questions" })).toBeInTheDocument();
  });

  it("shows each page's own built-in text", async () => {
    await renderPage("palm-oil-refinery");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Palm oil refinery");
    expect(screen.getByText("Degumming and bleaching")).toBeInTheDocument();
    expect(screen.getByText("What will the refinery produce?")).toBeInTheDocument();
  });

  it("lets a record win field by field and keeps the built-in rest", async () => {
    fetchShowcaseRecord.mockResolvedValue(record("slaughter-house"));
    await renderPage("slaughter-house");

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("A record title");
    expect(screen.getByText("A record summary.")).toBeInTheDocument();
    expect(screen.getByText("Record step one")).toBeInTheDocument();
    expect(screen.getByText("Record step text.")).toBeInTheDocument();
    expect(screen.getByText("A record question?")).toBeInTheDocument();
    expect(screen.getByText("7,777")).toBeInTheDocument();
    expect(screen.getByText("Record item one")).toBeInTheDocument();
    expect(screen.queryByText("Inspection on arrival")).not.toBeInTheDocument();
    expect(screen.queryByText("Will slaughter be halal?")).not.toBeInTheDocument();
    // Blocks the record has no place for stay built in, and so does the status.
    expect(screen.getByRole("heading", { name: "What it is" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Why it matters" })).toBeInTheDocument();
    expect(screen.getByText("Design")).toBeInTheDocument();
  });

  it("keeps the built-in block a record leaves empty", async () => {
    fetchShowcaseRecord.mockResolvedValue(record("water-factory", { steps: [], faqs: [] }));
    await renderPage("water-factory");

    expect(screen.getByText("Reverse osmosis and ultraviolet light remove dissolved salts and kill germs.")).toBeInTheDocument();
    expect(screen.getByText("What will it sell?")).toBeInTheDocument();
  });

  it("renders a published project record with a new slug", async () => {
    fetchShowcaseRecord.mockResolvedValue(record("honey-house", { title: "Honey house" }));
    await renderPage("honey-house");

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Honey house");
  });

  it("answers 404 for an unknown slug, and for a service record's slug", async () => {
    await expect(route.default(params("honey-house"))).rejects.toBeInstanceOf(NotFound);

    fetchShowcaseRecord.mockResolvedValue(record("poultry", { kind: "SERVICE" }));
    await expect(route.default(params("poultry"))).rejects.toBeInstanceOf(NotFound);
  });
});

describe("project metadata", () => {
  it.each([
    ["palm-oil-refinery", "Palm Oil Refinery", "projects.palm-oil-refinery.share-card"],
    ["water-factory", "Water Factory", "projects.water-factory.share-card"],
    ["soap-tissue-factory", "Soap & Tissue Factory", "projects.soap-tissue.share-card"],
    ["slaughter-house", "Slaughterhouse & Meat Processing", "projects.slaughter-house.share-card"],
  ])("%s keeps its title, canonical and share card", async (slug, title) => {
    const meta = await route.generateMetadata(params(slug));

    expect(meta.title).toBe(title);
    expect(meta.description).toBeTruthy();
    expect(meta.alternates?.canonical).toBe(`${SITE_URL}/projects/${slug}`);
    const og = meta.openGraph as { title: string; url: string; images: { url: string; width: number; height: number; alt: string }[] };
    expect(og.title).toBe(`${title} | Kuyash Integrated Farm`);
    expect(og.url).toBe(`${SITE_URL}/projects/${slug}`);
    expect(og.images[0]).toMatchObject({ width: 1200, height: 630 });
    expect(og.images[0]!.url).toMatch(/^\/images\/stock\//);
    expect(og.images[0]!.alt).not.toBe("");
  });

  it("names a new record's page from the record", async () => {
    fetchShowcaseRecord.mockResolvedValue(record("honey-house", { title: "Honey house", summary: "Honey from our hives." }));
    const meta = await route.generateMetadata(params("honey-house"));

    expect(meta.title).toBe("Honey house");
    expect(meta.description).toBe("Honey from our hives.");
    expect(meta.alternates?.canonical).toBe(`${SITE_URL}/projects/honey-house`);
  });
});

describe("the sitemap", () => {
  it("lists /projects, the built-in project pages and published project records", async () => {
    fetchShowcaseList.mockResolvedValue([
      { ...record("honey-house") },
      { ...record("water-factory") },
      { ...record("poultry"), kind: "SERVICE" },
    ]);
    const urls = (await sitemap()).map((entry) => entry.url);
    const projects = urls.filter((url) => url.includes("/projects"));

    expect(projects).toEqual([
      `${SITE_URL}/projects`,
      ...BUILT_IN.map((slug) => `${SITE_URL}/projects/${slug}`),
      `${SITE_URL}/projects/honey-house`,
    ]);
  });

  it("still lists the built-in project pages when the API is down", async () => {
    fetchShowcaseList.mockRejectedValue(new Error("down"));
    const urls = (await sitemap()).map((entry) => entry.url);

    expect(urls).toContain(`${SITE_URL}/projects/water-factory`);
  });
});

describe("links to the projects", () => {
  it("never point at the old /#projects anchor", () => {
    const root = process.cwd();
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const full = join(dir, name);
        if (statSync(full).isDirectory()) return walk(full);
        return /\.(ts|tsx)$/.test(name) ? [full] : [];
      });
    const offenders = ["app", "components", "lib", "../../packages/api", "../../packages/auth", "../../packages/theme", "../../packages/ui", "../../packages/site-kit", "../../packages/backoffice"]
      .flatMap((dir) => walk(join(root, dir)))
      .map((file) => relative(root, file).replaceAll("\\", "/"))
      .filter((file) => readFileSync(join(root, file), "utf8").includes("/#projects"));

    expect(offenders).toEqual([]);
  });

  it("About sends its projects button to What we are building (SP-9)", () => {
    const about = readFileSync(join(process.cwd(), "app/about/AboutClient.tsx"), "utf8");
    expect(about).toMatch(/href="\/projects"[\s\S]{0,300}See what we are building/);
  });
});
