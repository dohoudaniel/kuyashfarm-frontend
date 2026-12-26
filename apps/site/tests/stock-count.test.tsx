/**
 * Correcting a stock count: why it changed, and what happens when units were
 * sold while the form was open (A4 UX-25, BIZ-25).
 */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiError, apiClient } from "@kuyash/api/client";
import InventoryClient from "@kuyash/backoffice/inventory/InventoryClient";

const ROW = {
  id: "inv-1", product_name: "Tomatoes", product_slug: "tomatoes", sku: "VEG-1", quantity_on_hand: 40,
  quantity_reserved: 0, quantity_available: 40, low_stock_threshold: 10, stock_status: "IN_STOCK",
};
const page = (quantity: number) => ({
  results: [{ ...ROW, quantity_on_hand: quantity }], count: 1, page: 1, pages: 1, next: null, previous: null,
});
let get: ReturnType<typeof vi.spyOn>;
let post: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  get = vi.spyOn(apiClient, "get").mockResolvedValue(page(40));
  post = vi.spyOn(apiClient, "post").mockResolvedValue({ ...ROW, quantity_on_hand: 38 });
});
afterEach(() => vi.restoreAllMocks());

async function count(figure: string, reason?: string) {
  await userEvent.click(await screen.findByRole("button", { name: /adjust/i }));
  const field = screen.getByLabelText("Counted how many Tomatoes?");
  await userEvent.clear(field);
  await userEvent.type(field, figure);
  if (reason) await userEvent.selectOptions(screen.getByLabelText("Why did it change?"), reason);
  await userEvent.click(screen.getByRole("button", { name: "Adjust stock" }));
}

it("records why the count changed", async () => {
  render(<InventoryClient />);
  await count("38", "Spoiled");
  await screen.findByText("Tomatoes set to 38.");
  expect(post.mock.calls[0][1]).toEqual({ new_quantity: 38, expected_quantity: 40, notes: "Spoiled" });
});

it("shows the new count when units moved in the meantime", async () => {
  const said = "The count is now 37, not 40: stock moved while this was open. Check the new count and save again.";
  post.mockRejectedValueOnce(new ApiError(said, 409));
  render(<InventoryClient />);
  await screen.findByRole("button", { name: /adjust/i });
  get.mockResolvedValue(page(37));
  await count("39");

  expect(await screen.findByRole("alert")).toHaveTextContent(said);
  await userEvent.click(screen.getByRole("button", { name: /adjust/i }));
  expect(screen.getByLabelText("Counted how many Tomatoes?")).toHaveValue("37");
});
