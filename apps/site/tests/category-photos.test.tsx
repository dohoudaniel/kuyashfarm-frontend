import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";

/**
 * Category photos (route comparison, 8 December; owner decision).
 *
 * DESIGN shows a photograph on every category tile. Ours showed a text tile
 * until staff uploaded one. DESIGN's six photos are now built-in places
 * (`categories.<slug>`, CMS-8), so staff can also swap them under Photos;
 * a category's own uploaded image still wins, and a category with neither
 * keeps the text tile.
 */

function category(slug: string, name: string, image: string | null = null) {
  return { id: slug, slug, name, description: `${name} from the farm.`, image, product_count: 3 };
}

vi.mock("@kuyash/api/catalogue", () => ({
  fetchCategoriesPublic: vi.fn(async () => [
    category("vegetables", "Vegetables"),
    category("fruits", "Fruits", "https://media.example.test/fruits.jpg"),
    category("honey", "Honey"),
  ]),
}));

const { default: CategoriesPage } = await import("@/app/categories/page");

function tile(slug: string): HTMLElement {
  return document.querySelector<HTMLElement>(`a[href="/shop/${slug}"]`)!;
}

describe("category tiles", () => {
  it("shows DESIGN's photograph when the category has none of its own", async () => {
    render(await CategoriesPage());
    const img = tile("vegetables").querySelector("img")!;
    expect(img.getAttribute("src")).toContain("vegetable-salad-bowl");
    expect(img.getAttribute("data-place")).toBe("categories.vegetables");
  });

  it("lets the category's own image win", async () => {
    render(await CategoriesPage());
    const img = tile("fruits").querySelector("img")!;
    expect(decodeURIComponent(img.getAttribute("src")!)).toContain("media.example.test/fruits.jpg");
    expect(img).toHaveAttribute("alt", "Fruits");
  });

  it("keeps the text tile for a category with no photograph anywhere", async () => {
    render(await CategoriesPage());
    expect(tile("honey").querySelector("img")).toBeNull();
  });
});
