import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { ShowcaseRecord } from "@kuyash/api/showcase";
import type { Product, StoreConfig } from "@kuyash/api/types";

/**
 * The seven built-in service pages each have their own design (owner,
 * 25 December 2026, replacing "one template for every division" for these
 * seven). The record rule is unchanged: whatever a published record fills
 * replaces the built-in text, inside the page's own layout. Products come only
 * from the shop. A service under a new slug keeps the shared template.
 */

const fetchShowcaseRecord = vi.fn();
const fetchCategoriesPublic = vi.fn();
const fetchProductsPublic = vi.fn();
const listProducts = vi.fn();

vi.mock("@kuyash/api/showcase", () => ({ fetchShowcaseRecord: (s: string) => fetchShowcaseRecord(s) }));
vi.mock("@kuyash/api/catalogue", () => ({
  fetchCategoriesPublic: () => fetchCategoriesPublic(),
  fetchProductsPublic: (f: unknown) => fetchProductsPublic(f),
  listProducts: (f: unknown) => listProducts(f),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/services/poultry",
}));
vi.stubEnv("SITE_PHOTOS_SOURCE", "builtin");
// jsdom has none; the designs' scroll reveals ask for one.
vi.stubGlobal(
  "IntersectionObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const route = await import("@/app/services/[slug]/page");
const { ServicePreview } = await import("@kuyash/site-kit/showcase/service/ServicePreview");
const { StoreConfigProvider } = await import("@kuyash/site-kit/contact/StoreConfigContext");
const { DESIGNED_SLUGS } = await import("@kuyash/site-kit/data/service-pages");
const { BUILT_IN_SERVICE_PAGES } = await import("@kuyash/site-kit/data/services-builtin");

/** The h1 and a line only that page has. */
const PAGES: Record<(typeof DESIGNED_SLUGS)[number], { h1: string; own: string }> = {
  "crop-vegetable-production": { h1: "56 Hectares.Ten Crops. One System.", own: "10 Crops, One Integrated Farm" },
  "fish-farming": { h1: "Raised in Clean Water.Delivered Fresh.", own: "Two Species.One Standard of Quality." },
  livestock: { h1: "Pasture-Raised.Traceable from Herd to Table.", own: "Three Species.Nigerian Breeds, Every One." },
  poultry: { h1: "Raised Right.Delivered Fresh.", own: "BiosecurityIs a System,Not a Checklist." },
  "palm-oil-production": { h1: "Plantation to Mill.Zero Waste. Full Value.", own: "The Integrated Value Chain" },
  "groundnut-oil-production": { h1: "Groundnut Oil.Nothing Else.", own: "How We Guarantee Purity" },
  "paper-crate-manufacturing": {
    h1: "Protecting Every Egg.Packaging a Better Future.",
    own: "From Paper to Premium Egg Crates",
  },
};
const SLUGS = Object.keys(PAGES) as (keyof typeof PAGES)[];

function record(slug: string, overrides: Partial<ShowcaseRecord> = {}): ShowcaseRecord {
  return {
    kind: "SERVICE",
    slug,
    title: "A title from staff",
    summary: "A summary from staff. With a second sentence.",
    hero_image: "https://cdn.example/hero.webp",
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
    updated_at: "2026-12-25T10:00:00Z",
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
    category_name: "Poultry",
    category_slug: "poultry",
    description: "",
    unit: "kg",
    base_price: "1000.00",
    unit_price: "1234.00",
    primary_image: null,
    available_stock: 5,
    stock_status: "IN_STOCK",
    has_bulk_pricing: false,
    ...overrides,
  } as Product;
}

const page = (list: Product[]) => ({ results: list, count: list.length, page: 1, pages: 1, next: null, previous: null });

async function renderRoute(slug: string, config: Partial<StoreConfig> | null = null) {
  const node = await route.default({ params: Promise.resolve({ slug }) });
  return render(<StoreConfigProvider config={config as StoreConfig | null}>{node}</StoreConfigProvider>);
}

const h1 = () => screen.getByRole("heading", { level: 1 });

beforeEach(() => {
  vi.clearAllMocks();
  fetchShowcaseRecord.mockResolvedValue(null);
  fetchCategoriesPublic.mockResolvedValue([
    { slug: "vegetables", name: "Vegetables" },
    { slug: "poultry", name: "Poultry" },
    { slug: "fishery", name: "Fishery" },
    { slug: "dairy", name: "Dairy" },
  ]);
  fetchProductsPublic.mockResolvedValue(page([product(1)]));
  listProducts.mockResolvedValue(page([product(1)]));
});

describe("each built-in service has its own page", () => {
  it("covers exactly the built-in services", () => {
    expect([...DESIGNED_SLUGS].sort()).toEqual(BUILT_IN_SERVICE_PAGES.map((p) => p.slug).sort());
    expect([...SLUGS].sort()).toEqual([...DESIGNED_SLUGS].sort());
  });

  it.each(SLUGS)("%s says its own words, under one main and one h1", async (slug) => {
    const { container } = await renderRoute(slug);

    expect(h1().textContent).toBe(PAGES[slug].h1);
    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toContain(PAGES[slug].own);
    expect(container.querySelectorAll("main")).toHaveLength(1);
  });

  it("no two share a set of section headings", async () => {
    const seen = new Set<string>();
    for (const slug of SLUGS) {
      await renderRoute(slug);
      seen.add(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent).join("|"));
      cleanup();
    }
    expect(seen.size).toBe(SLUGS.length);
  });

  it.each(SLUGS)("%s keeps its heading levels in order", async (slug) => {
    await renderRoute(slug);
    let last = 0;
    for (const heading of screen.getAllByRole("heading")) {
      const level = Number(heading.tagName[1]);
      expect(level, heading.textContent!).toBeLessThanOrEqual(last + 1);
      last = level;
    }
  });

  it("a published service under a new slug uses the shared template", async () => {
    fetchShowcaseRecord.mockResolvedValue(record("honey", { title: "Honey" }));
    await renderRoute("honey");

    expect(h1()).toHaveTextContent("Honey");
    expect(screen.getByRole("heading", { name: "What we produce" })).toBeInTheDocument();
  });

  it("an unknown slug is still a 404", async () => {
    await expect(renderRoute("not-a-service")).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("a published record inside the page's own layout", () => {
  const FULL = {
    stats: [
      { label: "Staff label one", value: "11 tonnes" },
      { label: "Staff label two", value: "About a dozen" },
    ],
    steps: [
      { title: "Staff step one", text: "Staff step text one." },
      { title: "Staff step two", text: "Staff step text two." },
    ],
    items: [{ name: "Staff item", text: "Staff item text.", image: "https://cdn.example/item.webp" }],
    faqs: [{ question: "A staff question?", answer: "A staff answer." }],
  };

  it.each(SLUGS)("%s: the title, the whole summary and the hero picture replace the built-in ones", async (slug) => {
    fetchShowcaseRecord.mockResolvedValue(record(slug));
    const { container } = await renderRoute(slug);

    expect(h1().textContent).toBe("A title from staff");
    expect(screen.getByText("A summary from staff. With a second sentence.")).toBeInTheDocument();
    expect(container.innerHTML).toContain(encodeURIComponent("https://cdn.example/hero.webp"));
    // An empty block keeps the built-in section.
    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toContain(PAGES[slug].own);
  });

  it.each(SLUGS)("%s: figures, steps, items and questions replace the built-in ones", async (slug) => {
    fetchShowcaseRecord.mockResolvedValue(record(slug, FULL));
    const { container } = await renderRoute(slug);
    const text = container.textContent!;

    expect(text).toContain("11 tonnes");
    expect(text).toContain("Staff label one");
    expect(text).toContain("Staff step one");
    expect(text).toContain("Staff step text two.");
    expect(text).toContain("Staff item");
    expect(text).toContain("Staff item text.");
    expect(text).toContain("A staff question?");
    expect(text).toContain("A staff answer.");
  });

  it.each([
    ["crop-vegetable-production", ["56+", "24 hrs", "Soil Health & Land Preparation", "Cucumber", "10 Crops"]],
    ["fish-farming", ["10,000+Fish", "Fingerling Stocking", "African Catfish", "Two Species.", "24-week cycle"]],
    ["livestock", ["500+", "1,300+", "Breed Selection & Sourcing", "Four Products.", "Goat Meat"]],
    ["poultry", ["50,000+Bird", "Day-Old Chick Sourcing", "Table Eggs", "minimum order quantity"]],
    ["palm-oil-production", ["92%", "Land Preparation & Nursery", "Crude Palm Oil (CPO)", "Three products from one fruit"]],
    ["groundnut-oil-production", ["< 0.5%", "Cold-Press Extraction", "Retail / household", "Four steps"]],
    ["paper-crate-manufacturing", ["30-egg", "Pulping", "Stackable Trays"]],
  ])("%s: nothing built in is left in a block the record fills", async (slug, gone) => {
    fetchShowcaseRecord.mockResolvedValue(record(slug, FULL));
    const { container } = await renderRoute(slug);

    // The hero badge on the paper crate page has a built-in twin in its trust line, which is prose.
    const text = container.textContent!.replace("30-egg standard tray fit", "");
    for (const phrase of gone) expect(text, phrase).not.toContain(phrase);
  });

  it("offers the record's video", async () => {
    fetchShowcaseRecord.mockResolvedValue(record("poultry", { hero_video_url: "https://www.youtube.com/watch?v=x" }));
    await renderRoute("poultry");
    expect(screen.getByRole("link", { name: "Watch the video" })).toHaveAttribute("href", "https://www.youtube.com/watch?v=x");
  });
});

describe("products come only from the shop", () => {
  const SELLING = ["crop-vegetable-production", "fish-farming", "livestock", "poultry"];

  it.each(SELLING)("%s lists up to four in-stock products, each with Add, and links to the shelf", async (slug) => {
    fetchProductsPublic.mockResolvedValue(
      page([product(1), product(2, { available_stock: 0, stock_status: "OUT_OF_STOCK" }), product(3), product(4), product(5), product(6)]),
    );
    await renderRoute(slug);

    const shelf = screen.getByRole("region", { name: "In the shop now" });
    expect(within(shelf).getAllByRole("article")).toHaveLength(4);
    expect(within(shelf).queryByText("Product 2")).not.toBeInTheDocument();
    expect(within(shelf).getAllByRole("button", { name: /^Add Product \d to cart$/ })).toHaveLength(4);
    expect(within(shelf).getAllByText(/1,234/).length).toBeGreaterThan(0);
    const category = BUILT_IN_SERVICE_PAGES.find((p) => p.slug === slug)!.category!;
    expect(within(shelf).getByRole("link", { name: /^Shop / })).toHaveAttribute("href", `/shop/${category}`);
  });

  it("says so plainly when nothing is in stock", async () => {
    fetchProductsPublic.mockResolvedValue(page([]));
    await renderRoute("poultry");
    const shelf = screen.getByRole("region", { name: "In the shop now" });
    expect(within(shelf).getByText("Nothing from poultry is in stock right now.")).toBeInTheDocument();
    expect(within(shelf).getByRole("link", { name: "Shop poultry" })).toHaveAttribute("href", "/shop/poultry");
  });

  it.each(["palm-oil-production", "groundnut-oil-production", "paper-crate-manufacturing"])(
    "%s lists products only when a record gives it a category",
    async (slug) => {
      await renderRoute(slug);
      expect(screen.queryByRole("region", { name: "In the shop now" })).not.toBeInTheDocument();
      cleanup();

      fetchShowcaseRecord.mockResolvedValue(record(slug, { shop_category: { slug: "oils", name: "Oils" } }));
      await renderRoute(slug);
      const shelf = screen.getByRole("region", { name: "In the shop now" });
      expect(within(shelf).getByRole("link", { name: "Shop oils" })).toHaveAttribute("href", "/shop/oils");
    },
  );

  it.each(SELLING)("%s with the API down keeps its page and offers an enquiry", async (slug) => {
    fetchCategoriesPublic.mockRejectedValue(new Error("ECONNREFUSED"));
    const { container } = await renderRoute(slug);

    expect(h1().textContent).toBe(PAGES[slug as keyof typeof PAGES].h1);
    expect(container.querySelector('a[href^="/shop"]')).toBeNull();
    expect(screen.getAllByRole("link", { name: "Enquire" })[0]).toHaveAttribute("href", "/contact");
  });

  it("no design types a price", () => {
    const dir = join(process.cwd(), "../../packages/site-kit");
    for (const folder of ["showcase/service/designs", "data/service-pages"]) {
      for (const file of readdirSync(join(dir, folder))) {
        expect(readFileSync(join(dir, folder, file), "utf8"), file).not.toMatch(/₦|\bNGN\b|localStorage/);
      }
    }
  });
});

describe("keyboard and assistive technology", () => {
  it("fish species are tabs", async () => {
    const user = userEvent.setup();
    await renderRoute("fish-farming");
    const [catfish, tilapia] = within(screen.getByRole("tablist", { name: "What We Raise" })).getAllByRole("tab");
    expect(catfish).toHaveAttribute("aria-selected", "true");

    catfish!.focus();
    await user.keyboard("{ArrowRight}");
    expect(tilapia).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(screen.getByRole("tabpanel")).toHaveTextContent("lean, white flesh"));
  });

  it.each([
    ["fish-farming", /Pond & Tank Preparation/, /Fingerling Stocking/],
    ["livestock", /Breed Selection & Sourcing/, /Housing & Grazing Management/],
    ["palm-oil-production", /Land Preparation & Nursery/, /Plantation Management/],
  ])("%s's stages are buttons that say whether they are open", async (slug, first, second) => {
    const user = userEvent.setup();
    await renderRoute(slug);
    const [a, b] = [screen.getByRole("button", { name: first }), screen.getByRole("button", { name: second })];
    const panel = (button: HTMLElement) => document.getElementById(button.getAttribute("aria-controls")!)!;
    expect(a).toHaveAttribute("aria-expanded", "true");
    expect(panel(b)).toHaveAttribute("inert");

    await user.click(b);
    expect(a).toHaveAttribute("aria-expanded", "false");
    expect(b).toHaveAttribute("aria-expanded", "true");
    expect(panel(b)).not.toHaveAttribute("inert");
  });

  it("the crop explorer says which crop and family are chosen", async () => {
    const user = userEvent.setup();
    await renderRoute("crop-vegetable-production");
    await user.click(screen.getByRole("button", { name: "Fruits" }));
    expect(screen.getByRole("button", { name: "Fruits" })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getAllByRole("button", { name: /Banana/ })[0]!);
    await waitFor(() => expect(screen.getByRole("heading", { level: 3, name: "Banana" })).toBeInTheDocument());
  });
});

describe("what the pages must not claim or invent", () => {
  it("no fixed figure is shown as a live reading", async () => {
    for (const slug of SLUGS) {
      const { container } = await renderRoute(slug);
      expect(container.innerHTML, slug).not.toMatch(/animate-ping|animate-pulse/);
      expect(container.textContent, slug).not.toMatch(/Current Production Status|Monitored Parameters/);
      cleanup();
    }
  });

  it.each(["fish-farming", "livestock", "poultry"])("%s takes its phone and email from the settings", async (slug) => {
    await renderRoute(slug, { support_phone: "+234 1 234 5678", support_email: "desk@farm.example" });
    expect(screen.getByRole("link", { name: "+234 1 234 5678" })).toHaveAttribute("href", "tel:+23412345678");
    expect(screen.getByRole("link", { name: "desk@farm.example" })).toHaveAttribute("href", "mailto:desk@farm.example");
    cleanup();

    const { container } = await renderRoute(slug);
    expect(container.querySelector('a[href^="tel:"], a[href^="mailto:"]')).toBeNull();
  });
});

describe("the back office's preview", () => {
  it.each(SLUGS)("%s: draws the page the public sees", async (slug) => {
    const draft = record(slug, { hero_image: null, shop_category: { slug: "poultry", name: "Poultry" } });
    fetchShowcaseRecord.mockResolvedValue(draft);
    await renderRoute(slug);
    const published = screen.getByRole("main").textContent;
    cleanup();

    render(<ServicePreview record={draft} />);
    await screen.findByText("Product 1");
    expect(screen.getByRole("main").textContent).toBe(published);
  });
});
