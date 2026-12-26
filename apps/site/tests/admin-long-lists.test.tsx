/**
 * Lists longer than one page (A4 UX-4, FE-16). The API answers 20 rows at a
 * time; stock, subscribers and the blog showed those and said nothing of the
 * rest, so the 21st product could not be found in stock control.
 */
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { abilitiesOf } from "./accounts";

const admin = vi.hoisted(() => ({
  listInventory: vi.fn(),
  restock: vi.fn(),
  listSubscribers: vi.fn(),
  listStaffPosts: vi.fn(),
}));
vi.mock("@kuyash/api/admin", async (original) => ({ ...(await original<object>()), ...admin }));
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ isAuthenticated: true, user: { role: "ADMIN", abilities: abilitiesOf("ADMIN") } }),
}));

const { default: InventoryClient } = await import("@kuyash/backoffice/inventory/InventoryClient");
const { default: SubscribersClient } = await import("@kuyash/backoffice/subscribers/SubscribersClient");
const { default: BlogAdminClient } = await import("@kuyash/backoffice/blog/BlogAdminClient");

const product = (n: number) => ({
  id: `inv-${n}`, product_name: `Product ${n}`, product_slug: `product-${n}`, sku: `P-${n}`,
  quantity_on_hand: 40, quantity_reserved: 0, quantity_available: 40, low_stock_threshold: 10, stock_status: "IN_STOCK",
});
const subscriber = (n: number) => ({
  id: `s-${n}`, email: `person${n}@example.com`, status: "SUBSCRIBED", source: "footer",
  confirmed_at: null, unsubscribed_at: null, created_at: "2026-12-01T09:00:00Z",
});
const post = (n: number) => ({
  id: `p-${n}`, title: `Post ${n}`, slug: `post-${n}`, excerpt: "", body: "", category: "farming", published_at: null,
  created_at: "2026-12-01T09:00:00Z", updated_at: "2026-12-01T09:00:00Z",
});

/** 45 rows, 20 to a page, as the API answers. */
function answer<T>(make: (n: number) => T, page = 1) {
  const all = Array.from({ length: 45 }, (_, i) => make(i + 1));
  return { results: all.slice((page - 1) * 20, page * 20), count: 45, page, pages: 3, next: page < 3 ? "more" : null, previous: null };
}

beforeEach(() => {
  vi.clearAllMocks();
  admin.listInventory.mockImplementation(async (params?: { page?: number }) => answer(product, params?.page));
  admin.listSubscribers.mockImplementation(async (params?: { page?: number }) => answer(subscriber, params?.page));
  admin.listStaffPosts.mockImplementation(async (page?: number) => answer(post, page));
});
afterEach(cleanup);

const more = () => screen.findByRole("button", { name: "Show more" });

describe.each([
  ["stock", InventoryClient, "Product 21"],
  ["subscribers", SubscribersClient, "person21@example.com"],
  ["blog", BlogAdminClient, "Post 21"],
])("the %s list", (_name, Screen, twentyFirst) => {
  it("says how many there are and reaches them all", async () => {
    render(<Screen />);
    const button = await more();
    expect(screen.getByText("20 of 45 shown.")).toBeInTheDocument();
    expect(screen.queryByText(twentyFirst)).toBeNull();

    await userEvent.click(button);
    expect(await screen.findByText(twentyFirst)).toBeInTheDocument();
    await userEvent.click(await more());
    expect(await screen.findByText("45 of 45 shown.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });
});

describe("the stock list", () => {
  it("keeps its place when a product further down is restocked", async () => {
    admin.restock.mockResolvedValue({ ...product(21), quantity_on_hand: 52, quantity_available: 52 });
    render(<InventoryClient />);
    await userEvent.click(await more());
    const row = (await screen.findByText("Product 21")).closest('[role="rowgroup"]') as HTMLElement;
    await userEvent.click(within(row).getByRole("button", { name: /restock/i }));
    await userEvent.type(screen.getByLabelText("How many Product 21 arrived?"), "12");
    await userEvent.click(screen.getByRole("button", { name: "Record delivery" }));

    expect(await screen.findByText("Added 12 to Product 21.")).toBeInTheDocument();
    expect(screen.getByText("40 of 45 shown.")).toBeInTheDocument();
    const after = screen.getByText("Product 21").closest('[role="rowgroup"]') as HTMLElement;
    expect(within(after).getAllByText("52").length).toBeGreaterThan(0);
  });

  it("does not add an old search's next page to a new search", async () => {
    let late: (answer: unknown) => void = () => {};
    render(<InventoryClient />);
    const button = await more();
    admin.listInventory.mockImplementationOnce(() => new Promise((resolve) => (late = resolve)));
    await userEvent.click(button);
    admin.listInventory.mockResolvedValue({ ...answer(product), results: [product(7)], count: 1, next: null });
    await userEvent.type(screen.getByLabelText("Search inventory"), "seven");
    await screen.findByText("1 of 1 shown.");

    late(answer(product, 2));
    await waitFor(() => expect(screen.getByText("1 of 1 shown.")).toBeInTheDocument());
    expect(screen.queryByText("Product 21")).toBeNull();
  });
});
