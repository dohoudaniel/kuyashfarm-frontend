import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

/**
 * `/categories` (SH-4, Phase 7 step 2).
 *
 * The headline says what the page is, the "Premium farm products" pill is
 * gone, and each category is one card: one link, the name once, and the
 * product count the API gives.
 */

function category(slug: string, name: string, count: number, image: string | null = null) {
  return { id: slug, slug, name, description: `${name} from the farm.`, image, sort_order: 0, product_count: count };
}

const fetchCategoriesPublic = vi.fn();
vi.mock("@kuyash/api/catalogue", () => ({
  fetchCategoriesPublic: () => fetchCategoriesPublic(),
}));

const { default: CategoriesPage } = await import("@/app/categories/page");

beforeEach(() => {
  fetchCategoriesPublic.mockReset();
  fetchCategoriesPublic.mockResolvedValue([
    category("vegetables", "Vegetables", 3),
    category("fruits", "Fruits", 1, "https://media.example.test/fruits.jpg"),
    category("honey", "Honey", 0),
  ]);
});

describe("/categories", () => {
  it("has one main and one h1 that says it is the shop", async () => {
    render(await CategoriesPage());
    expect(document.querySelectorAll("main")).toHaveLength(1);
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent("Shop fresh from the farm");
    expect(screen.queryByText(/visit our farm/i)).toBeNull();
    expect(screen.queryByText(/premium farm products/i)).toBeNull();
  });

  it("makes each category one link, with its name once and the API's product count", async () => {
    render(await CategoriesPage());
    for (const [slug, name, count] of [
      ["vegetables", "Vegetables", "3 products"],
      ["fruits", "Fruits", "1 product"],
      ["honey", "Honey", "0 products"],
    ] as const) {
      const links = document.querySelectorAll<HTMLAnchorElement>(`a[href="/shop/${slug}"]`);
      expect(links).toHaveLength(1);
      const card = within(links[0]!);
      expect(card.getAllByText(name)).toHaveLength(1);
      expect(card.getByText(count)).toBeInTheDocument();
      // No other link or button inside the card.
      expect(links[0]!.querySelectorAll("a, button")).toHaveLength(0);
    }
  });

  it("says so, with a next step, when there are no categories", async () => {
    fetchCategoriesPublic.mockResolvedValue([]);
    render(await CategoriesPage());
    expect(screen.getByText(/catalogue is being updated/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /contact us/i })).toHaveAttribute("href", "/contact");
  });
});
