import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * The products screen's two deletes (BO-4): a product and one of its
 * photographs. Each asks first in a ConfirmDialog, not the browser's
 * confirm(), and Cancel deletes nothing.
 */

vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ isAuthenticated: true, isBackOffice: true, user: { role: "ADMIN" } }),
}));

const admin = vi.hoisted(() => ({
  listStaffProducts: vi.fn(),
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

const PRODUCT = {
  id: "p1", sku: "VEG-1", name: "Peppers", slug: "peppers", category: "vegetables",
  description: "", long_description: "", origin: "", size: "", freshness: "", storage: "",
  unit: "per kg", base_price: "3500.00", is_active: true, quantity_on_hand: 4, has_image: true, created_at: "",
};
const IMAGE = {
  id: "i1", image: "https://abcd.supabase.co/storage/v1/object/public/p/peppers.webp",
  alt_text: "Peppers", is_primary: true, sort_order: 0,
};

beforeEach(() => {
  Object.values(admin).forEach((fn) => fn.mockReset());
  admin.listStaffProducts.mockResolvedValue({ results: [PRODUCT], count: 1 });
  admin.listStaffCategories.mockResolvedValue([]);
  admin.listProductImages.mockResolvedValue([IMAGE]);
  admin.listTiers.mockResolvedValue([]);
  admin.deleteProduct.mockResolvedValue(undefined);
  admin.deleteProductImage.mockResolvedValue(undefined);
});

async function openPeppers() {
  render(<ProductImagesClient />);
  // The product list loads after a 300 ms debounce.
  await userEvent.click(await screen.findByRole("button", { name: /peppers/i }, { timeout: 3000 }));
  await screen.findByRole("heading", { name: "Peppers" });
}

describe("deleting on the products screen", () => {
  it("deletes a photograph only after confirming; Cancel deletes nothing", async () => {
    await openPeppers();
    const button = await screen.findByRole("button", { name: "Delete photograph" });

    await userEvent.click(button);
    let dialog = screen.getByRole("dialog", { name: "Delete photograph" });
    expect(dialog).toHaveTextContent("Delete this photograph?");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(admin.deleteProductImage).not.toHaveBeenCalled();

    await userEvent.click(button);
    dialog = screen.getByRole("dialog", { name: "Delete photograph" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete photograph" }));
    await waitFor(() => expect(admin.deleteProductImage).toHaveBeenCalledWith("peppers", "i1"));
  });

  it("deletes a product only after confirming; Cancel deletes nothing", async () => {
    await openPeppers();
    const button = screen.getByRole("button", { name: "Delete" });

    await userEvent.click(button);
    let dialog = screen.getByRole("dialog", { name: "Delete product" });
    expect(dialog).toHaveTextContent("Delete Peppers?");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(admin.deleteProduct).not.toHaveBeenCalled();

    await userEvent.click(button);
    dialog = screen.getByRole("dialog", { name: "Delete product" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete product" }));
    await waitFor(() => expect(admin.deleteProduct).toHaveBeenCalledWith("peppers"));
  });

  it("shows the server's refusal to delete a product that has been ordered", async () => {
    const { ApiError } = await import("@kuyash/api/client");
    admin.deleteProduct.mockRejectedValue(new ApiError("This product has orders. Retire it instead.", 400));
    await openPeppers();

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete product" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Retire it instead");
  });
});
