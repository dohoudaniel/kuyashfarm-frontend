import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";

/**
 * The stock ledger and its check (Phase 4 task 4; A1 section 8).
 *
 * Every change to a count is an append-only ledger entry, and the API can say
 * whether the entries add up to the count on hand. Neither had a screen, so
 * when a count looked wrong there was no way to see why from the back office.
 */

const admin = {
  listInventory: vi.fn(),
  restock: vi.fn(),
  adjustStock: vi.fn(),
  listLedger: vi.fn(),
  checkLedger: vi.fn(),
};
vi.mock("@kuyash/api/admin", () => ({
  listInventory: (...a: unknown[]) => admin.listInventory(...a),
  restock: (...a: unknown[]) => admin.restock(...a),
  adjustStock: (...a: unknown[]) => admin.adjustStock(...a),
  listLedger: (...a: unknown[]) => admin.listLedger(...a),
  checkLedger: (...a: unknown[]) => admin.checkLedger(...a),
}));

const InventoryClient = (await import("@kuyash/backoffice/inventory/InventoryClient")).default;

const row = {
  id: "inv-1",
  product_name: "Tomatoes",
  product_slug: "tomatoes",
  sku: "TOM-1",
  quantity_on_hand: 40,
  quantity_reserved: 2,
  quantity_available: 38,
  low_stock_threshold: 10,
  stock_status: "IN_STOCK",
};

function movement(over: Record<string, unknown>) {
  return {
    id: crypto.randomUUID(),
    product_name: "Tomatoes",
    movement_type: "RESTOCK",
    quantity_delta: 50,
    quantity_before: 0,
    quantity_after: 50,
    reference_type: "",
    performed_by_email: "ada@kuyashfarm.com",
    notes: "Harvest in",
    created_at: "2026-12-01T09:00:00Z",
    ...over,
  };
}

function page(results: unknown[], next: string | null = null) {
  return { results, count: results.length, page: 1, pages: next ? 2 : 1, next, previous: null };
}

beforeEach(() => {
  vi.clearAllMocks();
  admin.listInventory.mockResolvedValue(page([row]));
  admin.listLedger.mockResolvedValue(
    page([
      movement({ movement_type: "SALE", quantity_delta: -10, quantity_before: 50, quantity_after: 40, notes: "", reference_type: "Order", performed_by_email: "" }),
      movement({}),
    ]),
  );
  admin.checkLedger.mockResolvedValue({ ledger_total: 40, quantity_on_hand: 40, reconciles: true });
});

async function openHistory() {
  render(<InventoryClient />);
  await userEvent.click(await screen.findByRole("button", { name: /history of tomatoes/i }));
  return screen.findByRole("dialog", { name: /tomatoes/i });
}

describe("the stock ledger", () => {
  it("lists a product's movements with who made them and why", async () => {
    const dialog = await openHistory();

    expect(admin.listLedger).toHaveBeenCalledWith({ product: "tomatoes", page: 1 });
    expect(await within(dialog).findByText("Harvest in")).toBeInTheDocument();
    expect(within(dialog).getByText("ada@kuyashfarm.com")).toBeInTheDocument();
    expect(within(dialog).getByText("+50")).toBeInTheDocument();
    expect(within(dialog).getByText("−10")).toBeInTheDocument();
    expect(within(dialog).getByText(/sale/i)).toBeInTheDocument();
  });

  it("says when the ledger explains the count", async () => {
    const dialog = await openHistory();

    expect(admin.checkLedger).toHaveBeenCalledWith("tomatoes");
    expect(await within(dialog).findByText(/ledger adds up to 40, the count on hand/i)).toBeInTheDocument();
  });

  it("says loudly when it does not", async () => {
    admin.checkLedger.mockResolvedValue({ ledger_total: 37, quantity_on_hand: 40, reconciles: false });
    const dialog = await openHistory();

    const warning = await within(dialog).findByRole("alert");
    expect(warning).toHaveTextContent(/does not add up/i);
    expect(warning).toHaveTextContent(/37/);
    expect(warning).toHaveTextContent(/40/);
  });

  it("loads older movements on request", async () => {
    admin.listLedger.mockResolvedValueOnce(page([movement({})], "next"));
    admin.listLedger.mockResolvedValueOnce(page([movement({ notes: "Opening stock" })]));
    const dialog = await openHistory();

    await userEvent.click(await within(dialog).findByRole("button", { name: /older/i }));
    await waitFor(() => expect(admin.listLedger).toHaveBeenLastCalledWith({ product: "tomatoes", page: 2 }));
    expect(await within(dialog).findByText("Opening stock")).toBeInTheDocument();
  });

  it("shows a failure rather than an empty history", async () => {
    admin.listLedger.mockRejectedValue(new ApiError("Forbidden", 403));
    const dialog = await openHistory();

    expect(await within(dialog).findByText(/forbidden/i)).toBeInTheDocument();
    expect(within(dialog).queryByText(/no movements/i)).not.toBeInTheDocument();
  });
});
