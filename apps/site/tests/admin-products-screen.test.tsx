import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { abilitiesOf } from "./accounts";

/**
 * Products and photos (spec 23 SA-7 mockup, built in SA-8d).
 *
 * A list beside an editor. The list has tabs with the API's counts; the
 * editor holds the photos, the fields and a save bar that counts unsaved
 * changes. Stock is shown, never typed (owner, SA-8d): it changes on the
 * inventory screen, where every change is a ledger entry with a reason.
 */

let role: "ADMIN" | "STAFF" = "ADMIN";
/** Abilities taken away from the signed-in account, for the read-only cases. */
let without: string[] = [];
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({
    isAuthenticated: true,
    isBackOffice: true,
    user: { role, abilities: abilitiesOf(role).filter((ability) => !without.includes(ability)) },
  }),
}));

const admin = vi.hoisted(() => ({
  listStaffProducts: vi.fn(),
  getProductCounts: vi.fn(),
  listStaffCategories: vi.fn(),
  listProductImages: vi.fn(),
  deleteProduct: vi.fn(),
  deleteProductImage: vi.fn(),
  setPrimaryImage: vi.fn(),
  uploadProductImage: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  listTiers: vi.fn(),
  createTier: vi.fn(),
  deleteTier: vi.fn(),
}));

vi.mock("@kuyash/api/admin", () =>
  Object.fromEntries(
    Object.keys(admin).map((key) => [key, (...args: unknown[]) => admin[key as keyof typeof admin](...args)]),
  ),
);

import ProductImagesClient from "@kuyash/backoffice/products/ProductImagesClient";

const EGGS = {
  id: "p1", sku: "POU-001", name: "Fresh Eggs", slug: "fresh-eggs", category: "poultry",
  description: "", long_description: "", origin: "", size: "", freshness: "", storage: "",
  unit: "crate", base_price: "4500.00", is_active: true, quantity_on_hand: 6, has_image: true,
  created_at: "2026-08-01T09:00:00Z", category_name: "Poultry", quantity_available: 4,
  stock_status: "LOW_STOCK" as const, low_stock_threshold: 10,
  primary_image: "https://cdn.example.test/eggs.webp",
  updated_at: "2026-12-10T15:00:00Z", updated_by_name: "Amaka Obi",
};
const CATFISH = {
  ...EGGS, id: "p2", sku: "FSH-002", name: "Catfish", slug: "catfish", category: "fish",
  category_name: "Fish", unit: "per kg", base_price: "3200.00", has_image: false, primary_image: null,
  stock_status: "IN_STOCK" as const, quantity_available: 64, quantity_on_hand: 64, updated_by_name: null,
};
const POTATOES = {
  ...CATFISH, id: "p3", sku: "TUB-003", name: "Irish Potatoes", slug: "irish-potatoes", category: "tubers",
  category_name: "Tubers", stock_status: "OUT_OF_STOCK" as const, quantity_available: 0, quantity_on_hand: 0,
  has_image: true, primary_image: "https://cdn.example.test/potatoes.webp",
};
const MAIN = { id: "i1", image: "https://cdn.example.test/eggs.webp", alt_text: "Fresh Eggs", is_primary: true, sort_order: 0 };
const SECOND = { id: "i2", image: "https://cdn.example.test/eggs-2.webp", alt_text: "Fresh Eggs", is_primary: false, sort_order: 1 };
const CATEGORIES = [
  { id: "c1", name: "Poultry", slug: "poultry", description: "", image: null, sort_order: 0, is_active: true, product_count: 2 },
  { id: "c2", name: "Fish", slug: "fish", description: "", image: null, sort_order: 1, is_active: true, product_count: 1 },
];

function page(results: unknown[], next: string | null = null) {
  return { results, count: results.length, page: 1, pages: next ? 2 : 1, next, previous: null };
}

beforeEach(() => {
  Object.values(admin).forEach((fn) => fn.mockReset());
  role = "ADMIN";
  without = [];
  admin.listStaffProducts.mockResolvedValue(page([EGGS, CATFISH, POTATOES]));
  admin.getProductCounts.mockResolvedValue({ total: 18, low_stock: 3, missing_image: 1, hidden: 2 });
  admin.listStaffCategories.mockResolvedValue(CATEGORIES);
  admin.listProductImages.mockResolvedValue([MAIN, SECOND]);
  admin.listTiers.mockResolvedValue([]);
  admin.updateProduct.mockImplementation(async (_slug: string, input: object) => ({ ...EGGS, ...input }));
  admin.uploadProductImage.mockResolvedValue({ ...MAIN, id: "i3" });
  admin.deleteProductImage.mockResolvedValue(null);
});

async function list() {
  render(<ProductImagesClient />);
  return screen.findByRole("list", { name: "Products" }, { timeout: 3000 });
}

async function openEggs() {
  const products = await list();
  await userEvent.click(within(products).getByRole("button", { name: /fresh eggs/i }));
  return screen.findByRole("region", { name: "Fresh Eggs" });
}

describe("the list", () => {
  it("says how many are on the shop, without a photo and running low", async () => {
    await list();
    expect(screen.getByRole("heading", { level: 1, name: "Products and photos" })).toBeInTheDocument();
    // 18 in all, 2 of them hidden.
    expect(await screen.findByText(/16 products/)).toBeInTheDocument();
    expect(screen.getByText(/on the shop\. 1 has no photo and 3 are running low\./)).toBeInTheDocument();
  });

  it("shows each product's category, price, stock and a missing photo", async () => {
    const products = await list();
    const eggs = within(products).getByRole("button", { name: /fresh eggs/i });
    expect(eggs).toHaveTextContent("Poultry · ₦4,500.00 a crate");
    expect(eggs).toHaveTextContent("4 left");

    const catfish = within(products).getByRole("button", { name: /catfish/i });
    expect(catfish).toHaveTextContent("₦3,200.00 per kg");
    expect(catfish).toHaveTextContent("64 in stock");
    expect(catfish).toHaveTextContent("No photo");

    expect(within(products).getByRole("button", { name: /irish potatoes/i })).toHaveTextContent("Sold out");
  });

  it("filters by tab, with the API's count on each", async () => {
    await list();
    const tabs = screen.getByRole("navigation", { name: "Filter products" });
    await waitFor(() => expect(within(tabs).getByRole("button", { name: /running low/i })).toHaveTextContent("3"));
    expect(within(tabs).getByRole("button", { name: /^all/i })).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(within(tabs).getByRole("button", { name: /running low/i }));
    await waitFor(() => expect(admin.listStaffProducts).toHaveBeenLastCalledWith(expect.objectContaining({ low_stock: true })));

    await userEvent.click(within(tabs).getByRole("button", { name: /no photo/i }));
    await waitFor(() =>
      expect(admin.listStaffProducts).toHaveBeenLastCalledWith(expect.objectContaining({ missing_image: true })),
    );

    await userEvent.click(within(tabs).getByRole("button", { name: /hidden/i }));
    await waitFor(() => expect(admin.listStaffProducts).toHaveBeenLastCalledWith(expect.objectContaining({ is_active: false })));
  });

  it("loads the next page when asked", async () => {
    admin.listStaffProducts.mockResolvedValueOnce(page([EGGS], "next")).mockResolvedValueOnce(page([CATFISH]));
    const products = await list();
    await userEvent.click(screen.getByRole("button", { name: /show more/i }));

    await waitFor(() => expect(within(products).getByRole("button", { name: /catfish/i })).toBeInTheDocument());
    expect(within(products).getByRole("button", { name: /fresh eggs/i })).toBeInTheDocument();
    expect(admin.listStaffProducts).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));
  });
});

describe("the editor", () => {
  it("names who edited it last and links to the shop's page", async () => {
    const editor = await openEggs();
    expect(within(editor).getByRole("heading", { name: "Fresh Eggs" })).toBeInTheDocument();
    expect(editor).toHaveTextContent("POU-001");
    expect(editor).toHaveTextContent(/edited by Amaka Obi/);
    expect(within(editor).getByRole("link", { name: /view on the shop/i })).toHaveAttribute("href", "/shop/poultry/fresh-eggs");
  });

  it("shows stock without letting anyone type it, and points to Inventory", async () => {
    const editor = await openEggs();
    await within(editor).findByLabelText(/^name/i);
    expect(within(editor).queryByRole("spinbutton", { name: /in stock/i })).toBeNull();
    expect(within(editor).queryByRole("button", { name: /one more|one fewer/i })).toBeNull();
    expect(within(editor).getByText("6")).toBeInTheDocument();
    expect(within(editor).getByRole("link", { name: /restock or adjust on the inventory screen/i })).toHaveAttribute("href", "/admin/inventory");
  });

  it("counts unsaved changes, shows the old price, and Discard puts it back", async () => {
    const editor = await openEggs();
    const form = await within(editor).findByRole("form", { name: /edit fresh eggs/i });
    const price = within(form).getByRole("textbox", { name: /^price/i });
    expect(within(editor).queryByText(/^\d+ unsaved change/)).toBeNull();

    await userEvent.clear(price);
    await userEvent.type(price, "4800.00");
    expect(within(editor).getByText("1 unsaved change")).toBeInTheDocument();
    expect(within(editor).getByText(/was ₦4,500\.00/i)).toBeInTheDocument();
    expect(within(editor).getByText("Changed")).toBeInTheDocument();

    await userEvent.click(within(editor).getByRole("button", { name: "Discard" }));
    expect(price).toHaveValue("4500.00");
    expect(within(editor).queryByText(/^\d+ unsaved change/)).toBeNull();
    expect(admin.updateProduct).not.toHaveBeenCalled();
  });

  it("saves the price, the running-low alert and whether it shows on the shop", async () => {
    const editor = await openEggs();
    const form = await within(editor).findByRole("form", { name: /edit fresh eggs/i });
    const price = within(form).getByRole("textbox", { name: /^price/i });
    await userEvent.clear(price);
    await userEvent.type(price, "4800.00");
    const alert = within(editor).getByLabelText(/running-low alert/i);
    await userEvent.clear(alert);
    await userEvent.type(alert, "12");
    const shown = within(editor).getByRole("switch", { name: /show on the shop/i });
    expect(shown).toHaveAttribute("aria-checked", "true");
    await userEvent.click(shown);
    expect(within(editor).getByText("3 unsaved changes")).toBeInTheDocument();

    await userEvent.click(within(editor).getByRole("button", { name: "Save product" }));

    await waitFor(() => expect(admin.updateProduct).toHaveBeenCalled());
    expect(admin.updateProduct.mock.calls[0]![0]).toBe("fresh-eggs");
    expect(admin.updateProduct.mock.calls[0]![1]).toMatchObject({
      base_price: "4800.00",
      low_stock_threshold: 12,
      is_active: false,
    });
  });

  it("shows the running-low alert read-only to someone who cannot manage stock, and never sends it", async () => {
    role = "STAFF";
    without = ["inventory.manage"];
    const editor = await openEggs();
    await within(editor).findByLabelText(/^name/i);
    expect(within(editor).getByText("10")).toBeInTheDocument();
    expect(within(editor).queryByRole("spinbutton", { name: /running-low alert/i })).toBeNull();
    expect(within(editor).queryByRole("textbox", { name: /running-low alert/i })).toBeNull();

    await userEvent.click(within(editor).getByRole("button", { name: "Save product" }));
    await waitFor(() => expect(admin.updateProduct).toHaveBeenCalled());
    expect(admin.updateProduct.mock.calls[0]![1]).not.toHaveProperty("low_stock_threshold");
  });
});

describe("photos", () => {
  it("marks the main photo and makes another the main one", async () => {
    admin.setPrimaryImage.mockResolvedValue(SECOND);
    const editor = await openEggs();
    expect(await within(editor).findByText("Main photo")).toBeInTheDocument();

    await userEvent.click(within(editor).getByRole("button", { name: /make main\s*\(photo 2\)/i }));
    await waitFor(() => expect(admin.setPrimaryImage).toHaveBeenCalledWith("fresh-eggs", "i2"));
  });

  it("replaces the main photo after asking: the new one goes up as main, then the old one goes", async () => {
    const editor = await openEggs();
    const replace = await within(editor).findByLabelText(/replace the main photo/i);
    const file = new File(["x"], "eggs-new.webp", { type: "image/webp" });
    await userEvent.upload(replace, file);

    // Replacing removes the old photo, so it asks first (BF-1); Cancel sends nothing.
    let dialog = screen.getByRole("dialog", { name: /replace the main photo/i });
    expect(dialog).toHaveTextContent("Use eggs-new.webp as the main photo? The photo it replaces is removed.");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(admin.uploadProductImage).not.toHaveBeenCalled();

    await userEvent.upload(replace, file);
    dialog = screen.getByRole("dialog", { name: /replace the main photo/i });
    await userEvent.click(within(dialog).getByRole("button", { name: "Replace photo" }));

    await waitFor(() => expect(admin.deleteProductImage).toHaveBeenCalledWith("fresh-eggs", "i1"));
    expect(admin.uploadProductImage).toHaveBeenCalledWith("fresh-eggs", file, { altText: "Fresh Eggs", makePrimary: true });
    expect(admin.uploadProductImage.mock.invocationCallOrder[0]!).toBeLessThan(
      admin.deleteProductImage.mock.invocationCallOrder[0]!,
    );
  });

  it("keeps the old photo when the replacement fails to upload", async () => {
    const { ApiError } = await import("@kuyash/api/client");
    admin.uploadProductImage.mockRejectedValue(new ApiError("That file is not an image.", 400));
    const editor = await openEggs();
    await userEvent.upload(
      await within(editor).findByLabelText(/replace the main photo/i),
      new File(["x"], "notes.webp", { type: "image/webp" }),
    );
    await userEvent.click(
      within(screen.getByRole("dialog", { name: /replace the main photo/i })).getByRole("button", { name: "Replace photo" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("That file is not an image.");
    expect(admin.deleteProductImage).not.toHaveBeenCalled();
  });

  it("adds photos chosen or dropped on the drop area", async () => {
    const editor = await openEggs();
    const add = await within(editor).findByLabelText(/choose a file/i);
    const first = new File(["x"], "a.webp", { type: "image/webp" });
    await userEvent.upload(add, first);
    await waitFor(() => expect(admin.uploadProductImage).toHaveBeenCalledWith("fresh-eggs", first, { altText: "Fresh Eggs" }));

    const dropped = new File(["x"], "b.webp", { type: "image/webp" });
    fireEvent.drop(within(editor).getByRole("group", { name: /add a photo/i }), { dataTransfer: { files: [dropped] } });
    await waitFor(() => expect(admin.uploadProductImage).toHaveBeenCalledWith("fresh-eggs", dropped, { altText: "Fresh Eggs" }));
  });

  it("refuses a file over 10 MB before uploading it", async () => {
    const editor = await openEggs();
    const big = new File(["x"], "huge.jpg", { type: "image/jpeg" });
    Object.defineProperty(big, "size", { value: 11 * 1024 * 1024 });
    await userEvent.upload(await within(editor).findByLabelText(/choose a file/i), big);

    expect(await screen.findByRole("alert")).toHaveTextContent(/larger than 10 MB/);
    expect(admin.uploadProductImage).not.toHaveBeenCalled();
  });
});
