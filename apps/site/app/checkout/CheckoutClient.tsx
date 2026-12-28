"use client";

/**
 * Checkout.
 *
 * Two things are deliberately absent, and both were present before:
 *
 * 1. **No card fields.** The prototype collected full card numbers, expiry
 *    dates and CVVs, validated them client-side, and displayed "Secure
 *    checkout powered by SSL encryption" — with no payment processor behind it
 *    at all (audit §3.5). Payment now happens on Paystack's hosted page, so
 *    card details never touch this application or its server.
 *
 * 2. **No arithmetic.** Every figure comes from `/checkout/quote/`. The
 *    prototype rendered line items at retail price while totalling at bulk
 *    price, so a wholesale customer's own cart did not add up (audit §3.7),
 *    and it hardcoded a free-shipping threshold that contradicted the one the
 *    chatbot quoted.
 */

import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, ShoppingBag, ShoppingBasket, Truck } from "lucide-react";

import { Button, Card, EmptyState, Field, Input, Select, Textarea, cx } from "@kuyash/ui";
import { InShell } from "@/components/account/AccountContext";
import { ApiError, NetworkError } from "@kuyash/api/client";
import { getQuote, getStoreConfig, placeOrder } from "@kuyash/api/cart";
import { startPayment } from "@kuyash/api/orders";
import { rememberGuestOrder } from "@kuyash/api/guest-order";
import { pendingPayment, rememberPendingPayment } from "@kuyash/api/pending-payment";
import { useAuth } from "@kuyash/auth/AuthContext";
import { useCartStore } from "@kuyash/site-kit/store/useCartStore";
import type { CheckoutQuote, DeliveryInfo, PaymentMethod, StoreConfig } from "@kuyash/api/types";
import { formatPrice } from "@kuyash/ui/utils";
import { randomUUID } from "@kuyash/api/uuid";
import { listStates, type State } from "@kuyash/api/applications";
import { listAddresses } from "@kuyash/api/auth";
import { AcceptTermsField } from "@kuyash/ui/AcceptTermsField";
import { ActionMessage, type Notice } from "@kuyash/ui/ActionMessage";
import { PendingPayment } from "@/app/checkout/PendingPayment";
import type { Address } from "@kuyash/api/types";
import {
  fromApiFieldErrors,
  isValid,
  validateCity,
  validateEmail,
  validateFields,
  validatePersonName,
  validatePhone,
  validatePostalCode,
  validateStreetAddress,
  type FieldErrors,
} from "@kuyash/site-kit/lib/validation";

/**
 * A saved address, in the shape the checkout form holds.
 *
 * Named `toFormAddress`, not `useAddress`: anything starting with `use` is a
 * hook by React's rules, and the linter refuses to let one be called inside a
 * callback — correctly, since it would then run conditionally.
 */
function toFormAddress(saved: Address) {
  return {
    recipient_name: saved.recipient_name,
    street: saved.street,
    city: saved.city,
    state: saved.state,
    postal_code: saved.postal_code ?? "",
    country: saved.country || "NG",
    phone: saved.phone,
  };
}

const EMPTY_ADDRESS = {
  recipient_name: "",
  street: "",
  city: "",
  state: "",
  postal_code: "",
  country: "NG",
  phone: "",
};

export default function CheckoutClient({ delivery }: { delivery: DeliveryInfo | null }) {
  const router = useRouter();
  const inShell = useContext(InShell);
  // Inside the customer shell the shell gives the page its room; outside it,
  // the public header needs clearing.
  const mainClass = cx("min-h-screen", !inShell && "bg-cream pt-24 pb-section-sm");
  const { user, isAuthenticated, isLoading: sessionLoading } = useAuth();
  const { cart, error: cartError, load: loadCart, loadShared: loadCartOnOpening } = useCartStore();

  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("PAYSTACK");
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [config, setConfig] = useState<StoreConfig | null>(null);
  /**
   * The last total worked out, and the state it is for (A4 FE-9). Only a total
   * for the state on the screen is shown or paid, so a change of state puts
   * the old one away at once.
   */
  const [priced, setPriced] = useState<{ state: string; quote: CheckoutQuote } | null>(null);
  /** Why the total for a state could not be worked out (A4 FE-11). */
  const [quoteError, setQuoteError] = useState<{ state: string; text: string } | null>(null);
  /** Counts the requests: only the last one's answer counts. */
  const lastQuote = useRef(0);
  /** The state `priced` is for, readable without asking for a total again. */
  const pricedState = useRef<string | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  /**
   * The result of pressing the button, shown beside it (P8-C-8). It used to
   * share the banner above the form, a screen away on a phone, so a refused
   * card start looked like a button that did nothing.
   */
  const [submitNotice, setSubmitNotice] = useState<Notice | null>(null);
  const refuse = (text: string) => setSubmitNotice({ at: "submit", tone: "danger", text });
  /**
   * One place for both sources of error.
   *
   * Client rules and server rules write to the same state, so a server error
   * cannot be outlived by a stale client error on the same field — which is
   * what happens when the two are kept apart.
   */
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  /**
   * Set once the order exists (P8-C-2). The server empties the basket then and
   * the store is fetched again, so the header stops counting the items; this
   * keeps the page from turning into "Your cart is empty" while it leaves, or
   * after a failed card start, when the order can still be paid in cash.
   */
  const orderPlaced = useRef(false);

  /**
   * The real states, for the delivery select.
   *
   * This used to be a free-text box, and `_matching_shipping_rule` looks the
   * value up with `state__iexact`. A typo therefore matched no rule and fell
   * through to the stateless fallback, quoting the customer the wrong delivery
   * fee with nothing to show anything had gone wrong.
   */
  const [states, setStates] = useState<State[]>([]);

  /**
   * The customer's saved addresses.
   *
   * Checkout always started from a blank form, so a repeat customer retyped
   * their address every single order — while the profile listed addresses it
   * had no way to create. Both halves of that are fixed: this offers them, and
   * the profile can now save them.
   */
  const [saved, setSaved] = useState<Address[]>([]);
  /**
   * The saved address checkout started from, shown as a card until the
   * customer presses Change (part D). Null for a guest, a customer with no
   * saved address, or once the form is open.
   */
  const [startedFrom, setStartedFrom] = useState<Address | null>(null);
  /**
   * Paystack's page, once the payment has started. The page says so while the
   * browser leaves, with a link in case it does not.
   */
  const [leavingFor, setLeavingFor] = useState<string | null>(null);

  /**
   * One key per checkout attempt, reused across retries.
   *
   * A double-clicked button or a dropped connection then returns the original
   * order rather than creating a second one and reserving stock twice.
   */
  const idempotencyKey = useMemo(() => randomUUID(), []);

  useEffect(() => {
    void loadCartOnOpening();
    getStoreConfig().then(setConfig).catch(() => undefined);
    // Best-effort: if this fails the select falls back to a plain text box
    // below rather than blocking checkout on a secondary lookup.
    listStates().then(setStates).catch(() => undefined);
  }, [loadCartOnOpening]);

  // Only for signed-in customers: a guest has no saved addresses, and the
  // request would 401 on every guest checkout.
  useEffect(() => {
    if (!isAuthenticated) return;
    listAddresses()
      .then((page) => {
        setSaved(page.results);
        // Prefill from the default, if they have one and have not started
        // typing. Overwriting something already entered would be hostile.
        const preferred = page.results.find((entry) => entry.is_default) ?? page.results[0];
        if (preferred) {
          setAddress((current) => (current.street ? current : toFormAddress(preferred)));
          // Shown as a card only while the form still holds it (see below).
          setStartedFrom(preferred);
        }
      })
      .catch(() => undefined);
  }, [isAuthenticated]);

  useEffect(() => {
    if (user) setEmail((current) => current || user.email);
  }, [user]);

  // Re-quote whenever the delivery state changes: shipping is per-state, and
  // the threshold for free delivery can be overridden per rule.
  const refreshQuote = useCallback(async (again = false) => {
    const state = address.state;
    // A placed order's total is fixed for its state; only another state asks again.
    if (orderPlaced.current && !again && pricedState.current === state) return;
    const request = ++lastQuote.current;
    const late = () => request !== lastQuote.current;
    setQuoting(true);
    try {
      const next = await getQuote(state, idempotencyKey);
      if (late()) return;
      pricedState.current = state;
      setPriced({ state, quote: next });
      setQuoteError(null);
    } catch (err) {
      if (late()) return;
      pricedState.current = null;
      setPriced(null);
      const reason = err instanceof ApiError || err instanceof NetworkError ? ` ${err.message}` : "";
      setQuoteError({ state, text: `We could not work out the total.${reason}` });
    } finally {
      if (!late()) setQuoting(false);
    }
  }, [address.state, idempotencyKey]);

  const quote = priced?.state === address.state ? priced.quote : null;
  // Why cash cannot be chosen, in the API's words (A4 BIZ-5). The last total's
  // answer stands while the next one is worked out, so the choice does not
  // flicker; paying online is what is left.
  const cashRule = priced?.quote.cash_on_delivery;
  const cashRefusal = cashRule && !cashRule.available ? cashRule.reason : "";
  const method: PaymentMethod = cashRefusal ? "PAYSTACK" : paymentMethod;
  const quoteProblem = !quote && quoteError?.state === address.state ? quoteError.text : "";

  // Not before the session is restored: the API would answer for a guest.
  useEffect(() => {
    if (sessionLoading) return;
    const timer = setTimeout(() => void refreshQuote(), 300);
    return () => clearTimeout(timer);
  }, [refreshQuote, cart?.updated_at, sessionLoading]);

  /**
   * The delivery rules, assembled per attempt.
   *
   * `email` is conditional: a signed-in customer's address comes from their
   * account and the input is disabled, so validating it would reject a form
   * the customer cannot fix. `validateFields` skips an `undefined` rule, which
   * keeps that decision here rather than in two branches.
   */
  function deliveryRules() {
    return {
      recipient_name: validatePersonName,
      email: isAuthenticated ? undefined : validateEmail,
      street: validateStreetAddress,
      city: validateCity,
      state: (value: string) => (value.trim() ? undefined : "Choose a delivery state."),
      postal_code: validatePostalCode,
      phone: validatePhone,
    };
  }

  /** Clear one field's error as it is corrected, so it cannot linger. */
  function clearFieldError(field: string) {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  /**
   * Check a single field once the customer has finished with it.
   *
   * Blur rather than change: validating every keystroke declares an email
   * invalid after the first character, which teaches people to ignore the
   * message entirely.
   */
  function validateOnBlur(field: string, value: string) {
    const rule = deliveryRules()[field as keyof ReturnType<typeof deliveryRules>];
    const message = rule?.(value);
    if (message) setFieldErrors((current) => ({ ...current, [field]: message }));
  }

  // No delivery fee covers the chosen state: refused, as the API refuses it
  // (P8-C-1). Before a state is chosen there is nothing to refuse yet.
  const notDelivered = quote?.delivers === false;
  const stateRefusal =
    notDelivered && address.state ? `We don't deliver to ${address.state} yet.` : "";

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitNotice(null);

    // Check before spending a network round-trip, a reservation and — for
    // Paystack — a redirect away from the site.
    const problems = validateFields(deliveryRules(), { ...address, email });
    if (!acceptTerms) {
      problems.accept_terms = "Accept the terms and privacy policy to place an order.";
    }
    if (stateRefusal && !problems.state) problems.state = stateRefusal;
    if (!isValid(problems)) {
      setFieldErrors(problems);
      refuse("Please correct the highlighted fields.");
      // Without this the message can render below the fold on a phone, and the
      // form looks like it silently did nothing.
      const first = Object.keys(problems)[0]!;
      if (document.getElementById(first)) {
        document.getElementById(first)?.focus();
      } else {
        // A saved address the rules refuse: open the form so it can be fixed.
        setStartedFrom(null);
        setTimeout(() => document.getElementById(first)?.focus(), 0);
      }
      return;
    }

    // The button waits for the total; so does Enter in a field.
    if (!quote) return;

    setSubmitting(true);
    setFieldErrors({});
    // Set once the order exists, so a failure after it can say the order is
    // kept and how else it can be paid.
    let placed = false;

    try {
      const order = await placeOrder(
        {
          email: isAuthenticated ? undefined : email,
          shipping_address: address,
          payment_method: method,
          customer_notes: notes,
          accept_terms: acceptTerms,
          expected_total: quote.grand_total,
        },
        idempotencyKey,
      );

      // A guest has no session, and the API checks ownership before it will
      // show or confirm an order — so remember the email the order was placed
      // with. sessionStorage, not localStorage: this dies with the tab, and it
      // is never needed again.
      // The order's own email: one that kept its details kept that too.
      const guestEmail = order.email || email;
      if (!isAuthenticated) {
        rememberGuestOrder(order.order_number, guestEmail);
      }
      placed = true;
      orderPlaced.current = true;

      // Placed by an earlier press, with a payment that may still complete, so
      // it did not take the corrected details (A4 FE-12). Its page says which
      // address it has; nothing is paid from here.
      if (order.details_kept) {
        await loadCart();
        router.push(`/orders/${order.order_number}?details=kept`);
        return;
      }

      if (method === "COD") {
        await loadCart();
        router.push(`/orders/${order.order_number}?placed=1`);
        return;
      }

      // Back from Paystack finds an empty basket; checkout then offers this order.
      rememberPendingPayment(order.order_number);

      // Hand off to Paystack. We never see the card.
      // A guest proves the order is theirs with its email, as on every
      // other guest order call.
      const payment = await startPayment(order.order_number, isAuthenticated ? undefined : guestEmail);
      // `null`: already paid. Let the confirmation page say so.
      const next = payment
        ? payment.authorization_url
        : `/checkout/confirm?reference=${encodeURIComponent(order.order_number)}`;
      if (payment) setLeavingFor(next);
      window.location.href = next;
    } catch (err) {
      if (err instanceof ApiError) {
        // A card start that fails leaves the order waiting; choosing cash on
        // delivery then places it as that (P8-C-9), so say so when it is offered.
        const instead =
          placed && config?.cod_enabled && !cashRefusal
            ? " Your order is saved: you can choose Cash on delivery and place it now."
            : "";
        refuse(err.message + instead);
        // Nothing was stored or charged; the next press agrees to the new total.
        if (err.code === "total_changed") void refreshQuote(true);
        setFieldErrors(fromApiFieldErrors(err.fieldErrors));
      } else {
        refuse("Something went wrong placing your order. Please try again.");
      }
      // The order took the basket either way; let the header say so.
      if (placed) void loadCart();
      setSubmitting(false);
    }
  }

  // Not loaded yet is not empty (P8-C-5): the page said "Your cart is empty"
  // for about a second before the form, on every full page load. Nor is a
  // basket fetched before it is known who is asking: it is a guest's.
  if (!cart || sessionLoading) {
    return (
      <main className={mainClass}>
        <div className="content-container max-w-3xl text-center">
          {cartError && !cart ? (
            <div role="alert">
              <p className="mb-4 text-base text-ink">We could not load your cart. {cartError}</p>
              <Button variant="secondary" onClick={() => void loadCart()}>
                Try again
              </Button>
            </div>
          ) : (
            <p role="status" className="inline-flex items-center gap-2 text-base text-body">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              Loading your cart…
            </p>
          )}
        </div>
      </main>
    );
  }

  const items = cart?.items ?? [];

  if (items.length === 0 && !orderPlaced.current) {
    const unpaid = pendingPayment();
    if (unpaid) {
      return (
        <main className={mainClass}>
          <div className="content-container max-w-2xl">
            <PendingPayment orderNumber={unpaid} />
          </div>
        </main>
      );
    }
    return (
      <main className={mainClass}>
        <div className="content-container max-w-3xl">
          <h1 className="mb-8 text-center font-serif text-h2 font-bold text-ink md:text-h1">Your cart is empty</h1>
          <EmptyState
            icon={ShoppingBag}
            title="Add something to your cart before checking out."
            description="Everything for sale, with today's prices, is in the shop."
            action={{ label: "Browse the shop", href: "/shop" }}
          />
        </div>
      </main>
    );
  }

  // Photos come from the cart; the quote lines carry no image of their own.
  const photos = new Map(items.map((item) => [item.product_slug, item.image]));

  // The saved address stays a card while the form still holds it unchanged.
  const showCard =
    startedFrom !== null && JSON.stringify(toFormAddress(startedFrom)) === JSON.stringify(address);

  const deliveryDays = delivery?.delivery_days || config?.delivery_days || "";
  const areas = delivery?.areas ?? [];
  const everywhereElse = delivery?.everywhere_else ?? null;
  const areaCount = areas.length + (everywhereElse ? 1 : 0);

  // Between a started payment and Paystack's page (part D). The order exists
  // and its stock is held; the link covers a browser that does not move.
  if (leavingFor) {
    return (
      <main className={mainClass}>
        <div className="content-container max-w-2xl">
          <section
            aria-live="polite"
            className="flex flex-col items-start gap-4 rounded-card border border-border bg-white p-8 md:p-10"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-pill bg-brand-bg text-label">
              <Loader2 className="h-7 w-7 motion-safe:animate-spin" aria-hidden />
            </span>
            <h1 className="font-serif text-h3 font-bold text-ink">Taking you to Paystack</h1>
            <p className="text-base text-ink">
              Your order is placed and your stock is held. Paystack opens in a moment to take the payment.
            </p>
            <p className="text-small text-body">
              If nothing happens in a few seconds, use the button below. Do not pay twice: if you already
              paid, check your order first.
            </p>
            <a
              href={leavingFor}
              className="mt-2 inline-flex min-h-12 items-center rounded-pill bg-action px-6 text-base font-semibold text-white hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
            >
              Open Paystack
            </a>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className={mainClass}>
      <div className="content-container">
        <Link
          href={"/shop"}
          className="mb-6 inline-flex min-h-11 items-center gap-2 text-small font-semibold text-label hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> Continue shopping
        </Link>

        <header className="mb-6">
          <h1 className="font-serif text-h2 font-bold text-ink">Check out</h1>
          <p className="mt-2 text-base text-body">Two steps: where it goes, then how you pay.</p>
        </header>

        {/* With a saved address the card below already names the fee, so the
            farm-wide table would only push the form down. */}
        {!showCard && (deliveryDays || areaCount > 0) && (
          <section aria-labelledby="delivery-info-heading" className="mb-8">
            <Card className="p-6">
              <h2 id="delivery-info-heading" className="mb-3 flex items-center gap-2 text-h4 font-semibold text-ink">
                <Truck className="h-5 w-5 text-label" aria-hidden /> When and where we deliver
              </h2>
              {deliveryDays && (
                <p className="text-base text-ink">
                  <span className="font-semibold">Delivery days: </span>
                  <span>{deliveryDays}</span>
                </p>
              )}
              {areaCount > 0 && (
                <details open={areaCount <= 6} className="mt-4">
                  <summary className="min-h-11 cursor-pointer py-2 text-small font-semibold text-label">
                    Areas and delivery fees ({areaCount})
                  </summary>
                  <div className="overflow-x-auto">
                    <table className="mt-2 w-full text-left text-small">
                      <thead>
                        <tr className="border-b border-border text-body">
                          <th scope="col" className="py-2 pr-4 font-semibold">Area</th>
                          <th scope="col" className="py-2 pr-4 font-semibold">Delivery fee</th>
                          <th scope="col" className="py-2 font-semibold">Free from</th>
                        </tr>
                      </thead>
                      <tbody className="text-ink">
                        {areas.map((area) => (
                          <tr key={`${area.state}-${area.name}`} className="border-b border-border">
                            <th scope="row" className="py-2 pr-4 font-medium">{area.state || area.name}</th>
                            <td className="py-2 pr-4">{formatPrice(area.flat_rate)}</td>
                            <td className="py-2">{formatPrice(area.free_threshold)}</td>
                          </tr>
                        ))}
                        {everywhereElse && (
                          <tr>
                            <th scope="row" className="py-2 pr-4 font-medium">Everywhere else</th>
                            <td className="py-2 pr-4">{formatPrice(everywhereElse.flat_rate)}</td>
                            <td className="py-2">{formatPrice(everywhereElse.free_threshold)}</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}
            </Card>
          </section>
        )}

        {/*
          `noValidate`: handleSubmit checks every field, the terms box included,
          and marks them top to bottom. The terms box is natively `required`,
          and left to the browser it was the only control checked, so the first
          press pointed at the bottom of the page (P8-C-7).
        */}
        <form noValidate onSubmit={handleSubmit} className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="min-w-0 space-y-6">
            {showCard && startedFrom ? (
              <section
                aria-labelledby="checkout-delivery"
                className="flex flex-wrap items-center gap-3 rounded-card border border-border bg-white p-6"
              >
                <div className="min-w-0 flex-1">
                  <h2 id="checkout-delivery" className="scroll-mt-28 text-base font-bold text-ink">
                    Delivering to {startedFrom.label}
                  </h2>
                  <p className="mt-1 text-small text-ink">
                    {startedFrom.recipient_name}, {startedFrom.street}, {startedFrom.city}, {startedFrom.state}
                  </p>
                  {quote?.delivers && (
                    <p className="mt-1 text-small text-body">
                      {Number(quote.shipping_total) === 0
                        ? "Delivery is free."
                        : `Delivery ${formatPrice(quote.shipping_total)}.`}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setStartedFrom(null)}
                  className="inline-flex min-h-11 items-center rounded-pill px-3 text-small font-semibold text-label hover:underline"
                >
                  Change
                </button>
              </section>
            ) : (
            <section className={PANEL}>
              <h2 id="checkout-delivery" className="mb-6 scroll-mt-28 text-h4 font-semibold text-ink">Delivery details</h2>

              {saved.length > 0 && (
                <div className="mb-4 flex flex-wrap gap-2">
                  <span className="w-full text-small font-medium text-ink">
                    Use a saved address
                  </span>
                  {saved.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        setAddress(toFormAddress(entry));
                        setFieldErrors({});
                      }}
                      className="min-h-11 rounded-pill border border-control px-4 text-small text-ink hover:border-action hover:text-label"
                    >
                      {entry.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field label="Recipient name" id="recipient_name" error={fieldErrors.recipient_name} required className="md:col-span-2">
                  <Input name="recipient_name" value={address.recipient_name}
                    onChange={(e) => { setAddress({ ...address, recipient_name: e.target.value }); clearFieldError("recipient_name"); }}
                    onBlur={() => validateOnBlur("recipient_name", address.recipient_name)}
                    autoComplete="name" placeholder="e.g. Adaeze Okonkwo" />
                </Field>

                <Field label="Email" id="email" error={fieldErrors.email} required disabled={isAuthenticated} className="md:col-span-2">
                  <Input name="email" type="email" value={email}
                    onChange={(e) => { setEmail(e.target.value); clearFieldError("email"); }}
                    onBlur={() => validateOnBlur("email", email)}
                    autoComplete="email" placeholder="e.g. adaeze@gmail.com" />
                </Field>

                <Field label="Street address" id="street" error={fieldErrors.street} required className="md:col-span-2">
                  <Input name="street" value={address.street}
                    onChange={(e) => { setAddress({ ...address, street: e.target.value }); clearFieldError("street"); }}
                    onBlur={() => validateOnBlur("street", address.street)}
                    autoComplete="street-address" placeholder="e.g. 12 Awolowo Road, Ikoyi" />
                </Field>

                <Field label="City" id="city" error={fieldErrors.city} required>
                  <Input name="city" value={address.city}
                    onChange={(e) => { setAddress({ ...address, city: e.target.value }); clearFieldError("city"); }}
                    onBlur={() => validateOnBlur("city", address.city)}
                    autoComplete="address-level2" placeholder="e.g. Ikeja" />
                </Field>

                {/* A select, not a text box: shipping is looked up by exact
                    state name, so a typo silently quotes the wrong fee. The
                    text fallback keeps checkout usable if /states/ fails. */}
                <Field label="State" id="state" error={fieldErrors.state || stateRefusal || undefined} required>
                  {states.length > 0 ? (
                    <Select name="state" value={address.state}
                      onChange={(e) => { setAddress({ ...address, state: e.target.value }); clearFieldError("state"); }}
                      options={[
                        { value: "", label: "Choose a state" },
                        ...states.map((entry) => ({ value: entry.name, label: entry.name })),
                      ]} />
                  ) : (
                    <Input name="state" value={address.state}
                      onChange={(e) => { setAddress({ ...address, state: e.target.value }); clearFieldError("state"); }}
                      autoComplete="address-level1" placeholder="e.g. Lagos" />
                  )}
                </Field>

                <Field label="Postal code (optional)" id="postal_code" error={fieldErrors.postal_code}>
                  <Input name="postal_code" value={address.postal_code}
                    onChange={(e) => { setAddress({ ...address, postal_code: e.target.value }); clearFieldError("postal_code"); }}
                    onBlur={() => validateOnBlur("postal_code", address.postal_code)}
                    autoComplete="postal-code" placeholder="e.g. 100001 (optional)" />
                </Field>

                <Field label="Phone" id="phone" error={fieldErrors.phone} required>
                  <Input name="phone" type="tel" value={address.phone}
                    onChange={(e) => { setAddress({ ...address, phone: e.target.value }); clearFieldError("phone"); }}
                    onBlur={() => validateOnBlur("phone", address.phone)}
                    autoComplete="tel" placeholder="e.g. 08039876543" />
                </Field>
              </div>
            </section>
            )}

            <section className={PANEL}>
              <h2 id="checkout-payment" className="mb-4 scroll-mt-28 text-base font-bold text-ink">How you pay</h2>

              <div role="radiogroup" aria-labelledby="checkout-payment" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {METHODS.filter(({ value }) => value === "PAYSTACK" || config?.cod_enabled).map(({ value, title, body }) => (
                  <label
                    key={value}
                    className={cx(
                      "flex min-h-22 cursor-pointer flex-col gap-1 rounded-input border-2 bg-white p-4 transition-colors",
                      "border-border hover:border-action",
                      "has-[input:disabled]:cursor-not-allowed has-[input:disabled]:border-dashed has-[input:disabled]:hover:border-border",
                      "has-[input:checked]:border-action has-[input:checked]:bg-brand-bg",
                      "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-action",
                    )}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value={value}
                      checked={method === value}
                      disabled={value === "COD" && cashRefusal !== ""}
                      onChange={() => setPaymentMethod(value)}
                      className="sr-only"
                    />
                    <span className={cx("text-base font-bold", value === "COD" && cashRefusal ? "text-body" : "text-ink")}>{title}</span>
                    <span className="text-small text-body">{value === "COD" && cashRefusal ? cashRefusal : body}</span>
                  </label>
                ))}
              </div>

              {cashRefusal && config?.cod_enabled && !isAuthenticated && (
                <p className="mt-3 text-small text-body">
                  Have an account?{" "}
                  <Link href="/login?next=/checkout" className="font-semibold text-label underline">
                    Sign in
                  </Link>{" "}
                  and your cart comes with you.
                </p>
              )}

              <p className="mt-3 text-small text-body">
                {method === "COD"
                  ? `Have ${quote ? formatPrice(quote.grand_total) : "the total"} ready in cash for the driver.`
                  : "You leave Kuyash for Paystack to pay, then come straight back here. We never see your card."}
              </p>
            </section>

            <section className={PANEL}>
              <Field label="Order notes (optional)" id="notes">
                <Textarea name="notes" value={notes}
                  onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={500}
                  placeholder="e.g. Call when you reach the estate gate — blue gate opposite the pharmacy." />
              </Field>
            </section>
          </div>

          <aside aria-labelledby="checkout-review" className="min-w-0">
            <Card className="sticky top-24 p-6">
              <h2 id="checkout-review" className="mb-6 scroll-mt-28 font-serif text-h4 font-bold text-ink">Your order</h2>

              <ul className="mb-6 max-h-72 space-y-3 overflow-y-auto">
                {(priced?.quote.lines ?? []).map((line) => {
                  const photo = photos.get(line.product_slug);
                  return (
                    <li key={line.product_slug} className="flex items-center gap-3 text-small">
                      <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-input bg-mist">
                        {photo ? (
                          <Image src={photo} alt="" fill sizes="48px" className="object-cover" />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-label">
                            <ShoppingBasket className="h-5 w-5" aria-hidden />
                          </span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-ink">{line.product_name}</span>
                        <span className="text-caption text-body">
                          {line.quantity} × {formatPrice(line.unit_price)}
                        </span>
                      </span>
                      <span className="font-semibold text-ink">{formatPrice(line.line_total)}</span>
                    </li>
                  );
                })}
              </ul>

              {quote ? (
                <>
                  <dl className="space-y-3 border-b border-border pb-4 text-small">
                    <div className="flex justify-between">
                      <dt className="text-body">Subtotal</dt>
                      <dd className="font-semibold text-ink">{formatPrice(quote.subtotal)}</dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-y-3">
                      <dt className="text-body">Delivery</dt>
                      <dd className="font-semibold text-ink">
                        {notDelivered ? (
                          // No fee covers it: never "Free" (P8-C-1).
                          address.state ? (
                            <span className="text-tone-danger">Not delivered there</span>
                          ) : (
                            <span className="font-normal text-body">Choose a state</span>
                          )
                        ) : Number(quote.shipping_total) === 0 ? (
                          <span className="text-tone-success">Free</span>
                        ) : (
                          formatPrice(quote.shipping_total)
                        )}
                      </dd>
                      {/* A <dl> may hold only dt/dd groups, so the hint is a
                          second description of the delivery line. */}
                      {/* Only while delivery costs something: beside "Free" (a ₦0
                          fee) or a refused state it was nonsense (P8-C-1). */}
                      {!notDelivered && Number(quote.shipping_total) > 0 &&
                        Number(quote.amount_to_free_shipping) > 0 && (
                        <dd className="w-full text-caption text-tone-warning">
                          Add {formatPrice(quote.amount_to_free_shipping)} more for free delivery.
                        </dd>
                      )}
                    </div>
                    {/* No VAT is charged at 0 %, so there is no line for it (D-26). */}
                    {Number(quote.tax_rate) > 0 && (
                      <div className="flex justify-between">
                        <dt className="text-body">
                          VAT ({(Number(quote.tax_rate) * 100).toFixed(1)}%)
                        </dt>
                        <dd className="font-semibold text-ink">{formatPrice(quote.tax_total)}</dd>
                      </div>
                    )}
                  </dl>

                  <div className="mb-6 flex items-center justify-between pt-4">
                    <span className="text-lead font-semibold text-ink">Total</span>
                    <span className="text-h4 font-bold text-label">
                      {formatPrice(quote.grand_total)}
                    </span>
                  </div>
                </>
              ) : quoteProblem ? (
                <div role="alert" className="mb-6 rounded-input bg-tone-danger-bg p-4 text-small text-tone-danger">
                  <p className="mb-3">{quoteProblem}</p>
                  <Button variant="secondary" size="sm" loading={quoting} onClick={() => void refreshQuote(true)}>
                    Try again
                  </Button>
                </div>
              ) : (
                <p className="mb-6 flex items-center gap-2 text-small text-body">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Calculating…
                </p>
              )}

              <div className="mb-4">
                <AcceptTermsField
                  checked={acceptTerms}
                  onChange={(checked) => {
                    setAcceptTerms(checked);
                    if (checked) clearFieldError("accept_terms");
                  }}
                  error={fieldErrors.accept_terms}
                />
              </div>

              <div className="space-y-3">
                <ActionMessage notice={submitNotice} at="submit" />
                <Button type="submit" size="md" className="w-full" loading={submitting} disabled={quoting || !quote}>
                  {submitting
                    ? "Placing order…"
                    : method === "COD"
                      ? "Place order, pay on delivery"
                      : quote
                        ? `Pay ${formatPrice(quote.grand_total)} with Paystack`
                        : "Pay with Paystack"}
                </Button>
              </div>

              <p className="mt-4 text-center text-caption text-body">
                Stock is held for you while you pay. Totals are calculated by Kuyash Farms.
              </p>
            </Card>
          </aside>
        </form>
      </div>
    </main>
  );
}

/** A form panel: the Card surface, as a `section`. */
const PANEL = "rounded-card border border-border bg-white p-6";

/** The payment methods, as the design words them. Cash only where it is offered. */
const METHODS: { value: PaymentMethod; title: string; body: string }[] = [
  { value: "PAYSTACK", title: "Pay online now", body: "Card, bank transfer or USSD through Paystack." },
  { value: "COD", title: "Cash on delivery", body: "Pay the driver when it arrives." },
];
