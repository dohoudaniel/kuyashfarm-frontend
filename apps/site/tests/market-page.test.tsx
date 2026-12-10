import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AcademyClass } from "@kuyash/api/academy";
import type { DeliveryInfo, Product, StoreConfig } from "@kuyash/api/types";

/**
 * The market (spec 22, MK-1), the home page until 10 December 2026 (HN-7,
 * audit §6.2): a page heading, then this week's produce,
 * recently viewed, what we grow, the next academy classes, how delivery
 * works, and visit and contact. Every number on it comes from the API or the
 * store settings; a section with nothing to show says so and offers the next
 * step.
 */

const fetchProductsPublic = vi.fn();
const fetchShowcaseList = vi.fn();
const fetchClassesPublic = vi.fn();
const fetchDelivery = vi.fn();
const storeConfig = vi.fn();

vi.mock("@kuyash/api/catalogue", () => ({ fetchProductsPublic: (...a: unknown[]) => fetchProductsPublic(...a) }));
vi.mock("@kuyash/api/showcase", () => ({ fetchShowcaseList: () => fetchShowcaseList() }));
vi.mock("@kuyash/api/academy", () => ({ fetchClassesPublic: () => fetchClassesPublic() }));
vi.mock("@kuyash/api/delivery", () => ({ fetchDelivery: () => fetchDelivery() }));
vi.mock("@kuyash/api/store-config", () => ({ storeConfig: () => storeConfig() }));

const { default: Market, generateMetadata } = await import("@/app/market/page");
const { nextClasses } = await import("@/components/home/NextClasses");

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

const NOW = new Date("2026-12-08T09:00:00Z");

function cls(slug: string, date: string, overrides: Partial<AcademyClass> = {}): AcademyClass {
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
    ...overrides,
  };
}

const EMPTY_CONFIG: StoreConfig = {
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
  farm_facts: {
    farm_size_hectares: null,
    area_in_use_hectares: null,
    team_size: null,
    screen_houses: null,
    people_trained: null,
    certification: "",
  },
};

const FULL_CONFIG: StoreConfig = {
  ...EMPTY_CONFIG,
  cod_enabled: true,
  support_email: "hello@example.com",
  support_phone: "0803 987 6543",
  address: "Uke Karu, Nasarawa State",
  opening_hours: "Monday to Saturday, 8am to 5pm",
  delivery_days: "Tuesdays and Fridays",
  whatsapp_number: "08039876543",
  map_url: "https://maps.example.com/kuyash",
};

const DELIVERY: DeliveryInfo = {
  areas: [
    { name: "Abuja", state: "FCT", flat_rate: "3000.00", free_threshold: "50000.00" },
    { name: "Nasarawa", state: "Nasarawa", flat_rate: "1500.00", free_threshold: "50000.00" },
  ],
  everywhere_else: null,
  free_shipping_threshold: "50000.00",
  delivery_days: "Tuesdays and Fridays",
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.stubEnv("SITE_PHOTOS_SOURCE", "builtin");
  fetchProductsPublic.mockResolvedValue({ results: [], count: 0 });
  fetchShowcaseList.mockResolvedValue([]);
  fetchClassesPublic.mockResolvedValue([]);
  fetchDelivery.mockResolvedValue(null);
  storeConfig.mockResolvedValue(null);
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
  return render(await Market());
}

function section(name: string): HTMLElement {
  return screen.getByRole("region", { name });
}

describe("the market page", () => {
  it("has one main and one h1, and its sections in the audit's order", async () => {
    await renderHome();
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Fresh from our farm",
    ]);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "This week's produce",
      "What we grow",
      "Next classes at the academy",
      "How delivery works",
      "Visit and contact",
    ]);
  });

  it("no longer carries the brochure sections", async () => {
    const { container } = await renderHome();
    const text = container.textContent ?? "";
    for (const gone of ["Our Story", "Kuyash Model", "Our People", "Impact", "Seven businesses", "Come See What"]) {
      expect(text).not.toContain(gone);
    }
  });

  it("shows no number the API or the settings did not give", async () => {
    const { container } = await renderHome();
    expect(container.querySelector("main")!.textContent).not.toMatch(/\d/);
  });
});

describe("this week's produce", () => {
  it("asks for up to eight products in stock and shows each with an add button", async () => {
    fetchProductsPublic.mockResolvedValue({ results: Array.from({ length: 10 }, (_, i) => product(i)), count: 10 });
    await renderHome();

    expect(fetchProductsPublic).toHaveBeenCalledWith({ in_stock: true, page_size: 8 });
    const produce = section("This week's produce");
    expect(within(produce).getAllByRole("article")).toHaveLength(8);
    expect(within(produce).getAllByRole("button", { name: /^Add .+ to cart$/ })).toHaveLength(8);
    expect(within(produce).getByRole("link", { name: "See the whole shop" })).toHaveAttribute("href", "/categories");
  });

  it("leaves out anything that sold out since the list was cached", async () => {
    fetchProductsPublic.mockResolvedValue({
      results: [product(1), product(2, { available_stock: 0, stock_status: "OUT_OF_STOCK" })],
      count: 2,
    });
    await renderHome();
    expect(within(section("This week's produce")).getAllByRole("article")).toHaveLength(1);
  });

  it("says when the farm delivers, when that is set", async () => {
    fetchProductsPublic.mockResolvedValue({ results: [product(1)], count: 1 });
    storeConfig.mockResolvedValue(FULL_CONFIG);
    await renderHome();
    expect(within(section("This week's produce")).getByText("Delivered on Tuesdays and Fridays.")).toBeInTheDocument();
  });

  it("says nothing about delivery days when they are not set", async () => {
    fetchProductsPublic.mockResolvedValue({ results: [product(1)], count: 1 });
    await renderHome();
    expect(within(section("This week's produce")).queryByText(/delivered on/i)).toBeNull();
  });

  it("with nothing in stock, says so and links to the shop", async () => {
    await renderHome();
    const produce = section("This week's produce");
    expect(within(produce).queryAllByRole("article")).toHaveLength(0);
    expect(within(produce).getByText("Nothing is in stock right now.")).toBeInTheDocument();
    expect(within(produce).getByRole("link", { name: "Browse the shop" })).toHaveAttribute("href", "/categories");
  });

  it("survives the API failing", async () => {
    fetchProductsPublic.mockRejectedValue(new Error("down"));
    fetchClassesPublic.mockRejectedValue(new Error("down"));
    await renderHome();
    expect(within(section("This week's produce")).getByText("Nothing is in stock right now.")).toBeInTheDocument();
  });
});

describe("what we grow", () => {
  it("is one link per division, with its photograph and name", async () => {
    await renderHome();
    const grow = section("What we grow");
    const links = within(grow).getAllByRole("link");
    expect(links).toHaveLength(7);
    expect(links[0]).toHaveAttribute("href", "/services/crop-vegetable-production");
    expect(links[0]).toHaveAccessibleName("Crop Production");
    expect(links[6]).toHaveAttribute("href", "/services/paper-crate-manufacturing");
    for (const link of links) expect(link.querySelector("img")).not.toBeNull();
  });

  it("uses a published record's name", async () => {
    fetchShowcaseList.mockResolvedValue([
      { kind: "SERVICE", slug: "poultry", title: "Eggs and birds", summary: "", hero_image: null, show_in_nav: true, sort_order: 3 },
    ]);
    await renderHome();
    expect(within(section("What we grow")).getByRole("link", { name: "Eggs and birds" })).toHaveAttribute(
      "href",
      "/services/poultry",
    );
  });

  it("lays seven out without an orphan: a list on phones, four then three on wide screens", async () => {
    await renderHome();
    const list = within(section("What we grow")).getByRole("list");
    // Wrapped rows are centred, so seven make a row of four over a row of three.
    expect(list.className).toContain("lg:flex-wrap");
    expect(list.className).toContain("lg:justify-center");
    expect(list.firstElementChild!.className).toMatch(/lg:basis-\[calc\(\(100%-3rem\)\/4\)\]/);
    expect(list.className).not.toMatch(/grid-cols-(2|3)/);
  });
});

describe("next classes at the academy", () => {
  const classes = [
    cls("past", "2026-12-01T09:00:00Z"),
    cls("closed", "2026-12-20T09:00:00Z", { is_open_for_registration: false }),
    cls("full", "2026-12-12T09:00:00Z", { is_full: true, seats_left: 0 }),
    cls("later", "2027-02-10T09:00:00Z"),
    cls("soonest", "2026-12-10T09:00:00Z", { format: "ONLINE", price: "0.00", seats_left: 1 }),
    cls("second", "2027-01-15T09:00:00Z", { format: "HYBRID", seats_left: 5 }),
    cls("latest", "2027-03-01T09:00:00Z"),
  ];

  it("keeps the next three upcoming classes open for registration, soonest first", () => {
    expect(nextClasses(classes, NOW).map((c) => c.slug)).toEqual(["soonest", "second", "later"]);
  });

  it("shows each class's title, date, format, price and seats left, linking to it", async () => {
    fetchClassesPublic.mockResolvedValue(classes);
    await renderHome();
    const academy = section("Next classes at the academy");
    const items = within(academy).getAllByRole("listitem");
    expect(items).toHaveLength(3);

    const first = items[0]!;
    expect(within(first).getByRole("link", { name: "Class soonest" })).toHaveAttribute(
      "href",
      "/academy/classes/soonest",
    );
    expect(first).toHaveTextContent("10 December 2026");
    expect(first).toHaveTextContent("Online");
    expect(first).toHaveTextContent("Free");
    expect(first).toHaveTextContent("1 seat left");

    expect(items[1]).toHaveTextContent("Hybrid");
    expect(items[1]).toHaveTextContent("5 seats left");
    expect(items[2]).toHaveTextContent("In person");
    expect(items[2]).toHaveTextContent("₦25,000");
  });

  it("with none, says so in one line and links to the academy", async () => {
    fetchClassesPublic.mockResolvedValue([cls("past", "2026-12-01T09:00:00Z")]);
    await renderHome();
    const academy = section("Next classes at the academy");
    expect(within(academy).queryAllByRole("listitem")).toHaveLength(0);
    expect(within(academy).getByText("No classes are open for booking right now.")).toBeInTheDocument();
    expect(within(academy).getByRole("link", { name: "Visit the academy" })).toHaveAttribute("href", "/academy");
  });
});

describe("how delivery works", () => {
  it("gives the three steps, the areas, the free-delivery threshold and the payment options", async () => {
    fetchDelivery.mockResolvedValue(DELIVERY);
    storeConfig.mockResolvedValue(FULL_CONFIG);
    await renderHome();
    const delivery = section("How delivery works");

    const steps = within(delivery).getByRole("list", { name: "Steps" });
    expect(within(steps).getAllByRole("listitem")).toHaveLength(3);
    expect(steps).toHaveTextContent("We deliver on Tuesdays and Fridays.");
    expect(within(delivery).getByRole("list", { name: "Areas we deliver to" })).toHaveTextContent("AbujaNasarawa");
    expect(delivery).toHaveTextContent("Free delivery on orders of ₦50,000.00 or more.");
    expect(delivery).toHaveTextContent("Pay by card or bank transfer through Paystack, or in cash on delivery.");
  });

  it("offers cash on delivery only when the store has switched it on", async () => {
    fetchDelivery.mockResolvedValue(DELIVERY);
    storeConfig.mockResolvedValue({ ...FULL_CONFIG, cod_enabled: false });
    await renderHome();
    const delivery = section("How delivery works");
    expect(delivery).toHaveTextContent("Pay by card or bank transfer through Paystack.");
    expect(delivery).not.toHaveTextContent(/cash/i);
  });

  it("names the nationwide rule when there is one", async () => {
    fetchDelivery.mockResolvedValue({
      ...DELIVERY,
      everywhere_else: { name: "Rest of Nigeria", state: "", flat_rate: "8000.00", free_threshold: "0.00" },
    });
    await renderHome();
    expect(within(section("How delivery works")).getByRole("list", { name: "Areas we deliver to" })).toHaveTextContent(
      "Everywhere else in Nigeria",
    );
  });

  it("with no delivery data, shows only the steps and a link to contact", async () => {
    await renderHome();
    const delivery = section("How delivery works");
    expect(within(delivery).getAllByRole("listitem")).toHaveLength(3);
    expect(within(delivery).queryByRole("list", { name: "Areas we deliver to" })).toBeNull();
    expect(delivery).not.toHaveTextContent(/free delivery|cash|₦/i);
    expect(within(delivery).getByRole("link", { name: "Ask us about delivery" })).toHaveAttribute("href", "/contact");
  });
});

describe("visit and contact", () => {
  it("shows each detail the settings hold, as a link where it is one", async () => {
    storeConfig.mockResolvedValue(FULL_CONFIG);
    await renderHome();
    const visit = section("Visit and contact");
    expect(visit).toHaveTextContent("Uke Karu, Nasarawa State");
    expect(visit).toHaveTextContent("Monday to Saturday, 8am to 5pm");
    expect(within(visit).getByRole("link", { name: "0803 987 6543" })).toHaveAttribute("href", "tel:08039876543");
    expect(within(visit).getByRole("link", { name: /whatsapp/i })).toHaveAttribute(
      "href",
      "https://wa.me/2348039876543",
    );
    expect(within(visit).getByRole("link", { name: "hello@example.com" })).toHaveAttribute(
      "href",
      "mailto:hello@example.com",
    );
    expect(within(visit).getByRole("link", { name: /get directions/i })).toHaveAttribute(
      "href",
      "https://maps.example.com/kuyash",
    );
    expect(within(visit).getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
  });

  it("shows nothing for a setting that is empty, and still links to contact", async () => {
    await renderHome();
    const visit = section("Visit and contact");
    expect(within(visit).getAllByRole("link")).toHaveLength(1);
    expect(within(visit).getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
    expect(within(visit).queryByText(/directions|whatsapp/i)).toBeNull();
  });
});

describe("the market page's metadata", () => {
  it("is in sentence case and claims nothing the facts do not support", async () => {
    const meta = await generateMetadata();
    const title = (meta.title as { absolute: string }).absolute;
    expect(title).toBe("Market | Fresh food from Kuyash Integrated Farm");
    expect(meta.alternates?.canonical).toMatch(/\/market$/);
    expect(meta.description).not.toMatch(/\d|premium|world-class|ecosystem|thriving/i);
    expect(meta.openGraph?.title).toBe(title);
  });
});
