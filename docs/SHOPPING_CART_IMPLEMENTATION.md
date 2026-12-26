# Cart and checkout

How the basket works, and why almost none of it happens in the browser.

> Checked against the code on 2026-12-26. The design prototype kept the cart
> and orders in `localStorage` and priced them in the browser. That is gone;
> `apps/site/tests/no-fake-flows.test.ts` fails if business data goes back into
> `localStorage` or a card-number form appears.

## Why the server holds the cart

A cart that lives in the browser can be edited by whoever owns the browser,
and prices computed there are suggestions, not facts. It also cannot be
reserved against stock or follow the customer to another device. So
quantities, availability, prices and totals are all decided by the API, and
the frontend renders what it is told.

## The pieces

| File | Role |
|---|---|
| `packages/api/cart.ts` | every cart and checkout call, and the guest basket handle |
| `packages/site-kit/store/useCartStore.ts` | zustand store holding the last cart the API returned; not persisted |
| `packages/auth/AuthContext.tsx` | merges the guest basket into the account on sign-in |
| `apps/site/components/layout/Navbar.tsx` | loads the cart, and reloads it when `isAuthenticated` changes |
| `apps/site/components/cart/CartDrawer.tsx`, `CartButton.tsx` | the basket UI (there is no `/cart` page) |
| `apps/site/app/checkout/CheckoutClient.tsx` | quote-driven checkout at `/checkout` |
| `apps/site/app/checkout/confirm/ConfirmClient.tsx` | `/checkout/confirm`, where Paystack sends the customer back |
| `packages/api/guest-order.ts` | remembers a guest's order across the Paystack round-trip |

The store is a cache in memory only. Every mutation round-trips to the API and
the response replaces local state.

The cart is loaded by `Navbar`, which is mounted once in the root layout by
`SiteChrome`. A page that rendered its own `<Navbar />` would add a cart
request to every page view, which is one reason pages must not.

## Guest baskets and sign-in

An anonymous basket is identified by a random UUID kept in `localStorage`
under `kuyash_cart_session` and sent as the `X-Cart-Session` header. It is an
opaque handle, not business data; the basket itself lives on the server. The
API client also sends it on other requests, so the server can rate-limit per
browser rather than per IP address (many Nigerian mobile users share one
public IP).

When someone signs in (password, Google, two-factor completion, or email
verification) and when a session is restored on page load, `AuthContext`
calls `POST /cart/merge/` with that handle and then deletes it. The server adds
the guest quantities to the account's basket, capped at what is available,
and drops lines with nothing left.

Order matters here, and has caused three bugs:

1. The merge must finish **before** `isAuthenticated` turns true. `Navbar`
   reloads the cart when that flag changes; if it reloaded first, it fetched
   the pre-merge basket and the customer saw an empty cart.
2. Only the newest `load()` may write. A counter in `useCartStore` discards
   older responses.
3. A cart mutation that lands supersedes any `load()` already in flight, so a
   slow load cannot paint the pre-add basket over an add.

Signing out clears the basket and everything else a person leaves in the
browser (`apps/site/lib/forget-visitor.ts`). `reset()` also invalidates in-flight loads, so the previous
person's basket cannot reappear for whoever sits down next. All of this is
pinned by `apps/site/tests/cart-sign-in.test.tsx`.

## Endpoints

Paths are relative to the API base (`/api/v1`). Cart endpoints accept
anonymous callers; the basket is the signed-in user's, or the one named by
`X-Cart-Session`.

| Method | Path | Notes |
|---|---|---|
| GET | `/cart/` | current basket |
| DELETE | `/cart/` | empty it |
| POST | `/cart/items/` | add by `product_slug`; refused with 400 if the total would exceed what is available |
| PATCH | `/cart/items/{id}/` | change quantity; 0 removes the line; same availability check |
| DELETE | `/cart/items/{id}/` | remove a line |
| POST | `/cart/merge/` | signed in only; fold the guest basket into the account |
| POST | `/checkout/quote/` | totals for the basket and a delivery state |
| POST | `/checkout/orders/` | place the order; honours `Idempotency-Key` |
| POST | `/payments/paystack/{order_number}/initialize/` | start a Paystack payment |
| GET | `/payments/{reference}/verify/` | check a payment after the redirect |
| GET | `/config/` | store settings, including whether cash on delivery is offered |

Each cart line carries an `image` URL from the API (a signed URL to the
product's primary photo), or nothing, in which case the UI shows a placeholder.

## Stock

Adding to the basket checks availability but reserves nothing, because
holding stock for browsing baskets would starve the shop. Placing an order
reserves every line in one transaction: if any line cannot be met, no order is
created and nothing is held. Stock is deducted only when payment is confirmed,
and every change is recorded in an append-only ledger. A Celery Beat task
releases reservations on orders left unpaid past the store's reservation
window (`SiteSetting.reservation_minutes`); starting a payment extends the
hold.

The public product endpoint reports `available_stock` capped at the product's
low-stock threshold. That is enough for a sensible quantity field; checkout
does not rely on it, so the cap cannot cause an oversell.

## Money

Amounts are decimal strings (`"7500.00"`), never floats, and the frontend does
no arithmetic on them. Render with `formatPrice()` from `packages/ui/utils.ts`
(`apps/site/tests/money.test.ts`).

`POST /checkout/quote/` returns each line plus `subtotal`, `discount_total`,
`shipping_total`, `tax_total`, `grand_total` and the distance to free shipping,
computed by server-side shipping and tax rules for the delivery state. Unit
prices depend on who is asking: a verified wholesale or distributor account
gets bulk-tier prices (see `WHOLESALE_UPGRADE_SYSTEM.md`). The checkout page
shows these numbers as given.

## Checkout and payment

The checkout form collects contact details, a delivery address, a payment
method (Paystack, or cash on delivery when `/config/` says it is enabled; it is
off by default on the API, and `seed_e2e` turns it on for the browser suite), and
acceptance of the terms (`accept_terms` must be true). Signed-in customers can
pick a saved address. Guest checkout works unless an admin has turned it off
in store settings, in which case the API refuses with "Please sign in".

**There are no card fields.** For Paystack, the page places the order, calls
`initialize`, and sends the browser to Paystack's hosted page. Card details
never touch this system.

`CheckoutClient` generates one `Idempotency-Key` per checkout and reuses it on
retry. A repeat with the same key and the same basket returns the original
order instead of placing a second; the same key with a different basket is
refused. Keys are scoped to the caller.

Cash on delivery skips Paystack: the order is confirmed immediately, stays
unpaid until the driver collects, and the customer goes to
`/orders/{number}?placed=1`.

### Coming back from Paystack

Paystack redirects to `/checkout/confirm?reference=…` and, separately, calls
the backend webhook. The redirect often arrives first, so "not paid yet" on a
first look is normal.

`ConfirmClient` calls the verify endpoint up to five times, two seconds apart.
If the payment still is not confirmed, it says the bank is still confirming
and the order is held, rather than saying it failed. It shows failure only
when Paystack reports a failed payment or the order is cancelled, or when the
API refuses with 403 or 404.

Both the verify endpoint and the webhook (HMAC-SHA512 verified) ask Paystack
directly rather than trusting the browser, and both record the charge through
the same idempotent function, so whichever arrives second changes nothing and
stock is never deducted twice. The redirect URL itself proves nothing.

### Guests

Order numbers are guessable, so the API shows an order to an anonymous caller
only if they supply the email it was placed with. A guest comes back from
Paystack with no session, so at checkout the order number and email are saved
in `sessionStorage` under `kuyash_guest_order` and sent with the verify call.
`sessionStorage` rather than `localStorage`, so it disappears with the tab and
leaves no address behind on a shared computer.

### Cancelling

The order page (`apps/site/app/orders/[orderNumber]/OrderDetailClient.tsx`) cancels
through `POST /orders/{order_number}/cancel/`. The API refunds a paid order in
full when it is cancelled, so the confirmation prompt depends on
`payment_status`: a paid order (`PAID`, `PARTIALLY_REFUNDED`,
`REFUND_PENDING`) says the payment will be refunded in full and can take a few
working days to arrive; any other says the customer has not been charged.

## Tests

- `apps/site/tests/cart-sign-in.test.tsx`: guest basket merge and the load races.
- `apps/site/tests/guest-access.test.ts`: guest order memory, including that it never
  returns an email for a different order and lives in `sessionStorage`.
- `apps/site/tests/payment-start.test.ts`, `apps/site/tests/retry-payment.test.tsx`: starting and
  retrying payment, with a guest's email as proof of ownership.
- `apps/site/tests/api-client.test.ts`: response envelope and token refresh.
- `apps/site/tests/money.test.ts`: price formatting.
- `apps/site/tests/cancel-prompt.test.tsx`: the cancel prompt for paid and unpaid orders.
- `apps/site/e2e/checkout.spec.ts`: a guest browses, adds to the basket and places a
  cash-on-delivery order against a real API; an empty basket cannot be
  checked out.
- `apps/site/e2e/journey.spec.ts`: a registered customer checks out and sees the order.
  Its Paystack tests reach Paystack's hosted page only when the API has an
  `sk_test_` key and `E2E_PAYSTACK=1` is set; otherwise they are skipped.
