/**
 * Asking once for what is already on its way (A4 DB-11).
 *
 * Opening checkout asked for the basket three times and the store's settings
 * twice within 40 ms, all out of a guest's 60 requests a minute. Checkout now
 * uses the basket the header is already fetching, and the settings are asked
 * for once.
 */

import { beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";

import { apiClient } from "@kuyash/api/client";
import { getStoreConfig } from "@kuyash/api/cart";
import type { Cart } from "@kuyash/api/types";
import { useCartStore } from "@kuyash/site-kit/store/useCartStore";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

const cartWith = (count: number): Cart => ({
  id: "c1",
  items: [],
  item_count: count,
  subtotal: "0.00",
  updated_at: "2026-12-25T00:00:00Z",
});

let get: MockInstance;
const store = () => useCartStore.getState();

beforeEach(() => {
  get = vi.spyOn(apiClient, "get");
  useCartStore.setState({ cart: null, isLoading: false, isMutating: false, error: null });
});

describe("the basket a page opens with", () => {
  it("is the one already on its way", async () => {
    const answer = deferred<Cart>();
    get.mockReturnValue(answer.promise);

    const header = store().load();
    const page = store().loadShared();
    answer.resolve(cartWith(2));
    await Promise.all([header, page]);

    expect(get).toHaveBeenCalledTimes(1);
    expect(store().cart?.item_count).toBe(2);
  });

  it("is asked for when nothing is on its way", async () => {
    get.mockResolvedValue(cartWith(1));
    await store().load();
    await store().loadShared();

    expect(get).toHaveBeenCalledTimes(2);
  });

  it("is asked for again when the basket changed since the last request left", async () => {
    const before = deferred<Cart>();
    get.mockReturnValueOnce(before.promise).mockResolvedValueOnce(cartWith(3));
    vi.spyOn(apiClient, "post").mockResolvedValueOnce(cartWith(3));

    const header = store().load();
    await store().add("tomatoes");
    await store().loadShared();
    before.resolve(cartWith(2));
    await header;

    expect(get).toHaveBeenCalledTimes(2);
    expect(store().cart?.item_count).toBe(3);
  });

  it("is asked for again after signing out", async () => {
    const theirs = deferred<Cart>();
    get.mockReturnValueOnce(theirs.promise).mockResolvedValueOnce(cartWith(0));

    const header = store().load();
    store().reset();
    await store().loadShared();
    theirs.resolve(cartWith(5));
    await header;

    expect(store().cart?.item_count).toBe(0);
  });

  it("does not hold back a load that must be fresh", async () => {
    const guest = deferred<Cart>();
    get.mockReturnValueOnce(guest.promise).mockResolvedValueOnce(cartWith(4));

    const first = store().load();
    await store().load();
    guest.resolve(cartWith(1));
    await first;

    expect(get).toHaveBeenCalledTimes(2);
    expect(store().cart?.item_count).toBe(4);
  });
});

describe("the store's settings", () => {
  it("are asked for once by parts of a page that open together", async () => {
    get.mockResolvedValue({ cod_enabled: true });

    const [chat, checkout] = await Promise.all([getStoreConfig(), getStoreConfig()]);

    expect(get).toHaveBeenCalledTimes(1);
    expect(checkout).toBe(chat);
  });

  it("are asked for again later, and after a failure", async () => {
    get.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ cod_enabled: true });

    await expect(getStoreConfig()).rejects.toThrow("offline");
    await getStoreConfig();
    await getStoreConfig();

    expect(get).toHaveBeenCalledTimes(3);
  });
});
