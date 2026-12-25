"use client";

/**
 * Cart state.
 *
 * The cart now lives on the server; this store is a cache of it, not the cart
 * itself. Every mutation round-trips and the response replaces local state, so
 * stock limits, bulk pricing and availability are decided in one place.
 *
 * The previous store persisted the whole basket to `localStorage` and priced it
 * client-side via `calculatePrice()`. That is why two customers could each buy
 * the last crate, and why a basket could show a total the server would never
 * have charged.
 */

import { create } from "zustand";

import { ApiError } from "@kuyash/api/client";
import * as cartApi from "@kuyash/api/cart";
import type { Cart } from "@kuyash/api/types";

interface CartState {
  cart: Cart | null;
  isLoading: boolean;
  isMutating: boolean;
  error: string | null;

  /** Ask for the basket now. */
  load: () => Promise<void>;
  /** For a page that has just opened: a request already on its way will do. */
  loadShared: () => Promise<void>;
  add: (productSlug: string, quantity?: number) => Promise<boolean>;
  updateQuantity: (itemId: string, quantity: number) => Promise<boolean>;
  remove: (itemId: string) => Promise<boolean>;
  clear: () => Promise<void>;
  reset: () => void;

  itemCount: () => number;
  subtotal: () => string;
}

/**
 * Which `load()` is the current one.
 *
 * **A basket is not a place for last-response-wins.** `load()` is called from
 * an effect keyed on `isAuthenticated`, so signing in fires a second load while
 * the first is still in flight — and `afterSignIn` is concurrently running
 * `mergeCart()`, which changes the very thing both are fetching. Whichever
 * response happened to arrive last used to win, so a customer who had just
 * signed in could be left looking at their *pre-merge* basket: the guest items
 * gone from the screen, still present on the server, reappearing on the next
 * navigation.
 *
 * A counter rather than an `isLoading` early-return, deliberately. Bailing out
 * while a request is in flight would drop the post-sign-in reload — the one
 * that actually matters — and leave the stale basket on screen permanently.
 * Every call still runs; only the newest is allowed to write.
 *
 * Module scope is correct here: the store is a singleton, and this is only
 * ever read in the browser.
 */
let loadSequence = 0;

/**
 * The last `load()`, until it settles, for `loadShared()` to wait on.
 *
 * Only while its sequence is still current: after a mutation or a sign-out its
 * answer is thrown away. The header must keep calling `load()`: signing in
 * merges the guest's basket, and a request that left before then is stale.
 */
let underway: { sequence: number; done: Promise<void> } | null = null;

/**
 * A mutation's response is the newest basket there is.
 *
 * The counter used to order loads only against other loads, so a `load()`
 * that started before an add — the one fired when the page learnt who was
 * signed in, say — could resolve after it and paint the pre-add basket over
 * the add. The customer clicked Add and the badge stayed empty. Bumping the
 * sequence when a mutation lands means no load already in flight can write.
 */
function supersedeLoads(): void {
  loadSequence += 1;
}

export const useCartStore = create<CartState>()((set, get) => ({
  cart: null,
  isLoading: false,
  isMutating: false,
  error: null,

  load: () => {
    const sequence = ++loadSequence;
    set({ isLoading: true, error: null });
    const ask = async () => {
      try {
        const cart = await cartApi.getCart();
        // A newer load started while this one was in flight; it owns the result.
        if (sequence !== loadSequence) return;
        set({ cart, isLoading: false });
      } catch (error) {
        if (sequence !== loadSequence) return;
        set({ isLoading: false, error: messageFor(error) });
      }
    };
    const done = ask();
    underway = { sequence, done };
    void done.then(() => {
      if (underway?.done === done) underway = null;
    });
    return done;
  },

  loadShared: () => (underway?.sequence === loadSequence ? underway.done : get().load()),

  add: async (productSlug, quantity = 1) => {
    set({ isMutating: true, error: null });
    try {
      // The server clamps to available stock and re-prices for this user, so
      // the response is authoritative — we replace rather than merge.
      const cart = await cartApi.addToCart(productSlug, quantity);
      supersedeLoads();
      set({ cart, isMutating: false });
      return true;
    } catch (error) {
      set({ isMutating: false, error: messageFor(error) });
      return false;
    }
  },

  updateQuantity: async (itemId, quantity) => {
    set({ isMutating: true, error: null });
    try {
      const cart = await cartApi.updateCartItem(itemId, quantity);
      supersedeLoads();
      set({ cart, isMutating: false });
      return true;
    } catch (error) {
      set({ isMutating: false, error: messageFor(error) });
      return false;
    }
  },

  remove: async (itemId) => {
    set({ isMutating: true, error: null });
    try {
      const cart = await cartApi.removeCartItem(itemId);
      supersedeLoads();
      set({ cart, isMutating: false });
      return true;
    } catch (error) {
      set({ isMutating: false, error: messageFor(error) });
      return false;
    }
  },

  clear: async () => {
    set({ isMutating: true, error: null });
    try {
      await cartApi.clearCart();
      set({ cart: null, isMutating: false });
      await get().load();
    } catch (error) {
      set({ isMutating: false, error: messageFor(error) });
    }
  },

  /** Drop cached state without a round-trip — used on sign-out. */
  /**
   * Drop the basket, on sign-out.
   *
   * Bumping the sequence is the point: without it, a `load()` already in flight
   * resolves *after* the clear and writes the signed-out user's basket back
   * onto the screen of whoever is now sitting at the browser. Invalidating
   * here means any request that started before the reset can no longer write.
   */
  reset: () => {
    loadSequence += 1;
    set({ cart: null, error: null });
  },

  itemCount: () => get().cart?.item_count ?? 0,
  subtotal: () => get().cart?.subtotal ?? "0.00",
}));

function messageFor(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}
