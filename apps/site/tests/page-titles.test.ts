import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Page titles against the root template "%s | Kuyash Farms"
 * (route comparison, 8 December).
 *
 * Item 9: shop and product titles carried the brand themselves, so the tab
 * read "Fruits — Kuyash Farms | Kuyash Farms".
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

const TEMPLATE = "%s | Kuyash Farms";

function shown(title: unknown): string {
  if (typeof title === "string") return TEMPLATE.replace("%s", title);
  const t = title as { absolute?: string; default?: string };
  return t.absolute ?? TEMPLATE.replace("%s", t.default ?? "");
}

describe("page titles", () => {
  it("names a shop category once", async () => {
    const { generateMetadata } = await import("@/app/shop/[category]/page");
    const meta = await generateMetadata({ params: Promise.resolve({ category: "fruits" }) });
    expect(shown(meta.title)).toBe("Fruits | Kuyash Farms");
  });

  it("names a product once", async () => {
    const { generateMetadata } = await import("@/app/shop/[category]/[product]/page");
    const meta = await generateMetadata({ params: Promise.resolve({ category: "fruits", product: "mangoes" }) });
    expect(shown(meta.title)).toBe("Mangoes | Kuyash Farms");
  });

  it("gives /academy the site suffix", async () => {
    const { generateMetadata } = await import("@/app/academy/page");
    const meta = await generateMetadata();
    expect(shown(meta.title)).toBe("Kuyash Farm Academy | Kuyash Farms");
  });

  /**
   * A layout that gives a plain title takes the site's ending away from every
   * page inside it: an order's tab read just "Order", its receipt "Receipt"
   * (found walking the customer's screens, 26 December 2026).
   */
  it.each(["orders", "checkout"])("lets the pages inside /%s keep the site's name", async (section) => {
    const { metadata } = (await import(`@/app/${section}/layout.tsx`)) as { metadata: { title?: unknown } };
    expect(metadata.title).toBeUndefined();
  });

  it("names the order in its tab, and on its receipt", async () => {
    const params = Promise.resolve({ orderNumber: "KF-20261226-00008" });
    const order = await import("@/app/orders/[orderNumber]/page");
    const receipt = await import("@/app/orders/[orderNumber]/receipt/page");
    expect(shown((await order.generateMetadata({ params })).title)).toBe("Order KF-20261226-00008 | Kuyash Farms");
    expect(shown((await receipt.generateMetadata({ params })).title)).toBe(
      "Receipt for KF-20261226-00008 | Kuyash Farms",
    );
  });
});
