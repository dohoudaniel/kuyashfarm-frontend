import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

import type { ShowcaseRecord } from "@kuyash/api/showcase";
import type { Product } from "@kuyash/api/types";

/**
 * `/services/[slug]` (Phase 7 step 4, SP-3; spec 12): one route for every
 * division. The built-in pages have a design each since 25 December 2026; what
 * is particular to them is in `service-designs.test.tsx`. Built-in slugs are pre-rendered; a published service record with
 * a new slug renders; anything else is a 404. Each built-in page keeps the
 * metadata, canonical and share image it had as its own folder.
 */

const fetchShowcaseRecord = vi.fn();
const fetchCategoriesPublic = vi.fn();
const fetchProductsPublic = vi.fn();

vi.mock("@kuyash/api/showcase", () => ({ fetchShowcaseRecord: (s: string) => fetchShowcaseRecord(s) }));
vi.mock("@kuyash/api/catalogue", () => ({
  fetchCategoriesPublic: () => fetchCategoriesPublic(),
  fetchProductsPublic: (f: unknown) => fetchProductsPublic(f),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/services/poultry",
}));

// No API in unit tests: share cards resolve to their built-in files.
vi.stubEnv("SITE_PHOTOS_SOURCE", "builtin");
// jsdom has none; the built-in pages' scroll reveals ask for one.
vi.stubGlobal(
  "IntersectionObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const route = await import("@/app/services/[slug]/page");
const { opensOnDarkHero } = await import("@/components/layout/Navbar");
const { BUILT_IN_SERVICES } = await import("@kuyash/site-kit/lib/showcase");

const SITE = "https://kuyashfarm.com";
const SLUGS = BUILT_IN_SERVICES.map((s) => s.href.split("/").pop()!);

function record(overrides: Partial<ShowcaseRecord> = {}): ShowcaseRecord {
  return {
    kind: "SERVICE",
    slug: "honey",
    title: "Honey",
    summary: "Raw honey from our hives.",
    hero_image: null,
    show_in_nav: true,
    sort_order: 7,
    project_status: "",
    project_target: "",
    shop_category: null,
    hero_video_url: "",
    stats: [],
    steps: [{ title: "Keep the hives", text: "We keep bees." }],
    items: [{ name: "Raw honey", text: "In jars.", image: null }],
    faqs: [{ question: "Is it raw?", answer: "Yes." }],
    updated_at: "2026-12-08T10:00:00Z",
    ...overrides,
  };
}

function product(i: number, overrides: Partial<Product> = {}): Product {
  return {
    id: `p${i}`,
    sku: `S${i}`,
    name: `Product ${i}`,
    slug: `product-${i}`,
    category: "c",
    category_name: "Vegetables",
    category_slug: "vegetables",
    description: "",
    unit: "kg",
    base_price: "1000.00",
    unit_price: "1000.00",
    primary_image: null,
    available_stock: 5,
    stock_status: "IN_STOCK",
    has_bulk_pricing: false,
    ...overrides,
  } as Product;
}

const params = (slug: string) => ({ params: Promise.resolve({ slug }) });

async function renderRoute(slug: string) {
  return render(await route.default(params(slug)));
}

beforeEach(() => {
  vi.clearAllMocks();
  fetchShowcaseRecord.mockResolvedValue(null);
  fetchCategoriesPublic.mockResolvedValue([
    { slug: "vegetables", name: "Vegetables" },
    { slug: "poultry", name: "Poultry" },
    { slug: "fishery", name: "Fishery" },
    { slug: "dairy", name: "Dairy" },
  ]);
  fetchProductsPublic.mockResolvedValue({ results: [product(1)], count: 1, page: 1, pages: 1, next: null, previous: null });
});

describe("which slugs are served", () => {
  it("pre-renders the seven built-in slugs", () => {
    expect(route.generateStaticParams().map((p) => p.slug).sort()).toEqual([...SLUGS].sort());
  });

  it.each(SLUGS)("renders the built-in %s page with one main and one h1", async (slug) => {
    const { container } = await renderRoute(slug);

    expect(container.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    // A way back to the services, except on groundnut oil, whose design has none.
    const back = screen.queryByRole("navigation", { name: "Breadcrumb" });
    if (slug === "groundnut-oil-production") expect(back).not.toBeInTheDocument();
    else expect(within(back!).getByRole("link", { name: "All Services" })).toHaveAttribute("href", "/#services");
  });

  it("answers 404 for an unknown slug", async () => {
    await expect(route.default(params("not-a-service"))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(fetchShowcaseRecord).toHaveBeenCalledWith("not-a-service");
  });

  it("answers 404 for a slug no one could have typed, without asking the API", async () => {
    await expect(route.default(params("Poultry%2F..%2F"))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(fetchShowcaseRecord).not.toHaveBeenCalled();
  });

  it("answers 404 for a project's record under /services", async () => {
    fetchShowcaseRecord.mockResolvedValue(record({ kind: "PROJECT", slug: "water-factory" }));
    await expect(route.default(params("water-factory"))).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("renders a published record with a new slug", async () => {
    fetchShowcaseRecord.mockResolvedValue(record());
    await renderRoute("honey");

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Honey");
    expect(screen.getByText("Raw honey")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Enquire" })[0]).toHaveAttribute("href", "/contact");
  });
});

describe("what we produce", () => {
  it("lists in-stock products from the built-in category, named by the shop", async () => {
    await renderRoute("crop-vegetable-production");

    expect(fetchProductsPublic).toHaveBeenCalledWith(expect.objectContaining({ category: "vegetables", in_stock: true }));
    const block = screen.getByRole("region", { name: "In the shop now" });
    expect(within(block).getByText("Product 1")).toBeInTheDocument();
    expect(within(block).getByRole("link", { name: "Shop vegetables" })).toHaveAttribute("href", "/shop/vegetables");
  });

  it("uses the record's category over the built-in default", async () => {
    fetchShowcaseRecord.mockResolvedValue(record({ slug: "livestock", shop_category: { slug: "meat", name: "Meat" } }));
    await renderRoute("livestock");

    expect(fetchProductsPublic).toHaveBeenCalledWith(expect.objectContaining({ category: "meat" }));
    expect(screen.getAllByRole("link", { name: "Shop meat" })[0]).toHaveAttribute("href", "/shop/meat");
  });

  it("offers an enquiry when the shop does not have the default category", async () => {
    fetchCategoriesPublic.mockResolvedValue([]);
    await renderRoute("poultry");

    expect(fetchProductsPublic).not.toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: /^shop /i })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Broiler Chicken" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Enquire" })[0]).toHaveAttribute("href", "/contact");
  });

  it("offers an enquiry for a division with no category", async () => {
    await renderRoute("paper-crate-manufacturing");

    expect(fetchProductsPublic).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Standard Egg Trays" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request a Bulk Quote" })).toHaveAttribute("href", "/contact");
  });

  it("still renders the built-in page when the API is down", async () => {
    fetchShowcaseRecord.mockResolvedValue(null);
    fetchCategoriesPublic.mockRejectedValue(new Error("ECONNREFUSED"));
    await renderRoute("fish-farming");

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Raised in Clean Water.");
  });
});

describe("metadata", () => {
  it.each(SLUGS)("%s keeps its canonical, title and description", async (slug) => {
    const metadata = await route.generateMetadata(params(slug));

    expect(metadata.alternates?.canonical).toBe(`${SITE}/services/${slug}`);
    expect(metadata.title).toBeTruthy();
    expect(metadata.description).toBeTruthy();
    expect(JSON.stringify(metadata)).not.toMatch(/premium/i);
  });

  it("keeps each page's title as it was", async () => {
    const titles: Record<string, string> = {};
    for (const slug of SLUGS) titles[slug] = (await route.generateMetadata(params(slug))).title as string;
    expect(titles).toEqual({
      "crop-vegetable-production": "Crop Production",
      "fish-farming": "Fish Farming",
      livestock: "Livestock",
      poultry: "Poultry Farming",
      "palm-oil-production": "Palm Oil Production",
      "groundnut-oil-production": "Groundnut Oil Production",
      "paper-crate-manufacturing": "Paper Crate Manufacturing",
    });
  });

  it("keeps the share cards of groundnut oil and livestock", async () => {
    for (const [slug, width] of [["groundnut-oil-production", 1200], ["livestock", 1920]] as const) {
      const images = (await route.generateMetadata(params(slug))).openGraph?.images as { url: string; width: number }[];
      expect(images[0]!.url).toMatch(/^\/images\//);
      expect(images[0]!.width).toBe(width);
    }
  });

  it("describes a record with a new slug from the record", async () => {
    fetchShowcaseRecord.mockResolvedValue(record({ hero_image: "https://cdn.example/honey.webp" }));
    const metadata = await route.generateMetadata(params("honey"));

    expect(metadata.title).toBe("Honey");
    expect(metadata.description).toBe("Raw honey from our hives.");
    expect(metadata.alternates?.canonical).toBe(`${SITE}/services/honey`);
    expect(metadata.openGraph?.images).toEqual(["https://cdn.example/honey.webp"]);
  });
});

describe("the header over a service page", () => {
  it("is transparent over the built-in pages' dark heroes, groundnut oil excepted", () => {
    for (const slug of SLUGS) {
      expect(opensOnDarkHero(`/services/${slug}`), slug).toBe(slug !== "groundnut-oil-production");
    }
  });

  it("is solid on a record's page with a new slug, whose hero may have no photograph", () => {
    expect(opensOnDarkHero("/services/honey")).toBe(false);
  });
});
