import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The shop redesign's API reads (Phase 7 step 2, SH-2 and SH-3).
 *
 * `/delivery/` must expire when a shipping rule changes (`delivery`) and when
 * the store's threshold or delivery days change (`config`): the backend's
 * `core/revalidation.py` names SiteSetting with `config` only, so a fetch
 * tagged `delivery` alone would show stale days after a settings save.
 */

const get = vi.fn();
const fetchPublic = vi.fn();
vi.mock("@kuyash/api/client", () => ({
  apiClient: { get: (...a: unknown[]) => get(...a) },
  fetchPublic: (...a: unknown[]) => fetchPublic(...a),
}));

const { listOrders } = await import("@kuyash/api/orders");
const { fetchDelivery } = await import("@kuyash/api/delivery");

beforeEach(() => {
  vi.clearAllMocks();
  get.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
});

describe("listOrders", () => {
  it("asks for one page with no filter by default", async () => {
    await listOrders();
    expect(get).toHaveBeenCalledWith("/orders/?page=1");
  });

  it("sends the chosen statuses as one comma-separated filter", async () => {
    await listOrders(2, ["PAID", "PROCESSING", "SHIPPED"]);
    expect(get).toHaveBeenCalledWith("/orders/?page=2&status=PAID%2CPROCESSING%2CSHIPPED");
  });

  it("sends no filter for an empty list", async () => {
    await listOrders(1, []);
    expect(get).toHaveBeenCalledWith("/orders/?page=1");
  });
});

describe("fetchDelivery", () => {
  it("is tagged with both delivery and config, and can degrade", async () => {
    fetchPublic.mockResolvedValue({ areas: [], everywhere_else: null, free_shipping_threshold: "0", delivery_days: "" });
    await fetchDelivery();
    const [path, init] = fetchPublic.mock.calls[0];
    expect(path).toBe("/delivery/");
    expect(init.tags).toEqual(["delivery", "config"]);
    expect("offlineFallback" in init).toBe(true);
  });

  it("returns null instead of throwing when the API fails", async () => {
    fetchPublic.mockRejectedValue(new Error("down"));
    await expect(fetchDelivery()).resolves.toBeNull();
  });
});
