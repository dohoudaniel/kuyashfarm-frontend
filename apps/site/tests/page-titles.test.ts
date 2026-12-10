import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Page titles against the root template "%s | Kuyash Integrated Farm"
 * (route comparison, 8 December).
 *
 * Item 9: shop and product titles carried the brand themselves, so the tab
 * read "Fruits — Kuyash Integrated Farm | Kuyash Integrated Farm".
 * Owner decision: `/academy` takes the suffix like every other page (it had
 * opted out with `absolute`).
 */

vi.mock("@kuyash/api/catalogue", () => ({
  fetchCategoryPublic: vi.fn(async () => ({ name: "Fruits", slug: "fruits", description: "Fresh fruit.", image: null })),
  fetchProductsPublic: vi.fn(async () => ({ results: [] })),
  fetchProductPublic: vi.fn(async () => ({
    name: "Mangoes",
    slug: "mangoes",
    category_slug: "fruits",
    description: "Ripe mangoes.",
    long_description: "",
    primary_image: null,
  })),
}));

beforeEach(() => {
  vi.stubEnv("SITE_PHOTOS_SOURCE", "builtin");
});

const TEMPLATE = "%s | Kuyash Integrated Farm";

function shown(title: unknown): string {
  if (typeof title === "string") return TEMPLATE.replace("%s", title);
  const t = title as { absolute?: string; default?: string };
  return t.absolute ?? TEMPLATE.replace("%s", t.default ?? "");
}

describe("page titles", () => {
  it("names a shop category once", async () => {
    const { generateMetadata } = await import("@/app/shop/[category]/page");
    const meta = await generateMetadata({ params: Promise.resolve({ category: "fruits" }) });
    expect(shown(meta.title)).toBe("Fruits | Kuyash Integrated Farm");
  });

  it("names a product once", async () => {
    const { generateMetadata } = await import("@/app/shop/[category]/[product]/page");
    const meta = await generateMetadata({ params: Promise.resolve({ category: "fruits", product: "mangoes" }) });
    expect(shown(meta.title)).toBe("Mangoes | Kuyash Integrated Farm");
  });

  it("gives /academy the site suffix", async () => {
    const { generateMetadata } = await import("@/app/academy/page");
    const meta = await generateMetadata();
    expect(shown(meta.title)).toBe("Kuyash Farm Academy | Kuyash Integrated Farm");
  });
});
