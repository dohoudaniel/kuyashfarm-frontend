import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";
import { expectOnAdminTable } from "./admin-table";
import { abilitiesOf, appsOf } from "./accounts";

/**
 * The back-office screens that had no tests.
 *
 * Eleven of thirteen were untested. That is the state the delivery screens
 * were in when the end-to-end suite finally ran against them and found five
 * defects — including staff being unable to pack an order at all, because the
 * status dropdown offered payment statuses instead of order ones.
 *
 * These aim at the same class of thing: a control wired to the wrong field, a
 * refusal swallowed, a rule the server enforces that the UI quietly works
 * around.
 */

const admin = {
  // Products
  listStaffProducts: vi.fn(),
  listStaffCategories: vi.fn(),
  listProductImages: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  deleteProduct: vi.fn(),
  uploadProductImage: vi.fn(),
  setPrimaryImage: vi.fn(),
  deleteProductImage: vi.fn(),
  // Settings
  getSettings: vi.fn(),
  updateSettings: vi.fn(),
  listShippingRules: vi.fn(),
  createShippingRule: vi.fn(),
  deleteShippingRule: vi.fn(),
  createCategory: vi.fn(),
  deleteCategory: vi.fn(),
  // Inventory
  listInventory: vi.fn(),
  restock: vi.fn(),
  adjustStock: vi.fn(),
  // Staff invitations
  listInvitations: vi.fn(),
  invite: vi.fn(),
  revokeInvitation: vi.fn(),
  // Subscribers
  listSubscribers: vi.fn(),
  // Tax
  listTaxRules: vi.fn(),
  createTaxRule: vi.fn(),
  updateTaxRule: vi.fn(),
  // Delivery
  listRuns: vi.fn(),
  listDrivers: vi.fn(),
  planRun: vi.fn(),
  addStop: vi.fn(),
  startRun: vi.fn(),
  reorderStops: vi.fn(),
  removeStop: vi.fn(),
  cancelRun: vi.fn(),
  createDriver: vi.fn(),
  myRuns: vi.fn(),
  markDelivered: vi.fn(),
  markFailed: vi.fn(),
  // Academy
  listStaffClasses: vi.fn(),
  listInstructors: vi.fn(),
  createClass: vi.fn(),
  updateClass: vi.fn(),
  deleteClass: vi.fn(),
  createInstructor: vi.fn(),
  deleteInstructor: vi.fn(),
  listRegistrations: vi.fn(),
  markAttended: vi.fn(),
  // Programmes (Phase 4): the class screen loads them for its form.
  listStaffPrograms: vi.fn(),
};

// Listed explicitly, not proxied: a catch-all `get` also answers the probes
// Vitest makes on a module namespace, leaving every function undefined while
// the module still looks importable.
vi.mock("@kuyash/api/admin", () =>
  Object.fromEntries(
    Object.keys(admin).map((key) => [
      key,
      (...args: unknown[]) => admin[key as keyof typeof admin](...args),
    ]),
  ),
);

vi.mock("@kuyash/api/applications", () => ({
  listStates: () => Promise.resolve([{ id: "s1", name: "Lagos", code: "LA", zone: "SW" }]),
}));

let role = "ADMIN";
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({
    isLoading: false,
    isAuthenticated: true,
    isBackOffice: true,
    user: { role, full_name: "Ada", abilities: abilitiesOf(role), apps: appsOf(role) },
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/admin",
  useSearchParams: () => new URLSearchParams(),
}));

const SettingsClient = (await import("@kuyash/backoffice/settings/SettingsClient")).default;
const InventoryClient = (await import("@kuyash/backoffice/inventory/InventoryClient")).default;
const StaffClient = (await import("@kuyash/backoffice/staff/StaffClient")).default;
const SubscribersClient = (await import("@kuyash/backoffice/subscribers/SubscribersClient")).default;
const DeliveryClient = (await import("@kuyash/backoffice/delivery/DeliveryClient")).default;
const DriverClient = (await import("@kuyash/backoffice/driver/DriverClient")).default;
const { ProductForm } = await import("@kuyash/backoffice/products/ProductForm");
const { ManageClasses } = await import("@kuyash/backoffice/academy/ManageClasses");

const SETTINGS = {
  id: "1",
  free_shipping_threshold: "80000.00",
  default_currency: "NGN",
  support_email: "hello@kuyashfarms.com",
  support_phone: "08039876543",
  cod_enabled: true,
  guest_checkout_enabled: true,
  reservation_minutes: 30,
  registration_number: "",
  reconciliation_report_to: "",
  address: "",
  opening_hours: "",
  delivery_days: "",
  whatsapp_number: "",
  map_url: "",
  farm_size_hectares: null,
  area_in_use_hectares: null,
  team_size: 65,
  screen_houses: null,
  updated_at: new Date().toISOString(),
};

beforeEach(() => {
  vi.clearAllMocks();
  role = "ADMIN";
  admin.getSettings.mockResolvedValue(SETTINGS);
  admin.listShippingRules.mockResolvedValue([]);
  admin.listTaxRules.mockResolvedValue([]);
  admin.listStaffCategories.mockResolvedValue([]);
  admin.listInventory.mockResolvedValue({ results: [], count: 0 });
  admin.listInvitations.mockResolvedValue([]);
  admin.listSubscribers.mockResolvedValue({ results: [], count: 0 });
  admin.listRuns.mockResolvedValue([]);
  admin.listDrivers.mockResolvedValue([]);
  admin.listStaffClasses.mockResolvedValue({ results: [], count: 0 });
  admin.listInstructors.mockResolvedValue([]);
  admin.listStaffPrograms.mockResolvedValue([]);
  admin.myRuns.mockResolvedValue([]);
  admin.listStaffProducts.mockResolvedValue({ results: [], count: 0 });
});

describe("settings", () => {
  it("saves what the form shows, not what it loaded", async () => {
    // A form that posts its initial state back is indistinguishable from one
    // that works, until somebody changes a number and it does not stick.
    admin.updateSettings.mockResolvedValue(SETTINGS);
    render(<SettingsClient />);

    const threshold = await screen.findByLabelText(/free delivery from/i);
    await userEvent.clear(threshold);
    await userEvent.type(threshold, "50000");
    await userEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() =>
      expect(admin.updateSettings).toHaveBeenCalledWith(
        expect.objectContaining({ free_shipping_threshold: "50000" }),
      ),
    );
  });

  it("names the reconciliation reader and the registration number", async () => {
    // Launch checklist A and G: a named person reads the daily Paystack
    // report, and the RC number shows in the footer and terms.
    admin.updateSettings.mockResolvedValue(SETTINGS);
    render(<SettingsClient />);

    await userEvent.type(await screen.findByLabelText(/registration \(rc\) number/i), "RC 1234567");
    await userEvent.type(screen.getByLabelText(/reconciliation report to/i), "finance@example.com");
    await userEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() =>
      expect(admin.updateSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          registration_number: "RC 1234567",
          reconciliation_report_to: "finance@example.com",
        }),
      ),
    );
  });

  it("edits the address and opening hours the footer shows", async () => {
    // The footer reads both from the store settings, and Django Admin is off
    // in production: without these fields nobody could set them.
    admin.updateSettings.mockResolvedValue(SETTINGS);
    render(<SettingsClient />);

    await userEvent.type(await screen.findByLabelText(/^address/i), "Km 5, Keffi Road, Nasarawa");
    await userEvent.type(screen.getByLabelText(/opening hours/i), "Mon - Fri: 8:00 AM - 6:00 PM");
    await userEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() =>
      expect(admin.updateSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          address: "Km 5, Keffi Road, Nasarawa",
          opening_hours: "Mon - Fri: 8:00 AM - 6:00 PM",
        }),
      ),
    );
  });

  it("edits the delivery days the shop shows (SH-2)", async () => {
    // Product pages, the cart and checkout read it; without this field the
    // owner had no way to set it.
    admin.updateSettings.mockResolvedValue(SETTINGS);
    render(<SettingsClient />);

    await userEvent.type(await screen.findByLabelText(/delivery days/i), "Tuesdays and Fridays");
    await userEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() =>
      expect(admin.updateSettings).toHaveBeenCalledWith(
        expect.objectContaining({ delivery_days: "Tuesdays and Fridays" }),
      ),
    );
  });

  it("edits the WhatsApp number and the map link (HN-2)", async () => {
    admin.updateSettings.mockResolvedValue(SETTINGS);
    render(<SettingsClient />);

    await userEvent.type(await screen.findByLabelText(/whatsapp number/i), "+2349028991521");
    await userEvent.type(screen.getByLabelText(/map link/i), "https://maps.google.com/?q=Uke+Karu");
    await userEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() =>
      expect(admin.updateSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          whatsapp_number: "+2349028991521",
          map_url: "https://maps.google.com/?q=Uke+Karu",
        }),
      ),
    );
  });

  it("edits the farm facts, and an emptied fact is sent as unset (HN-1)", async () => {
    // A fact that is not set is shown nowhere on the site, so clearing the
    // box must clear the value, not send an empty string the API refuses.
    admin.updateSettings.mockResolvedValue(SETTINGS);
    render(<SettingsClient />);

    await userEvent.type(await screen.findByLabelText(/farm size/i), "56");
    await userEvent.type(screen.getByLabelText(/area in use/i), "25.5");
    await userEvent.clear(screen.getByLabelText(/team size/i));
    await userEvent.type(screen.getByLabelText(/screen houses/i), "13");
    await userEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() =>
      expect(admin.updateSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          farm_size_hectares: "56",
          area_in_use_hectares: "25.5",
          team_size: null,
          screen_houses: 13,
        }),
      ),
    );
  });

  it("shows the server's refusal of an unknown state verbatim", async () => {
    // The server's message names the cause — a rule for a state that does not
    // exist never applies and is never reported. Anything invented here would
    // be vaguer than the truth.
    admin.createShippingRule.mockRejectedValue(
      new ApiError("We don't recognise that state.", 400),
    );
    render(<SettingsClient />);

    // Scoped by id: the settings screen has more than one "Name" field now
    // that tax rates live on it too.
    await userEvent.type(
      await screen.findByLabelText(/^name/i, { selector: "#rule_name" }),
      "Typo rule",
    );
    await userEvent.type(screen.getByLabelText(/fee/i), "1000");
    await userEvent.click(screen.getByRole("button", { name: /add rule/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/don't recognise that state/i);
  });

  it("offers states from the list rather than a free-text box", async () => {
    // Free text means the lookup matches nothing, the rule never fires, and
    // the customer is quietly charged the nationwide rate.
    render(<SettingsClient />);

    const state = await screen.findByLabelText(/^state$/i);
    expect(state.tagName).toBe("SELECT");
  });

  it("takes a tax rate as a percentage and stores it as a fraction", async () => {
    /*
     * The server refuses anything above 1 — a rate is 0.075, not 7.5. People
     * talk in percentages, so the form takes one and converts. Without that,
     * typing the number everybody says gives a 400 that reads like a bug.
     */
    admin.createTaxRule.mockResolvedValue({});
    render(<SettingsClient />);

    await userEvent.type(await screen.findByLabelText(/rate \(%\)/i), "7.5");
    await userEvent.type(screen.getByLabelText(/^name/i, { selector: "#tax_name" }), "VAT");
    await userEvent.type(screen.getByLabelText(/applies from/i), "2026-01-01");
    await userEvent.click(screen.getByRole("button", { name: /add rate/i }));

    await waitFor(() =>
      expect(admin.createTaxRule).toHaveBeenCalledWith(
        expect.objectContaining({ rate: "0.075" }),
      ),
    );
  });

  it("offers to end-date a current rate rather than delete it", async () => {
    // Deleting one leaves historic orders with a tax figure nothing explains.
    admin.listTaxRules.mockResolvedValue([
      { id: "t1", name: "VAT", rate: "0.0750", effective_from: "2026-01-01",
        effective_to: null, is_active: true },
    ]);
    render(<SettingsClient />);

    expect(await screen.findByRole("button", { name: /end it/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /delete vat/i })).not.toBeInTheDocument();
  });

  describe("ending a rate", () => {
    const current = [
      { id: "t1", name: "VAT", rate: "0.0750", effective_from: "2026-01-01",
        effective_to: null, is_active: true },
    ];

    it("takes the end date in a field, not the browser's prompt, and sends it", async () => {
      admin.listTaxRules.mockResolvedValue(current);
      admin.updateTaxRule.mockResolvedValue({});
      const native = vi.spyOn(window, "prompt");
      render(<SettingsClient />);

      await userEvent.click(await screen.findByRole("button", { name: /end it/i }));
      const form = screen.getByRole("form", { name: /end vat/i });
      const date = within(form).getByLabelText(/end date/i);
      expect(date).toHaveFocus();
      expect(date).toHaveAttribute("type", "date");

      await userEvent.type(date, "2026-12-31");
      await userEvent.click(within(form).getByRole("button", { name: /^end rate$/i }));

      await waitFor(() => expect(admin.updateTaxRule).toHaveBeenCalledWith("t1", { effective_to: "2026-12-31" }));
      expect(native).not.toHaveBeenCalled();
      native.mockRestore();
    });

    it("sends nothing without a date", async () => {
      admin.listTaxRules.mockResolvedValue(current);
      render(<SettingsClient />);

      await userEvent.click(await screen.findByRole("button", { name: /end it/i }));
      await userEvent.click(screen.getByRole("button", { name: /^end rate$/i }));

      expect(admin.updateTaxRule).not.toHaveBeenCalled();
    });

    it("sends nothing when cancelled, and gives focus back to the button", async () => {
      admin.listTaxRules.mockResolvedValue(current);
      render(<SettingsClient />);

      const opener = await screen.findByRole("button", { name: /end it/i });
      await userEvent.click(opener);
      await userEvent.type(screen.getByLabelText(/end date/i), "2026-12-31");
      await userEvent.click(screen.getByRole("button", { name: /^cancel$/i }));

      expect(screen.queryByLabelText(/end date/i)).not.toBeInTheDocument();
      expect(admin.updateTaxRule).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: /end it/i })).toHaveFocus();
    });

    it("closes on Escape and sends nothing", async () => {
      admin.listTaxRules.mockResolvedValue(current);
      render(<SettingsClient />);

      await userEvent.click(await screen.findByRole("button", { name: /end it/i }));
      await userEvent.keyboard("{Escape}");

      expect(screen.queryByLabelText(/end date/i)).not.toBeInTheDocument();
      expect(admin.updateTaxRule).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: /end it/i })).toHaveFocus();
    });
  });
});

describe("the product form", () => {
  const categories = [
    { id: "c1", name: "Vegetables", slug: "vegetables", description: "", image: null,
      sort_order: 0, is_active: true, product_count: 0 },
  ];

  it("has no stock field", async () => {
    /*
     * Stock belongs to the append-only ledger, so every unit has a movement
     * explaining where it came from. A quantity box here is exactly the box
     * somebody would expect to find, and it would be the first hole in that.
     */
    render(
      <ProductForm categories={categories} onSaved={vi.fn()} onCancel={vi.fn()} />,
    );

    expect(screen.queryByLabelText(/quantity|stock on hand|opening/i)).not.toBeInTheDocument();
  });

  it("refuses a price of zero before calling the API", async () => {
    render(<ProductForm categories={categories} onSaved={vi.fn()} onCancel={vi.fn()} />);

    await userEvent.type(screen.getByLabelText(/^name/i), "Peppers");
    await userEvent.type(screen.getByLabelText(/sku/i), "VEG-1");
    await userEvent.selectOptions(screen.getByLabelText(/category/i), "vegetables");
    await userEvent.type(screen.getByLabelText(/what one unit is/i), "per kg");
    await userEvent.type(screen.getByLabelText(/price/i), "0");
    await userEvent.click(screen.getByRole("button", { name: /create product/i }));

    expect(admin.createProduct).not.toHaveBeenCalled();
  });

  it("sends the category slug the API expects", async () => {
    admin.createProduct.mockResolvedValue({ slug: "peppers", name: "Peppers" });
    render(<ProductForm categories={categories} onSaved={vi.fn()} onCancel={vi.fn()} />);

    await userEvent.type(screen.getByLabelText(/^name/i), "Peppers");
    await userEvent.type(screen.getByLabelText(/sku/i), "VEG-1");
    await userEvent.selectOptions(screen.getByLabelText(/category/i), "vegetables");
    await userEvent.type(screen.getByLabelText(/what one unit is/i), "per kg");
    await userEvent.type(screen.getByLabelText(/price/i), "3500.00");
    await userEvent.click(screen.getByRole("button", { name: /create product/i }));

    await waitFor(() =>
      expect(admin.createProduct).toHaveBeenCalledWith(
        expect.objectContaining({ category: "vegetables" }),
      ),
    );
  });

  it("shows the current stock read-only when editing", async () => {
    const product = {
      id: "p1", sku: "VEG-1", name: "Peppers", slug: "peppers", category: "vegetables",
      description: "", long_description: "", origin: "", size: "", freshness: "", storage: "", unit: "per kg", base_price: "3500.00",
      is_active: true, quantity_on_hand: 42, has_image: false, created_at: "",
      category_name: "Vegetables", quantity_available: 42, stock_status: "IN_STOCK" as const,
      low_stock_threshold: 10, primary_image: null, updated_at: "", updated_by_name: null,
    };

    render(<ProductForm product={product} categories={categories} onSaved={vi.fn()} onCancel={vi.fn()} />);

    // Visible, so the person editing knows it — but not typeable, which says
    // more clearly than a label that it is derived.
    expect(screen.getByText(/42/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: /stock/i })).not.toBeInTheDocument();
  });
});

describe("inventory", () => {
  // The API's row (schema `Inventory`): an `id`, and no `product` field. The
  // fixture used to carry a `product` the API never sends, which hid a crash
  // on the real screen. `product_slug` comes with the backend fix that adds
  // it (restock and adjust address a product by slug).
  const row = {
    id: "inv-1", product_name: "Tomatoes", product_slug: "tomatoes", sku: "VEG-1",
    quantity_on_hand: 40, quantity_reserved: 3, quantity_available: 37,
    low_stock_threshold: 10, reorder_point: 10, stock_status: "IN_STOCK",
    needs_reorder: false, last_restocked_at: null,
  };

  it("renders the API's rows, and opens a form under one row only", async () => {
    const eggs = { ...row, id: "inv-2", product_name: "Eggs", product_slug: "eggs", sku: "EGG-1" };
    admin.listInventory.mockResolvedValue({ results: [row, eggs], count: 2 });
    render(<InventoryClient />);

    await screen.findByText("Tomatoes");
    expect(screen.getByText("Eggs")).toBeInTheDocument();
    const [tomatoesRestock] = screen.getAllByRole("button", { name: /restock/i });
    await userEvent.click(tomatoesRestock!);
    expect(screen.getAllByRole("textbox", { name: /how many/i })).toHaveLength(1);
    expect(tomatoesRestock).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByRole("button", { name: /restock/i })[1]).toHaveAttribute("aria-expanded", "false");
  });

  it("is on AdminTable, with the stock form in the product's own row group (BF-3)", async () => {
    const eggs = { ...row, id: "inv-2", product_name: "Eggs", product_slug: "eggs", sku: "EGG-1" };
    admin.listInventory.mockResolvedValue({ results: [row, eggs], count: 2 });
    render(<InventoryClient />);

    const table = await expectOnAdminTable("Stock levels", [
      "Product",
      "On hand",
      "Reserved",
      "Available",
      "Status",
      "Actions",
    ]);
    await userEvent.click(within(table).getAllByRole("button", { name: /adjust/i })[1]!);
    const form = within(table).getByRole("form", { name: "Adjust stock: Eggs" });
    // A full-width row under Eggs on a computer, inside Eggs' card on a
    // phone: one group, named by the product.
    const detail = form.closest('[role="row"]') as HTMLElement;
    expect(within(detail).getAllByRole("cell")[0]).toHaveAttribute("colspan", "6");
    const group = detail.closest('[role="rowgroup"]') as HTMLElement;
    expect(group).toHaveAccessibleName(/^Eggs/);
    expect(within(group).queryByText("Tomatoes")).not.toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    expect(within(table).queryByRole("form")).not.toBeInTheDocument();
    expect(admin.adjustStock).not.toHaveBeenCalled();
  });

  it("keeps restock and adjust as different actions", async () => {
    // Restock adds a delivery; adjust sets an absolute figure after a
    // stocktake. Collapsing them is how a ledger stops explaining anything.
    admin.listInventory.mockResolvedValue({ results: [row], count: 1 });
    render(<InventoryClient />);

    await screen.findByText("Tomatoes");
    expect(screen.getByRole("button", { name: /restock/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /adjust/i })).toBeInTheDocument();
  });

  it("refuses a non-numeric restock without calling the API", async () => {
    admin.listInventory.mockResolvedValue({ results: [row], count: 1 });
    render(<InventoryClient />);

    await userEvent.click(await screen.findByRole("button", { name: /restock/i }));
    await userEvent.type(screen.getByLabelText("How many Tomatoes arrived?"), "lots");
    await userEvent.click(screen.getByRole("button", { name: "Record delivery" }));

    expect(admin.restock).not.toHaveBeenCalled();
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a whole number greater than zero.");
  });

  // The browser's prompt() is gone (BO-4): an inline form opens instead, and
  // sends exactly the call the prompt's answer used to.
  it("restocks from an inline form that takes focus", async () => {
    admin.listInventory.mockResolvedValue({ results: [row], count: 1 });
    admin.restock.mockResolvedValue({});
    const prompts = vi.spyOn(window, "prompt");
    render(<InventoryClient />);

    await userEvent.click(await screen.findByRole("button", { name: /restock/i }));
    const field = screen.getByLabelText("How many Tomatoes arrived?");
    expect(field).toHaveFocus();
    await userEvent.type(field, "40");
    await userEvent.click(screen.getByRole("button", { name: "Record delivery" }));

    await waitFor(() => expect(admin.restock).toHaveBeenCalledWith("tomatoes", 40, "Restocked from the back office", expect.any(String)));
    expect(prompts).not.toHaveBeenCalled();
    prompts.mockRestore();
  });

  it("sends nothing when a restock is left empty, cancelled or escaped, and gives focus back", async () => {
    admin.listInventory.mockResolvedValue({ results: [row], count: 1 });
    render(<InventoryClient />);
    const opener = await screen.findByRole("button", { name: /restock/i });

    await userEvent.click(opener);
    await userEvent.click(screen.getByRole("button", { name: "Record delivery" }));
    expect(admin.restock).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText("How many Tomatoes arrived?"), "12");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByLabelText("How many Tomatoes arrived?")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();

    await userEvent.click(opener);
    await userEvent.type(screen.getByLabelText("How many Tomatoes arrived?"), "12{Escape}");
    expect(screen.queryByLabelText("How many Tomatoes arrived?")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
    expect(admin.restock).not.toHaveBeenCalled();
  });

  it("adjusts to an absolute count from an inline form, starting at the count on hand", async () => {
    admin.listInventory.mockResolvedValue({ results: [row], count: 1 });
    admin.adjustStock.mockResolvedValue({});
    render(<InventoryClient />);

    await userEvent.click(await screen.findByRole("button", { name: /adjust/i }));
    const form = screen.getByRole("form", { name: /adjust stock/i });
    const field = within(form).getByLabelText("Counted how many Tomatoes?");
    expect(field).toHaveFocus();
    expect(field).toHaveValue("40");
    expect(form).toHaveTextContent("This sets the figure absolutely, it does not add.");

    await userEvent.clear(field);
    await userEvent.type(field, "-1");
    await userEvent.click(within(form).getByRole("button", { name: "Adjust stock" }));
    expect(admin.adjustStock).not.toHaveBeenCalled();
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a whole number of zero or more.");

    await userEvent.clear(field);
    await userEvent.type(field, "37");
    await userEvent.click(within(form).getByRole("button", { name: "Adjust stock" }));
    await waitFor(() => expect(admin.adjustStock).toHaveBeenCalledWith("tomatoes", 37, 40, "Stocktake correction"));
  });

  it("says what orders hold, and refuses a count below it in the form (P8-F-7)", async () => {
    admin.listInventory.mockResolvedValue({ results: [row], count: 1 });
    render(<InventoryClient />);

    await userEvent.click(await screen.findByRole("button", { name: /adjust/i }));
    const form = screen.getByRole("form", { name: /adjust stock/i });
    expect(form).toHaveTextContent("3 are held for orders, so the count cannot go below 3.");

    const field = within(form).getByLabelText("Counted how many Tomatoes?");
    await userEvent.clear(field);
    await userEvent.type(field, "2");
    await userEvent.click(within(form).getByRole("button", { name: "Adjust stock" }));

    expect(admin.adjustStock).not.toHaveBeenCalled();
    const alert = await within(form).findByRole("alert");
    expect(alert).toHaveTextContent(
      "3 Tomatoes are held for orders, so the count cannot go below 3. Cancel or fulfil those orders first.",
    );
    expect(alert.textContent).not.toMatch(/-\d/);
  });

  it("sends nothing when an adjustment is cancelled", async () => {
    admin.listInventory.mockResolvedValue({ results: [row], count: 1 });
    render(<InventoryClient />);
    const opener = await screen.findByRole("button", { name: /adjust/i });

    await userEvent.click(opener);
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(admin.adjustStock).not.toHaveBeenCalled();
    expect(opener).toHaveFocus();
  });

  it("shows reserved separately from available", async () => {
    // Reserved units are in baskets mid-checkout. Showing only one number
    // makes a normal state look like a discrepancy.
    admin.listInventory.mockResolvedValue({ results: [row], count: 1 });
    render(<InventoryClient />);

    await screen.findByText("Tomatoes");
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("37")).toBeInTheDocument();
  });
});

describe("staff invitations", () => {
  it("never renders a token", async () => {
    // Every staff member can read this list. A token on it would let any of
    // them accept an invitation addressed to somebody else — including one
    // granting administrator.
    admin.listInvitations.mockResolvedValue([
      { id: "i1", email: "new@kuyashfarms.com", role: "ADMIN", status: "PENDING",
        invited_by_email: "ada@kuyashfarms.com", expires_at: new Date().toISOString(),
        accepted_at: null, revoked_at: null, created_at: new Date().toISOString() },
    ]);
    render(<StaffClient />);

    await screen.findByText("new@kuyashfarms.com");
    expect(document.body.textContent).not.toMatch(/token/i);
  });

  it("names who sent an invitation, by name when there is one (P8-F-12)", async () => {
    admin.listInvitations.mockResolvedValue([
      { id: "i1", email: "new@kuyashfarms.com", role: "STAFF", status: "PENDING",
        invited_by_email: "ada@kuyashfarms.com", invited_by_name: "Ada Obi", expires_at: new Date().toISOString(),
        accepted_at: null, revoked_at: null, created_at: new Date().toISOString() },
    ]);
    render(<StaffClient />);

    await screen.findByText("new@kuyashfarms.com");
    expect(screen.getByText("Ada Obi")).toBeInTheDocument();
    expect(screen.queryByText("ada@kuyashfarms.com")).toBeNull();
  });

  it("only offers to withdraw an invitation that is still pending", async () => {
    admin.listInvitations.mockResolvedValue([
      { id: "i1", email: "used@kuyashfarms.com", role: "STAFF", status: "ACCEPTED",
        invited_by_email: null, expires_at: new Date().toISOString(),
        accepted_at: new Date().toISOString(), revoked_at: null,
        created_at: new Date().toISOString() },
    ]);
    render(<StaffClient />);

    await screen.findByText("used@kuyashfarms.com");
    expect(screen.queryByRole("button", { name: /withdraw/i })).not.toBeInTheDocument();
  });

  describe("withdrawing an invitation", () => {
    const pending = [
      { id: "i1", email: "new@kuyashfarms.com", role: "STAFF", status: "PENDING",
        invited_by_email: null, expires_at: new Date().toISOString(),
        accepted_at: null, revoked_at: null, created_at: new Date().toISOString() },
    ];

    it("asks in a dialog first, then withdraws", async () => {
      admin.listInvitations.mockResolvedValue(pending);
      admin.revokeInvitation.mockResolvedValue({});
      const native = vi.spyOn(window, "confirm");
      render(<StaffClient />);

      await userEvent.click(await screen.findByRole("button", { name: /withdraw/i }));
      const dialog = await screen.findByRole("dialog", { name: /withdraw/i });
      expect(dialog).toHaveTextContent(/new@kuyashfarms.com/);
      expect(admin.revokeInvitation).not.toHaveBeenCalled();

      await userEvent.click(within(dialog).getByRole("button", { name: /^withdraw invitation$/i }));
      await waitFor(() => expect(admin.revokeInvitation).toHaveBeenCalledWith("i1"));
      expect(await screen.findByText(/link no longer works/i)).toBeInTheDocument();
      expect(native).not.toHaveBeenCalled();
      native.mockRestore();
    });

    it("withdraws nothing when the dialog is cancelled", async () => {
      admin.listInvitations.mockResolvedValue(pending);
      render(<StaffClient />);

      await userEvent.click(await screen.findByRole("button", { name: /withdraw/i }));
      await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: /^cancel$/i }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(admin.revokeInvitation).not.toHaveBeenCalled();
    });
  });

  it("refuses a malformed address without calling the API", async () => {
    render(<StaffClient />);

    await userEvent.type(await screen.findByLabelText(/email address/i), "not-an-email");
    await userEvent.click(screen.getByRole("button", { name: /send invitation/i }));

    expect(admin.invite).not.toHaveBeenCalled();
  });
});

describe("subscribers", () => {
  it("offers no way to add one", async () => {
    /*
     * Every row is supposed to be evidence that a mailbox owner opened a
     * confirmation link. A form that lets staff type an address straight in as
     * subscribed destroys that quietly — it only surfaces later, as a spam
     * complaint against the domain that also sends order receipts.
     */
    render(<SubscribersClient />);

    await screen.findByText(/nobody has signed up yet/i);
    expect(screen.queryByRole("button", { name: /add subscriber|new subscriber/i })).toBeNull();
  });

  it("distinguishes confirmed from awaiting confirmation", async () => {
    admin.listSubscribers.mockResolvedValue({
      results: [
        { id: "s1", email: "yes@example.com", status: "SUBSCRIBED", source: "academy",
          confirmed_at: new Date().toISOString(), unsubscribed_at: null, created_at: "" },
        { id: "s2", email: "no@example.com", status: "PENDING", source: "academy",
          confirmed_at: null, unsubscribed_at: null, created_at: "" },
      ],
      count: 2,
    });
    render(<SubscribersClient />);

    // A pending row is not on the list and must not be mailed. The count is
    // split across elements (`<strong>1</strong> confirmed of 2`), so match on
    // the container's text rather than a single node.
    await screen.findByText("yes@example.com");
    // `selector` narrows to the summary paragraph: a bare text matcher walks
    // up and matches every ancestor whose textContent happens to contain it.
    const summary = screen.getByText(/confirmed of/i, { selector: "p" });
    expect(summary.textContent).toMatch(/1\s*confirmed of\s*2/);
  });

  it("is on AdminTable, each address a card on a phone (BF-3)", async () => {
    admin.listSubscribers.mockResolvedValue({
      results: [
        { id: "s1", email: "yes@example.com", status: "SUBSCRIBED", source: "",
          confirmed_at: null, unsubscribed_at: null, created_at: "" },
      ],
      count: 1,
    });
    render(<SubscribersClient />);

    const table = await expectOnAdminTable("Subscribers", ["Email", "Status", "Signed up via", "Confirmed"]);
    expect(within(table).getByRole("cell", { name: "yes@example.com" })).toBeInTheDocument();
    expect(within(table).getByRole("cell", { name: "Not yet" })).toBeInTheDocument();
    expect(within(table).getByRole("cell", { name: "—" })).toBeInTheDocument();
  });
});

describe("delivery dispatch", () => {
  it("will not start a run with nothing loaded", async () => {
    // Sending a driver out empty is a mistake worth catching at the gate.
    admin.listDrivers.mockResolvedValue([
      { id: "d1", full_name: "Musa Bello", phone: "08039876543",
        vehicle_registration: "LAG-244", vehicle_description: "", is_active: true },
    ]);
    admin.listRuns.mockResolvedValue([
      { id: "r1", driver: "d1", driver_name: "Musa Bello", scheduled_for: "2026-08-05", name: "", departs_at: null,
        status: "PLANNED", started_at: null, completed_at: null, notes: "",
        stops: [], stop_count: 0 },
    ]);
    render(<DeliveryClient />);

    expect(await screen.findByRole("button", { name: /start run/i })).toBeDisabled();
  });

  it("says a failed stop needs rebooking rather than looking finished", async () => {
    // The goods came back and the order is still owed. "Failed" reads as
    // finished-with unless the screen says otherwise.
    admin.listRuns.mockResolvedValue([
      { id: "r1", driver: "d1", driver_name: "Musa", scheduled_for: "2026-08-05", name: "", departs_at: null,
        status: "OUT", started_at: null, completed_at: null, notes: "", stop_count: 1,
        stops: [{ id: "st1", order_number: "KF-1", sequence: 0, status: "FAILED",
          recipient_name: "Ada", address: "22 Awolowo Road", phone: "08039876543",
          delivered_at: null, received_by: "", failure_reason: "Nobody home", notes: "" }] },
    ]);
    render(<DeliveryClient />);

    expect(await screen.findByText(/needs rebooking/i)).toBeInTheDocument();
  });

  it("leaves adding a driver to an administrator (spec 24, decision 4)", async () => {
    role = "STAFF";
    admin.listDrivers.mockResolvedValue([]);
    admin.listRuns.mockResolvedValue([]);
    render(<DeliveryClient />);

    expect(
      await screen.findByText("No drivers yet. You can plan a run now; an administrator adds drivers."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^add driver$/i })).not.toBeInTheDocument();
  });

  it("adds a driver from an inline form, with the same request as before", async () => {
    admin.createDriver.mockResolvedValue({});
    render(<DeliveryClient />);

    const opener = await screen.findByRole("button", { name: /^add driver$/i });
    await userEvent.click(opener);
    const form = screen.getByRole("form", { name: /add a driver/i });
    expect(within(form).getByLabelText(/full name/i)).toHaveFocus();
    await userEvent.type(within(form).getByLabelText(/full name/i), "Musa Bello");
    await userEvent.type(within(form).getByLabelText(/phone/i), "08039876543");
    await userEvent.click(within(form).getByRole("button", { name: "Add driver" }));

    await waitFor(() =>
      expect(admin.createDriver).toHaveBeenCalledWith({
        full_name: "Musa Bello", phone: "08039876543", vehicle_registration: "",
      }),
    );
  });

  it("refuses a driver with no name or a bad phone, and sends nothing", async () => {
    render(<DeliveryClient />);

    await userEvent.click(await screen.findByRole("button", { name: /^add driver$/i }));
    const form = screen.getByRole("form", { name: /add a driver/i });
    await userEvent.click(within(form).getByRole("button", { name: "Add driver" }));
    expect(admin.createDriver).not.toHaveBeenCalled();

    await userEvent.type(within(form).getByLabelText(/full name/i), "Musa Bello");
    await userEvent.type(within(form).getByLabelText(/phone/i), "12");
    await userEvent.click(within(form).getByRole("button", { name: "Add driver" }));
    expect(admin.createDriver).not.toHaveBeenCalled();
    expect(within(form).getAllByRole("alert").length).toBeGreaterThan(0);
  });

  it("sends nothing when adding a driver is cancelled, and gives focus back", async () => {
    render(<DeliveryClient />);

    const opener = await screen.findByRole("button", { name: /^add driver$/i });
    await userEvent.click(opener);
    await userEvent.type(screen.getByLabelText(/full name/i), "Musa Bello");
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("form", { name: /add a driver/i })).toBeNull();
    expect(opener).toHaveFocus();
    expect(admin.createDriver).not.toHaveBeenCalled();
  });

  it("loads an order onto a planned run from an inline form", async () => {
    admin.addStop.mockResolvedValue({});
    admin.listRuns.mockResolvedValue([
      { id: "r1", driver: "d1", driver_name: "Musa Bello", scheduled_for: "2026-08-05", name: "", departs_at: null,
        status: "PLANNED", started_at: null, completed_at: null, notes: "",
        stops: [], stop_count: 0 },
    ]);
    render(<DeliveryClient />);

    const opener = await screen.findByRole("button", { name: /load an order/i });
    await userEvent.click(opener);
    const form = screen.getByRole("form", { name: /load an order/i });
    const field = within(form).getByLabelText(/order number/i);
    expect(field).toHaveFocus();

    // Empty sends nothing, as an empty prompt did.
    await userEvent.click(within(form).getByRole("button", { name: "Load order" }));
    expect(admin.addStop).not.toHaveBeenCalled();

    await userEvent.type(field, " KF-1001 ");
    await userEvent.click(within(form).getByRole("button", { name: "Load order" }));
    await waitFor(() => expect(admin.addStop).toHaveBeenCalledWith("r1", "KF-1001"));
  });

  // P8-G-2: an order loaded by mistake, and a run planned by mistake, can be
  // undone while the run is still planned.
  const plannedWithStop = (status = "PLANNED") => ({
    id: "r1", driver: "d1", driver_name: "Musa Bello", scheduled_for: "2026-08-05", name: "", departs_at: null,
    status, started_at: null, completed_at: null, notes: "", stop_count: 1,
    stops: [{ id: "st1", order_number: "KF-1", sequence: 0, status: "PENDING",
      recipient_name: "Ada", address: "22 Awolowo Road", phone: "08039876543",
      delivered_at: null, received_by: "", failure_reason: "", notes: "" }],
  });

  it("takes an order off a planned run (P8-G-2)", async () => {
    admin.removeStop.mockResolvedValue(null);
    admin.listRuns.mockResolvedValue([plannedWithStop()]);
    render(<DeliveryClient />);

    await userEvent.click(await screen.findByRole("button", { name: "Take KF-1 off the run" }));
    // Every back-office delete asks first (BF-1).
    const dialog = await screen.findByRole("dialog");
    expect(admin.removeStop).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Take it off" }));

    await waitFor(() => expect(admin.removeStop).toHaveBeenCalledWith("r1", "st1"));
    expect(await screen.findByText(/KF-1 is off the run/i)).toBeInTheDocument();
  });

  it("offers no taking off or cancelling once the van has left (P8-G-2)", async () => {
    admin.listRuns.mockResolvedValue([plannedWithStop("OUT")]);
    render(<DeliveryClient />);

    expect(await screen.findByText("KF-1")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /off the run/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /cancel run/i })).toBeNull();
  });

  it("cancels a planned run after asking (P8-G-2)", async () => {
    admin.cancelRun.mockResolvedValue({});
    admin.listRuns.mockResolvedValue([plannedWithStop()]);
    render(<DeliveryClient />);

    await userEvent.click(await screen.findByRole("button", { name: /cancel run/i }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/1 order comes off it/i)).toBeInTheDocument();
    expect(admin.cancelRun).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel run" }));
    await waitFor(() => expect(admin.cancelRun).toHaveBeenCalledWith("r1"));
  });

  it("keeps the run when cancelling is called off (P8-G-2)", async () => {
    admin.listRuns.mockResolvedValue([plannedWithStop()]);
    render(<DeliveryClient />);

    await userEvent.click(await screen.findByRole("button", { name: /cancel run/i }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Keep it" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(admin.cancelRun).not.toHaveBeenCalled();
  });

  it("does not list cancelled runs (P8-G-2)", async () => {
    admin.listRuns.mockResolvedValue([{ ...plannedWithStop("CANCELLED"), stops: [], stop_count: 0, name: "Dropped run" }]);
    render(<DeliveryClient />);

    expect(await screen.findByText("No runs yet.")).toBeInTheDocument();
    expect(screen.queryByText(/Dropped run/)).toBeNull();
  });

  it("sends nothing when loading an order is cancelled", async () => {
    admin.listRuns.mockResolvedValue([
      { id: "r1", driver: "d1", driver_name: "Musa Bello", scheduled_for: "2026-08-05", name: "", departs_at: null,
        status: "PLANNED", started_at: null, completed_at: null, notes: "",
        stops: [], stop_count: 0 },
    ]);
    render(<DeliveryClient />);

    const opener = await screen.findByRole("button", { name: /load an order/i });
    await userEvent.click(opener);
    await userEvent.type(screen.getByLabelText(/order number/i), "KF-1001");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(opener).toHaveFocus();
    expect(admin.addStop).not.toHaveBeenCalled();
  });
});

describe("delivery results where the action is (P8-F-6)", () => {
  // Every result went to the banner at the top of Delivery, a screen above
  // the run; a refused load also closed the form and lost the order number,
  // and every reload swapped the page for a spinner, jumping to the top
  // (Phase 8 audit, 11 December 2026).
  const planned = (stops: unknown[] = []) => ({
    id: "r1", driver: "d1", driver_name: "Musa Bello", scheduled_for: "2026-08-05", name: "Run 1", departs_at: null,
    status: "PLANNED", started_at: null, completed_at: null, notes: "", stops, stop_count: stops.length,
  });
  const STOP = { id: "st1", order_number: "KF-1", sequence: 0, status: "PENDING",
    recipient_name: "Ada", address: "22 Awolowo Road", phone: "08039876543",
    delivered_at: null, received_by: "", failure_reason: "", notes: "" };

  it("keeps a refused load's form open with the number, and says why inside it", async () => {
    admin.listRuns.mockResolvedValue([planned()]);
    admin.addStop.mockRejectedValue(
      new ApiError("Order KF-9 is not ready to go out (it is cancelled).", 400),
    );
    render(<DeliveryClient />);
    await userEvent.click(await screen.findByRole("button", { name: /load an order/i }));
    const form = screen.getByRole("form", { name: /load an order/i });
    await userEvent.type(within(form).getByLabelText(/order number/i), "KF-9");
    await userEvent.click(within(form).getByRole("button", { name: "Load order" }));

    expect(await within(form).findByRole("alert")).toHaveTextContent(/not ready to go out/);
    expect(within(form).getByLabelText(/order number/i)).toHaveValue("KF-9");
  });

  it("reports a refused start on the run's own card", async () => {
    admin.listDrivers.mockResolvedValue([
      { id: "d1", full_name: "Musa Bello", phone: "08039876543",
        vehicle_registration: "", vehicle_description: "", is_active: true, login_email: null },
    ]);
    admin.listRuns.mockResolvedValue([planned([STOP])]);
    admin.startRun.mockRejectedValue(new ApiError("KF-1 is not packed yet.", 400));
    render(<DeliveryClient />);
    await userEvent.click(await screen.findByRole("button", { name: /start run/i }));

    const card = screen.getByRole("heading", { name: /run 1/i }).closest("section")!;
    expect(await within(card).findByRole("alert")).toHaveTextContent("KF-1 is not packed yet.");
  });

  it("keeps the runs on screen while it reloads after an action", async () => {
    admin.listRuns.mockResolvedValue([planned([STOP])]);
    admin.reorderStops.mockResolvedValue({});
    render(<DeliveryClient />);
    await screen.findByText("KF-1");
    let release: () => void = () => {};
    admin.listRuns.mockReturnValue(new Promise((resolve) => { release = () => resolve([planned([STOP])]); }));
    admin.removeStop.mockResolvedValue(null);

    await userEvent.click(screen.getByRole("button", { name: "Take KF-1 off the run" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Take it off" }));
    await waitFor(() => expect(admin.listRuns).toHaveBeenCalledTimes(2));

    // Still there while the reload is in flight: no spinner in its place.
    expect(screen.getByRole("heading", { name: /run 1/i })).toBeInTheDocument();
    release();
  });
});

describe("the driver's round", () => {
  // Today on the farm (Lagos), as the API dates rounds: toISOString() gives
  // the UTC date, a day behind from midnight to 1 am there.
  const farmToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
  const run = {
    id: "r1", driver: "d1", driver_name: "Musa", name: "", departs_at: null, scheduled_for: farmToday,
    status: "OUT" as const, started_at: null, completed_at: null, notes: "", stop_count: 1,
    stops: [{ id: "st1", order_number: "KF-1", sequence: 0, status: "PENDING" as const,
      recipient_name: "Ada Okoro", address: "22 Awolowo Road", phone: "08039876543",
      delivered_at: null, received_by: "", failure_reason: "", notes: "",
      amount_to_collect: null as string | null, cash_collected: null as string | null,
      items: [], customer_notes: "" }],
  };
  const cashStop = { ...run.stops[0]!, amount_to_collect: "15000.00" };

  it("puts the address and a callable number on the card", async () => {
    // A driver at the wheel cannot look an order up, and retyping a number is
    // both slow and unsafe.
    admin.myRuns.mockResolvedValue([run]);
    render(<DriverClient />);

    expect(await screen.findByText(/22 Awolowo Road/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /08039876543/ })).toHaveAttribute(
      "href",
      "tel:08039876543",
    );
  });

  it("shows a finished stop at full contrast, not faded (BO-8)", async () => {
    // opacity-60 put every line of a delivered stop below 3:1 on a phone in
    // daylight. The status pill and a canvas surface say it is done instead.
    admin.myRuns.mockResolvedValue([
      { ...run, stops: [{ ...run.stops[0]!, status: "DELIVERED" as const, received_by: "Ada" }] },
    ]);
    render(<DriverClient />);

    const card = (await screen.findByText("Ada Okoro")).closest("article")!;
    expect(card.className).not.toMatch(/opacity-/);
    expect(card).toHaveClass("bg-canvas");
    expect(within(card).getByText("Delivered")).toBeInTheDocument();
  });

  it("does not deliver without a name", async () => {
    // "Delivered" with nobody's name against it is the answer that cannot be
    // checked when a customer says it never arrived. BO-3: an inline form,
    // not prompt().
    admin.myRuns.mockResolvedValue([run]);
    render(<DriverClient />);

    await userEvent.click(await screen.findByRole("button", { name: /^delivered$/i }));
    const form = screen.getByRole("form", { name: /who took KF-1/i });
    await userEvent.type(within(form).getByRole("textbox", { name: /who took/i }), "   ");
    await userEvent.click(within(form).getByRole("button", { name: "Mark as delivered" }));

    expect(admin.markDelivered).not.toHaveBeenCalled();
  });

  it("delivers with the name typed in, focused as the form opens", async () => {
    admin.myRuns.mockResolvedValue([run]);
    admin.markDelivered.mockResolvedValue({});
    render(<DriverClient />);

    await userEvent.click(await screen.findByRole("button", { name: /^delivered$/i }));
    const form = screen.getByRole("form", { name: /who took KF-1/i });
    const field = within(form).getByRole("textbox");
    expect(field).toHaveFocus();
    await userEvent.type(field, " Ada Okoro ");
    await userEvent.click(within(form).getByRole("button", { name: "Mark as delivered" }));

    await waitFor(() => expect(admin.markDelivered).toHaveBeenCalledWith("st1", "Ada Okoro"));
  });

  it("records a failed stop with the reason given", async () => {
    admin.myRuns.mockResolvedValue([run]);
    admin.markFailed.mockResolvedValue({});
    render(<DriverClient />);

    await userEvent.click(await screen.findByRole("button", { name: /couldn.t deliver/i }));
    const form = screen.getByRole("form", { name: /why could KF-1 not be delivered/i });
    await userEvent.click(within(form).getByRole("button", { name: "Mark as not delivered" }));
    expect(admin.markFailed).not.toHaveBeenCalled();

    await userEvent.type(within(form).getByRole("textbox", { name: /why/i }), "Nobody home");
    await userEvent.click(within(form).getByRole("button", { name: "Mark as not delivered" }));
    await waitFor(() => expect(admin.markFailed).toHaveBeenCalledWith("st1", "Nobody home"));
  });

  it("sends nothing when the driver cancels, and gives focus back", async () => {
    admin.myRuns.mockResolvedValue([run]);
    render(<DriverClient />);

    const opener = await screen.findByRole("button", { name: /^delivered$/i });
    await userEvent.click(opener);
    await userEvent.type(within(screen.getByRole("form")).getByRole("textbox"), "Ada");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("form")).toBeNull();
    expect(opener).toHaveFocus();
    expect(admin.markDelivered).not.toHaveBeenCalled();
  });

  it("keeps the driver's buttons large enough for a thumb", async () => {
    admin.myRuns.mockResolvedValue([run]);
    render(<DriverClient />);

    expect(await screen.findByRole("button", { name: /^delivered$/i })).toHaveClass("min-h-12");
    expect(screen.getByRole("button", { name: /couldn.t deliver/i })).toHaveClass("min-h-12");
  });

  it("tells the driver how much cash to collect (spec 18 CD-4)", async () => {
    admin.myRuns.mockResolvedValue([{ ...run, stops: [cashStop] }]);
    render(<DriverClient />);

    // SA-8e mockup: a wheat box on the current stop, the amount beside the words.
    expect((await screen.findByText("Collect in cash")).parentElement).toHaveTextContent("₦15,000.00");
  });

  it("will not deliver a cash order until the cash is ticked as collected", async () => {
    admin.myRuns.mockResolvedValue([{ ...run, stops: [cashStop] }]);
    admin.markDelivered.mockResolvedValue({});
    render(<DriverClient />);

    await userEvent.click(await screen.findByRole("button", { name: /^delivered$/i }));
    const form = screen.getByRole("form", { name: /who took KF-1/i });
    await userEvent.type(within(form).getByRole("textbox"), "Ada Okoro");
    await userEvent.click(within(form).getByRole("button", { name: "Mark as delivered" }));
    expect(admin.markDelivered).not.toHaveBeenCalled();
    expect(within(form).getByText(/tick that you collected/i)).toBeInTheDocument();

    await userEvent.click(within(form).getByRole("checkbox", { name: "I collected ₦15,000.00" }));
    await userEvent.click(within(form).getByRole("button", { name: "Mark as delivered" }));
    await waitFor(() =>
      expect(admin.markDelivered).toHaveBeenCalledWith("st1", "Ada Okoro", {
        cashCollected: "15000.00",
      }),
    );
  });

  it("asks nothing about cash on a paid order", async () => {
    admin.myRuns.mockResolvedValue([run]);
    render(<DriverClient />);

    await userEvent.click(await screen.findByRole("button", { name: /^delivered$/i }));
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByText(/collect ₦/i)).toBeNull();
  });

  it("adds up the cash collected on the round, to hand in", async () => {
    // Summed in kobo: 15,000.00 + 5,000.50 must not come out as a float.
    const done = { status: "DELIVERED" as const, received_by: "Ada" };
    admin.myRuns.mockResolvedValue([
      { ...run, stops: [
        { ...run.stops[0]!, ...done, cash_collected: "15000.00" },
        { ...run.stops[0]!, ...done, id: "st2", sequence: 1, cash_collected: "5000.50" },
        { ...run.stops[0]!, ...done, id: "st3", sequence: 2 },
      ] },
    ]);
    render(<DriverClient />);

    // SA-8e mockup: in the run's header line.
    expect((await screen.findByText("₦20,000.50")).parentElement).toHaveTextContent("₦20,000.50 cash collected");
  });

  it("keeps a finished round on screen", async () => {
    // Filtering it away the moment the last stop lands empties the screen with
    // no confirmation, which is exactly when somebody taps again.
    admin.myRuns.mockResolvedValue([
      { ...run, status: "COMPLETED" as const,
        stops: [{ ...run.stops[0]!, status: "DELIVERED" as const, received_by: "Ada Okoro" }] },
    ]);
    render(<DriverClient />);

    expect(await screen.findByText(/run finished/i)).toBeInTheDocument();
    expect(screen.getByText(/received by ada okoro/i)).toBeInTheDocument();
  });

  it("keeps today's finished round by the farm's date, Lagos time, not UTC (step 7)", async () => {
    // 00:30 on 9 December in Lagos is still 8 December in UTC. Taking "today"
    // from toISOString() hid the round the driver had just finished and showed
    // yesterday's, for the first hour of every day.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-08T23:30:00Z"));
    try {
      const done = { status: "DELIVERED" as const, received_by: "Ada Okoro" };
      admin.myRuns.mockResolvedValue([
        { ...run, id: "today", status: "COMPLETED" as const, scheduled_for: "2026-12-09",
          stops: [{ ...run.stops[0]!, ...done, order_number: "KF-TODAY" }] },
        { ...run, id: "yesterday", status: "COMPLETED" as const, scheduled_for: "2026-12-08",
          stops: [{ ...run.stops[0]!, ...done, order_number: "KF-YESTERDAY" }] },
      ]);
      render(<DriverClient />);

      expect(await screen.findByText(/KF-TODAY/)).toBeInTheDocument();
      expect(screen.queryByText(/KF-YESTERDAY/)).not.toBeInTheDocument();
      // SA-8e mockup: the run's name is the heading, the day is under it.
      expect(screen.getByText(/^Wednesday, 9 December/)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("academy management", () => {
  it("asks for an instructor before a class can be scheduled", async () => {
    // A class needs one, so an empty instructor list is a prerequisite rather
    // than an empty dropdown somebody cannot get past.
    render(<ManageClasses />);

    expect(await screen.findByText(/add an instructor first/i)).toBeInTheDocument();
  });

  it("shows how many seats are booked, so shrinking is visibly refused", async () => {
    admin.listInstructors.mockResolvedValue([
      { id: "i1", name: "Dr. Obi", title: "Soil Scientist", bio: "", photo: null,
        specialties: [], is_active: true },
    ]);
    admin.listStaffClasses.mockResolvedValue({
      results: [{ id: "c1", title: "Composting", slug: "composting", instructor: "i1",
        program: null, scheduled_date: new Date().toISOString(), location: "Farm",
        price: "15000.00", total_seats: 20, seats_taken: 7, seats_left: 13,
        is_active: true, description: "" }],
      count: 1,
    });
    render(<ManageClasses />);

    expect(await screen.findByText(/7 of 20 booked/i)).toBeInTheDocument();
  });

  it("has no field for seats taken", async () => {
    // Derived from real bookings. The prototype's was a number in a file that
    // never moved, so four people could book the same last place.
    admin.listInstructors.mockResolvedValue([
      { id: "i1", name: "Dr. Obi", title: "", bio: "", photo: null, specialties: [], is_active: true },
    ]);
    render(<ManageClasses />);

    await screen.findByLabelText(/^title$/i);
    expect(screen.queryByLabelText(/seats taken|booked/i)).not.toBeInTheDocument();
  });
});
