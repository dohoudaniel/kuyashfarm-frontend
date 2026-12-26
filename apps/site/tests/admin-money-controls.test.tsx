import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectAsksFirst } from "./confirm-delete";
import { abilitiesOf, appsOf } from "./accounts";

/**
 * AZ-1: prices, bulk tiers, tax, shipping and store settings are an
 * administrator's. The API refuses staff with a 403; the screens should not
 * offer a staff member a control that can only fail.
 */

let role: "STAFF" | "ADMIN" = "STAFF";
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ isAuthenticated: true, isBackOffice: true, user: { role, abilities: abilitiesOf(role), apps: appsOf(role) } }),
}));

const admin = {
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  uploadProductImage: vi.fn(),
  listTiers: vi.fn(),
  createTier: vi.fn(),
  deleteTier: vi.fn(),
  updateTier: vi.fn(),
};
vi.mock("@kuyash/api/admin", () => ({
  createProduct: (...a: unknown[]) => admin.createProduct(...a),
  updateProduct: (...a: unknown[]) => admin.updateProduct(...a),
  uploadProductImage: (...a: unknown[]) => admin.uploadProductImage(...a),
  listTiers: (...a: unknown[]) => admin.listTiers(...a),
  createTier: (...a: unknown[]) => admin.createTier(...a),
  deleteTier: (...a: unknown[]) => admin.deleteTier(...a),
  updateTier: (...a: unknown[]) => admin.updateTier(...a),
}));

const { ProductForm } = await import("@kuyash/backoffice/products/ProductForm");
const { BulkTiers } = await import("@kuyash/backoffice/products/BulkTiers");

const PRODUCT = {
  id: "p1",
  sku: "FRT-020",
  name: "Plantain",
  slug: "plantain",
  category: "fruit",
  description: "",
  long_description: "",
  origin: "",
  size: "",
  freshness: "",
  storage: "",
  unit: "per bunch",
  base_price: "3500.00",
  is_active: true,
  quantity_on_hand: 4,
  has_image: true,
  created_at: "2026-08-24T09:00:00Z",
  category_name: "Fruit",
  quantity_available: 4,
  stock_status: "LOW_STOCK" as const,
  low_stock_threshold: 10,
  primary_image: "https://cdn.example.test/plantain.jpg",
  updated_at: "2026-08-24T09:00:00Z",
  updated_by_name: null,
};
const CATEGORIES = [
  {
    id: "c1",
    name: "Fruit",
    slug: "fruit",
    description: "",
    image: null,
    sort_order: 0,
    product_count: 3,
    is_active: true,
  },
];
const TIER = { id: "t1", min_quantity: 10, price_per_unit: "3000.00", applies_to: "BOTH" };

beforeEach(() => {
  Object.values(admin).forEach((fn) => fn.mockReset());
  admin.listTiers.mockResolvedValue([TIER]);
  admin.updateProduct.mockResolvedValue(PRODUCT);
});

function form() {
  return render(
    <ProductForm product={PRODUCT} categories={CATEGORIES} onSaved={vi.fn()} onCancel={vi.fn()} />,
  );
}

describe("staff", () => {
  beforeEach(() => {
    role = "STAFF";
  });

  it("see the price but cannot edit it, and never send it", async () => {
    form();

    expect(screen.queryByRole("textbox", { name: /price/i })).toBeNull();
    expect(screen.getByText(/₦\s?3,500/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(admin.updateProduct).toHaveBeenCalled());
    expect(admin.updateProduct.mock.calls[0]![1]).not.toHaveProperty("base_price");
  });

  it("see bulk tiers without the controls to change them", async () => {
    render(<BulkTiers slug="plantain" unit="per bunch" />);

    expect(await screen.findByText(/10\+/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /add tier/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /remove/i })).toBeNull();
    expect(screen.getByText(/only an administrator/i)).toBeInTheDocument();
  });
});

describe("administrators", () => {
  beforeEach(() => {
    role = "ADMIN";
  });

  it("edit the price", () => {
    form();
    expect(screen.getByRole("textbox", { name: /price/i })).toHaveValue("3500.00");
  });

  it("manage bulk tiers", async () => {
    render(<BulkTiers slug="plantain" unit="per bunch" />);
    expect(await screen.findByRole("button", { name: /add tier/i })).toBeInTheDocument();
  });

  it("edit a tier in the same form (A4 FE-28)", async () => {
    admin.updateTier.mockResolvedValue({});
    render(<BulkTiers slug="plantain" unit="per bunch" />);
    await userEvent.click(await screen.findByRole("button", { name: /edit the 10\+ tier/i }));
    expect(screen.getByLabelText("From quantity")).toHaveValue("10");
    const price = screen.getByLabelText("Price each (₦)");
    await userEvent.clear(price);
    await userEvent.type(price, "2900.00");
    await userEvent.click(screen.getByRole("button", { name: "Save tier" }));
    await waitFor(() =>
      expect(admin.updateTier).toHaveBeenCalledWith("plantain", "t1", { min_quantity: 10, price_per_unit: "2900.00", applies_to: "BOTH" }),
    );
    expect(await screen.findByRole("button", { name: /add tier/i })).toBeInTheDocument();
  });

  it("are asked before a tier is removed, and Cancel or Escape send nothing (BF-1)", async () => {
    admin.deleteTier.mockResolvedValue(null);
    render(<BulkTiers slug="plantain" unit="per bunch" />);
    const button = await screen.findByRole("button", { name: /remove the 10\+ tier/i });

    await expectAsksFirst({
      open: () => userEvent.click(button),
      title: /remove this tier/i,
      says: [/remove the 10\+ tier at .*3,000.* each \(wholesale and distributor\)\?/i],
      confirm: /^remove tier$/i,
      call: admin.deleteTier,
      args: ["plantain", "t1"],
    });
  });
});
