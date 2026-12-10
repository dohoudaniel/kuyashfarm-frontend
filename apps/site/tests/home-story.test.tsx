import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AcademyClass, Program } from "@kuyash/api/academy";
import type { Product, StoreConfig } from "@kuyash/api/types";

/**
 * The home page tells the farm's story again (spec 22, HS-1 to HS-10):
 * DESIGN's sections, in DESIGN's order and words, on the design system. Every
 * figure is the API's or one staff set under Admin › Settings; a figure that
 * is not set is left out, never typed in.
 */

const fetchProductsPublic = vi.fn();
const fetchShowcaseList = vi.fn();
const fetchClassesPublic = vi.fn();
const fetchProgramsPublic = vi.fn();
const storeConfig = vi.fn();

vi.mock("@kuyash/api/catalogue", () => ({ fetchProductsPublic: (...a: unknown[]) => fetchProductsPublic(...a) }));
vi.mock("@kuyash/api/showcase", () => ({ fetchShowcaseList: () => fetchShowcaseList() }));
vi.mock("@kuyash/api/academy", () => ({
  fetchClassesPublic: () => fetchClassesPublic(),
  fetchProgramsPublic: () => fetchProgramsPublic(),
}));
vi.mock("@kuyash/api/store-config", () => ({ storeConfig: () => storeConfig() }));

const { default: Home, generateMetadata } = await import("@/app/page");
const { servicesHeading } = await import("@/components/story/OurServices");
const { impactFigures } = await import("@/components/story/OurImpact");
const { academyPills } = await import("@/components/story/AcademyBand");
const { peopleSentence } = await import("@/components/story/OurPeople");
const { farmFacts } = await import("@/lib/facts");

const NOW = new Date("2026-12-10T09:00:00Z");

const FACTS = {
  farm_size_hectares: "56.00",
  area_in_use_hectares: "25.00",
  team_size: 65,
  screen_houses: 13,
  people_trained: 1200,
  certification: "NABTEB",
};

const NO_FACTS = {
  farm_size_hectares: null,
  area_in_use_hectares: null,
  team_size: null,
  screen_houses: null,
  people_trained: null,
  certification: "",
};

function config(farm_facts: StoreConfig["farm_facts"]): StoreConfig {
  return {
    currency: "NGN",
    free_shipping_threshold: "0.00",
    cod_enabled: false,
    guest_checkout_enabled: true,
    support_email: "",
    support_phone: "",
    address: "",
    opening_hours: "",
    registration_number: "",
    delivery_days: "",
    whatsapp_number: "",
    map_url: "",
    farm_facts,
  };
}

function product(i: number, overrides: Partial<Product> = {}): Product {
  return {
    id: `p${i}`,
    sku: `SKU${i}`,
    name: `Product ${i}`,
    slug: `product-${i}`,
    category: "c",
    category_name: "Vegetables",
    category_slug: "vegetables",
    description: "",
    unit: "kg",
    base_price: "1500.00",
    unit_price: "1500.00",
    primary_image: null,
    available_stock: 10,
    stock_status: "IN_STOCK",
    has_bulk_pricing: false,
    ...overrides,
  } as Product;
}

function cls(slug: string, date: string): AcademyClass {
  return {
    id: slug,
    title: `Class ${slug}`,
    slug,
    description: "",
    instructor_name: "",
    program_title: "",
    scheduled_date: date,
    duration: "",
    location: "",
    format: "IN_PERSON",
    level: "BEGINNER",
    price: "25000.00",
    total_seats: 20,
    image: "",
    seats_left: 12,
    is_full: false,
    is_open_for_registration: true,
  };
}

const PROGRAMME = { id: "1", title: "Fish farming", slug: "fish-farming" } as Program;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.stubEnv("SITE_PHOTOS_SOURCE", "builtin");
  fetchProductsPublic.mockResolvedValue({ results: [], count: 0 });
  fetchShowcaseList.mockResolvedValue([]);
  fetchClassesPublic.mockResolvedValue([]);
  fetchProgramsPublic.mockResolvedValue([]);
  storeConfig.mockResolvedValue(null);
  // jsdom has no IntersectionObserver; the sections' entrance uses one.
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    },
  );
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  return () => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  };
});

async function renderHome() {
  return render(await Home());
}

function region(name: string | RegExp): HTMLElement {
  return screen.getByRole("region", { name });
}

describe("the home page's story (spec 22)", () => {
  it("tells it in DESIGN's order, under one h1", async () => {
    await renderHome();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const h2s = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent?.trim());
    expect(h2s).toEqual([
      "Every farm has a beginning.",
      // With nothing published, the seven built-in divisions are counted.
      "Seven businesses. One integrated farm.",
      "Fresh from the farm. Delivered to your door.",
      "The people behind our harvest.",
      "An integrated farming system",
      "Learn to farm. Build a business.",
      "The farm, by the numbers.",
      "Come see what we are growing.",
    ]);
  });

  it("anchors the hero's Our story button and the services section", async () => {
    await renderHome();
    expect(screen.getByRole("link", { name: "Our story" })).toHaveAttribute("href", "#our-beginning");
    expect(document.getElementById("our-beginning")).toBe(region("Every farm has a beginning."));
    expect(document.getElementById("services")).not.toBeNull();
  });

  it("sends Explore products and the products section to the market", async () => {
    fetchProductsPublic.mockResolvedValue({ results: [product(1), product(2)], count: 2 });
    await renderHome();
    expect(screen.getByRole("link", { name: "Explore products" })).toHaveAttribute("href", "/market");
    const farm = within(region("Fresh from the farm. Delivered to your door."));
    expect(farm.getByRole("link", { name: "Shop all products" })).toHaveAttribute("href", "/market");
    expect(farm.getByRole("link", { name: /Product 1/ })).toHaveAttribute("href", expect.stringContaining("product-1"));
  });

  it("shows no product out of stock and says so when there are none", async () => {
    fetchProductsPublic.mockResolvedValue({ results: [product(1, { available_stock: 0 })], count: 1 });
    await renderHome();
    const farm = within(region("Fresh from the farm. Delivered to your door."));
    expect(farm.queryByRole("link", { name: /Product 1/ })).not.toBeInTheDocument();
    expect(farm.getByText("Nothing is in stock right now.")).toBeInTheDocument();
  });

  it("asks the API for products in stock only, four at most", async () => {
    await renderHome();
    expect(fetchProductsPublic).toHaveBeenCalledWith({ in_stock: true, page_size: 4 });
  });

  it("still renders every section when the API is down", async () => {
    fetchProductsPublic.mockRejectedValue(new Error("down"));
    fetchClassesPublic.mockRejectedValue(new Error("down"));
    fetchProgramsPublic.mockRejectedValue(new Error("down"));
    await renderHome();
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(region("Learn to farm. Build a business.")).toBeInTheDocument();
  });
});

describe("the figures", () => {
  it("are the ones staff set, in the impact list", async () => {
    storeConfig.mockResolvedValue(config(FACTS));
    await renderHome();
    const impact = within(region("The farm, by the numbers."));
    const terms = impact.getAllByRole("term").map((t) => t.textContent);
    const values = impact.getAllByRole("definition").map((d) => d.textContent);
    expect(values).toEqual(["56", "25", "65", "13", "7"]);
    expect(terms).toEqual([
      "hectaresFarm site",
      "hectaresCurrently operational",
      "peopleOn our team",
      "screen housesGreenhouse units",
      "divisionsIntegrated operations",
    ]);
  });

  it("leave out what is not set, and nothing at all with nothing set", () => {
    expect(impactFigures(farmFacts(NO_FACTS), 0)).toEqual([]);
    expect(impactFigures(farmFacts({ ...NO_FACTS, team_size: 65 }), 0)).toEqual([
      { value: "65", unit: "people", label: "On our team" },
    ]);
  });

  it("count the divisions for the services heading", () => {
    expect(servicesHeading(7)).toBe("Seven businesses. One integrated farm.");
    expect(servicesHeading(1)).toBe("One integrated farm.");
    expect(servicesHeading(0)).toBe("One integrated farm.");
  });

  it("put the team size in the people sentence, or none", () => {
    expect(peopleSentence(farmFacts(FACTS))).toContain("65 dedicated people show up for the land");
    expect(peopleSentence(farmFacts(NO_FACTS))).toContain("our team shows up for the land");
  });

  it("give the academy's pills from the API and the settings", () => {
    expect(academyPills(farmFacts(FACTS), 8)).toEqual(["8 programmes", "1,200 people trained", "NABTEB certified"]);
    expect(academyPills(farmFacts(NO_FACTS), 0)).toEqual([]);
  });

  it("are never typed into the story's components", () => {
    const dir = join(process.cwd(), "components", "story");
    for (const file of readdirSync(dir)) {
      // Comments may say what DESIGN typed; the code may not type it.
      const source = readFileSync(join(dir, file), "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      expect(source, file).not.toMatch(/\b(56|65|1,?200)\b|\bNABTEB\b|six divisions|seven divisions/i);
    }
  });
});

describe("the academy band", () => {
  it("links the next class that can be booked, and only then", async () => {
    fetchClassesPublic.mockResolvedValue([cls("past", "2026-11-01T09:00:00Z"), cls("soil-basics", "2027-01-15T09:00:00Z")]);
    fetchProgramsPublic.mockResolvedValue([PROGRAMME]);
    await renderHome();
    const band = within(region("Learn to farm. Build a business."));
    expect(band.getByRole("link", { name: /Next intake open/ })).toHaveAttribute("href", "/academy/classes/soil-basics");
    expect(band.getByText("1 programme")).toBeInTheDocument();
    expect(band.getByRole("link", { name: "Explore the academy" })).toHaveAttribute("href", "/academy");
    expect(band.getByRole("link", { name: "View programmes" })).toHaveAttribute("href", "/academy/programs");
  });

  it("has no intake card with no class to book", async () => {
    await renderHome();
    expect(screen.queryByText("Next intake open")).not.toBeInTheDocument();
  });
});

describe("the Kuyash model", () => {
  it("is one image with a sentence, and the five parts as a list for phones", async () => {
    await renderHome();
    const model = within(region("An integrated farming system"));
    expect(model.getByRole("img", { name: /crops, livestock, aquaculture, processing and horticulture/i })).toBeInTheDocument();
    expect(model.getAllByRole("listitem")).toHaveLength(5);
    expect(model.getByRole("link", { name: "See our services" })).toHaveAttribute("href", "#services");
  });
});

describe("the closing band", () => {
  it("offers a visit and a partnership", async () => {
    await renderHome();
    const visit = within(region("Come see what we are growing."));
    expect(visit.getByRole("link", { name: "Visit the farm" })).toHaveAttribute("href", "/contact");
    expect(visit.getByRole("link", { name: "Partner with us" })).toHaveAttribute("href", "/become-distributor");
  });
});

describe("the metadata", () => {
  it("is DESIGN's, in sentence case, with no figures or puffery", async () => {
    const meta = await generateMetadata();
    expect(meta.title).toEqual({ absolute: "Kuyash Integrated Farm | Growing food. Building futures." });
    expect(String(meta.description)).not.toMatch(/\d|premium|world-class|ecosystem|thriving/i);
    expect(meta.alternates?.canonical).toMatch(/\/$/);
  });
});
