/**
 * A4 FE-15: a delivery recorded again must not be counted again.
 *
 * When the answer is lost the stock screen says it failed and is pressed
 * again. Each opening of the form names its delivery with one key, so the API
 * can tell a retry from a second delivery.
 */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { apiClient, NetworkError } from "@kuyash/api/client";
import InventoryClient from "@kuyash/backoffice/inventory/InventoryClient";

const ROW = {
  id: "inv-1", product_name: "Tomatoes", product_slug: "tomatoes", sku: "VEG-1", quantity_on_hand: 40,
  quantity_reserved: 0, quantity_available: 40, low_stock_threshold: 10, stock_status: "IN_STOCK",
};
let post: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.spyOn(apiClient, "get").mockResolvedValue({ results: [ROW], count: 1, page: 1, pages: 1, next: null, previous: null });
  post = vi.spyOn(apiClient, "post").mockResolvedValue(ROW);
});
afterEach(() => vi.restoreAllMocks());

const keys = () =>
  post.mock.calls.map((call: unknown[]) => (call[2] as { headers?: Record<string, string> })?.headers?.["Idempotency-Key"]);
const send = () => userEvent.click(screen.getByRole("button", { name: "Record delivery" }));
async function open() {
  await userEvent.click(await screen.findByRole("button", { name: /restock/i }));
  await userEvent.type(screen.getByLabelText("How many Tomatoes arrived?"), "40");
}

it("sends one key for one delivery, and another for the next", async () => {
  post.mockRejectedValueOnce(new NetworkError());
  render(<InventoryClient />);
  await open();
  await send();
  await screen.findByRole("alert");
  await send();
  await screen.findByText("Added 40 to Tomatoes.");

  await open();
  await send();
  await waitFor(() => expect(post).toHaveBeenCalledTimes(3));
  const [first, again, next] = keys();
  expect(first).toBeTruthy();
  expect(again).toBe(first);
  expect(next).not.toBe(first);
});
