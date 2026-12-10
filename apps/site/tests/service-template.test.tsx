import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ServiceTemplate } from "@kuyash/site-kit/showcase/service/ServiceTemplate";
import { firstSentence, serviceView } from "@kuyash/site-kit/showcase/service/view";
import type { ShowcaseRecord } from "@kuyash/api/showcase";
import type { Product } from "@kuyash/api/types";
import type { BuiltInService } from "@kuyash/site-kit/data/services-builtin";

/**
 * The service template (Phase 7 step 4, SP-4; spec 12). Blocks in order:
 * hero, breadcrumb, stats (record only), what we produce, how we do it, FAQ,
 * buy or enquire. A published record wins field by field over the built-in
 * page; a block it leaves empty keeps the built-in one.
 */

const BUILT_IN: BuiltInService = {
  slug: "poultry",
  title: "Poultry",
  summary: "We raise birds. A second sentence that the hero leaves out.",
  category: "poultry",
  steps: [
    { title: "Built-in step one", text: "Built-in step text." },
    { title: "Built-in step two", text: "More text." },
    { title: "Built-in step three", text: "Even more." },
  ],
  items: [{ name: "Built-in eggs", text: "Built-in item text.", place: "services.poultry.products.eggs" }],
  faqs: [{ question: "A built-in question?", answer: "A built-in answer." }],
  photos: { hero: "services.poultry.hero.feature" },
  meta: { title: "Poultry Farming", description: "d", ogDescription: "d", twitterDescription: "d" },
};

const RECORD: ShowcaseRecord = {
  kind: "SERVICE",
  slug: "poultry",
  title: "Birds raised by us",
  summary: "A record summary. Not this one.",
  hero_image: null,
  show_in_nav: true,
  sort_order: 0,
  project_status: "",
  project_target: "",
  shop_category: null,
  hero_video_url: "",
  stats: [{ label: "Hens on lay", value: "9,999" }],
  steps: [{ title: "Record step one", text: "Record step text." }],
  items: [{ name: "Record eggs", text: "Record item text.", image: null }],
  faqs: [],
  updated_at: "2026-12-07T10:00:00Z",
};

const POULTRY = { slug: "poultry", name: "Poultry" };

function product(i: number, overrides: Partial<Product> = {}): Product {
  return {
    id: `p${i}`,
    sku: `SKU${i}`,
    name: `Product ${i}`,
    slug: `product-${i}`,
    category: "c",
    category_name: "Poultry",
    category_slug: "poultry",
    description: "",
    unit: "crate",
    base_price: "1500.00",
    unit_price: "1500.00",
    primary_image: null,
    available_stock: 10,
    stock_status: "IN_STOCK",
    has_bulk_pricing: false,
    ...overrides,
  } as Product;
}

function renderPage(
  record: ShowcaseRecord | null,
  { category = POULTRY as typeof POULTRY | null, products = [] as Product[], builtIn = BUILT_IN as BuiltInService | undefined } = {},
) {
  const view = serviceView(builtIn?.slug ?? record!.slug, record, builtIn, category);
  return render(<ServiceTemplate view={view} products={products} />);
}

describe("the service template", () => {
  it("has one main and one h1, the division's title, and one sentence of summary", () => {
    const { container } = renderPage(null);

    expect(container.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Poultry");
    expect(screen.getByText("We raise birds.")).toBeInTheDocument();
    expect(screen.queryByText(/second sentence/)).not.toBeInTheDocument();
  });

  it("puts its blocks in the spec's order", () => {
    renderPage(RECORD, { products: [product(1)] });

    const order = [
      screen.getByRole("heading", { level: 1 }),
      screen.getByRole("navigation", { name: "Breadcrumb" }),
      screen.getByRole("region", { name: "Figures" }),
      screen.getByRole("heading", { name: "What we produce" }),
      screen.getByRole("heading", { name: "How we do it" }),
      screen.getByRole("heading", { name: "Questions" }),
      screen.getByRole("heading", { name: "Buy from the farm" }),
    ];
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1]!.compareDocumentPosition(order[i]!) & Node.DOCUMENT_POSITION_FOLLOWING, `block ${i}`).toBeTruthy();
    }
  });

  it("has a breadcrumb in the flow, 'Our services' › the division, and no 'All services' pill", () => {
    renderPage(null);

    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByRole("link", { name: "Our services" })).toHaveAttribute("href", "/#services");
    expect(within(crumbs).getByText("Poultry")).toHaveAttribute("aria-current", "page");
    expect(screen.queryByText(/all services/i)).not.toBeInTheDocument();
  });

  it("shows no stats row without a record: no built-in stat renders", () => {
    renderPage(null);

    expect(screen.queryByRole("region", { name: "Figures" })).not.toBeInTheDocument();
    expect(screen.queryByText(/\d+\s*%/)).not.toBeInTheDocument();
  });

  it("shows the record's stats exactly as entered", () => {
    renderPage(RECORD);

    const stats = screen.getByRole("region", { name: "Figures" });
    expect(within(stats).getByText("9,999")).toBeInTheDocument();
    expect(within(stats).getByText("Hens on lay")).toBeInTheDocument();
  });

  it("lists up to four in-stock products of the category, each with Add, and a link to the category", () => {
    const products = [
      product(1),
      product(2, { available_stock: 0, stock_status: "OUT_OF_STOCK" }),
      product(3),
      product(4),
      product(5),
      product(6),
    ];
    renderPage(null, { products });

    const block = screen.getByRole("region", { name: "What we produce" });
    const names = within(block).getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(names).toEqual(["Product 1", "Product 3", "Product 4", "Product 5"]);
    expect(within(block).getAllByRole("button", { name: /^Add .+ to cart$/ })).toHaveLength(4);
    expect(within(block).getByRole("link", { name: "Shop poultry" })).toHaveAttribute("href", "/shop/poultry");
  });

  it("with a category but nothing in stock, says so and links to the category", () => {
    renderPage(null, { products: [product(1, { available_stock: 0, stock_status: "OUT_OF_STOCK" })] });

    const block = screen.getByRole("region", { name: "What we produce" });
    expect(within(block).getByText(/nothing from poultry is in stock/i)).toBeInTheDocument();
    expect(within(block).getByRole("link", { name: "Shop poultry" })).toHaveAttribute("href", "/shop/poultry");
    expect(within(block).queryByRole("button", { name: /^Add .+ to cart$/ })).not.toBeInTheDocument();
  });

  it("with no category, lists the items and offers an enquiry, in the hero and the closing band", () => {
    renderPage(null, { category: null });

    const block = screen.getByRole("region", { name: "What we produce" });
    expect(within(block).getByText("Built-in eggs")).toBeInTheDocument();
    expect(within(block).getByText("Built-in item text.")).toBeInTheDocument();
    expect(within(block).getByRole("link", { name: "Enquire" })).toHaveAttribute("href", "/contact");
    expect(screen.queryByRole("link", { name: /^shop /i })).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Enquire" }).length).toBeGreaterThanOrEqual(3);
    expect(screen.getByRole("heading", { name: "Talk to us" })).toBeInTheDocument();
  });

  it("offers 'Shop <category>' in the hero and both actions in the closing band", () => {
    renderPage(null, { products: [product(1)] });

    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;
    expect(within(hero).getByRole("link", { name: "Shop poultry" })).toHaveAttribute("href", "/shop/poultry");
    const band = screen.getByRole("region", { name: "Buy from the farm" });
    expect(within(band).getByRole("link", { name: "Shop poultry" })).toHaveAttribute("href", "/shop/poultry");
    expect(within(band).getByRole("link", { name: "Enquire" })).toHaveAttribute("href", "/contact");
  });

  it("shows the built-in steps and FAQ with no record", () => {
    renderPage(null);

    expect(screen.getByText("Built-in step one")).toBeInTheDocument();
    expect(screen.getByText("A built-in question?")).toBeInTheDocument();
  });

  it("lets a record win field by field and keeps the blocks it leaves empty", () => {
    renderPage(RECORD, { category: null });

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Birds raised by us");
    expect(screen.getByText("A record summary.")).toBeInTheDocument();
    expect(screen.getByText("Record step one")).toBeInTheDocument();
    expect(screen.queryByText("Built-in step one")).not.toBeInTheDocument();
    expect(screen.getByText("Record eggs")).toBeInTheDocument();
    expect(screen.queryByText("Built-in eggs")).not.toBeInTheDocument();
    // The record has no FAQs, so the built-in ones stay.
    expect(screen.getByText("A built-in question?")).toBeInTheDocument();
  });

  it("links the record's hero video when set", () => {
    renderPage({ ...RECORD, hero_video_url: "https://video.example/watch" });

    expect(screen.getByRole("link", { name: /watch the video/i })).toHaveAttribute("href", "https://video.example/watch");
  });

  it("renders a record with a new slug and nothing built in", () => {
    renderPage({ ...RECORD, slug: "honey", title: "Honey", faqs: [{ question: "Raw?", answer: "Yes." }] }, {
      builtIn: undefined,
      category: null,
    });

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Honey");
    expect(screen.getByText("Record step one")).toBeInTheDocument();
    expect(screen.getByText("Raw?")).toBeInTheDocument();
  });
});

describe("the FAQ", () => {
  it("is an accordion: each question a button that opens its own answer region", async () => {
    renderPage(null);

    const button = screen.getByRole("button", { name: "A built-in question?" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    const region = document.getElementById(button.getAttribute("aria-controls")!)!;
    expect(region).not.toBeVisible();

    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("region", { name: "A built-in question?" })).toHaveTextContent("A built-in answer.");

    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
  });
});

describe("firstSentence", () => {
  it("takes the first sentence, or the whole text when there is one", () => {
    expect(firstSentence("One. Two.")).toBe("One.");
    expect(firstSentence("No full stop")).toBe("No full stop");
    expect(firstSentence("  Is it? Yes.  ")).toBe("Is it?");
    expect(firstSentence("")).toBe("");
  });
});
