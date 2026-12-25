/**
 * Cart and checkout.
 *
 * The cart lives on the server. An anonymous visitor's basket is keyed by a
 * random session id sent in `X-Cart-Session` and merged into their account on
 * sign-in, so adding items and then logging in no longer loses the basket.
 *
 * Totals come from `/checkout/quote/` and are rendered verbatim. The prototype
 * computed line items at retail price and the subtotal at bulk price, so a
 * wholesale customer's basket visibly failed to add up (audit §3.7).
 */

import { randomUUID } from "./uuid";
import { apiClient } from "./client";
import type {
  Cart,
  CheckoutQuote,
  PaymentMethod,
  PlacedOrder,
  ShippingAddressInput,
  StoreConfig,
} from "./types";

const SESSION_STORAGE_KEY = "kuyash_cart_session";

/**
 * Identifier for an anonymous basket.
 *
 * This is *not* business data — it is an opaque random handle, and the cart it
 * points at lives on the server. It is the only cart-related thing the browser
 * is allowed to keep.
 */
export function getCartSessionId(): string {
  if (typeof window === "undefined") return "";

  let id = window.localStorage.getItem(SESSION_STORAGE_KEY);
  if (!id) {
    id = randomUUID();
    window.localStorage.setItem(SESSION_STORAGE_KEY, id);
  }
  return id;
}

/** The stored guest basket id, without minting one. */
function peekCartSessionId(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(SESSION_STORAGE_KEY) ?? "";
}

export function clearCartSessionId(): void {
  if (typeof window !== "undefined") window.localStorage.removeItem(SESSION_STORAGE_KEY);
}

function cartHeaders(): Record<string, string> {
  const id = getCartSessionId();
  return id ? { "X-Cart-Session": id } : {};
}

export function getCart(): Promise<Cart> {
  return apiClient.get<Cart>("/cart/", { headers: cartHeaders() });
}

export function addToCart(productSlug: string, quantity = 1): Promise<Cart> {
  return apiClient.post<Cart>(
    "/cart/items/",
    { product_slug: productSlug, quantity },
    { headers: cartHeaders() },
  );
}

export function updateCartItem(itemId: string, quantity: number): Promise<Cart> {
  return apiClient.patch<Cart>(`/cart/items/${itemId}/`, { quantity }, { headers: cartHeaders() });
}

export function removeCartItem(itemId: string): Promise<Cart> {
  return apiClient.delete<Cart>(`/cart/items/${itemId}/`, { headers: cartHeaders() });
}

export function clearCart(): Promise<null> {
  return apiClient.delete<null>("/cart/", { headers: cartHeaders() });
}

/** Fold the anonymous basket into the user's account after signing in. */
export async function mergeCart(): Promise<Cart | null> {
  // Peek, not get: merging is also attempted on every restored session, and
  // minting an id here only to merge an empty basket would be pure waste.
  const sessionKey = peekCartSessionId();
  if (!sessionKey) return null;

  const cart = await apiClient.post<Cart>("/cart/merge/", { session_key: sessionKey });
  clearCartSessionId();
  return cart;
}

// ── Checkout ────────────────────────────────────────────────────────────────
/**
 * What the basket costs, delivered to a state.
 *
 * With the checkout's key, an order already placed with it is priced instead:
 * its basket is empty by then, and the customer may be correcting the address.
 */
export function getQuote(state: string, idempotencyKey: string): Promise<CheckoutQuote> {
  return apiClient.post<CheckoutQuote>("/checkout/quote/", { state }, {
    headers: { ...cartHeaders(), "Idempotency-Key": idempotencyKey },
  });
}

export interface PlaceOrderInput {
  email?: string;
  shipping_address: ShippingAddressInput;
  billing_address?: ShippingAddressInput;
  payment_method: PaymentMethod;
  customer_notes?: string;
  /** Must be true. The order records the versions in force (F9). */
  accept_terms: boolean;
  /** The total on the screen. The API answers 409 `total_changed` if it would charge another. */
  expected_total: string;
}

/**
 * Place an order.
 *
 * `idempotencyKey` must be generated once per checkout attempt and reused on
 * retry. A double-clicked button or a dropped connection then returns the
 * original order instead of creating a second one and reserving stock twice.
 * Details corrected before the retry are used unless a payment may still
 * complete; then the order is as it was and says `details_kept`.
 */
export function placeOrder(input: PlaceOrderInput, idempotencyKey: string): Promise<PlacedOrder> {
  return apiClient.post<PlacedOrder>("/checkout/orders/", { ...input }, {
    headers: { ...cartHeaders(), "Idempotency-Key": idempotencyKey },
  });
}

let configUnderway: Promise<StoreConfig> | null = null;

/** Parts of a page that open together share one request; nothing is kept after it. */
export function getStoreConfig(): Promise<StoreConfig> {
  configUnderway ??= apiClient.get<StoreConfig>("/config/").finally(() => {
    configUnderway = null;
  });
  return configUnderway;
}
