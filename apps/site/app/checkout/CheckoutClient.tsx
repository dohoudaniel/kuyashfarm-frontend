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

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Banknote,
  Check,
  ChevronRight,
  Loader2,
  Lock,
  ShoppingBag,
  ShoppingBasket,
  Truck,
  Wallet,
} from "lucide-react";

import { Button, Card, EmptyState, Field, Input, SectionHeader, Select, Textarea, cx } from "@kuyash/ui";
import { ApiError } from "@kuyash/api/client";
import { getQuote, getStoreConfig, placeOrder } from "@kuyash/api/cart";
import { startPayment } from "@kuyash/api/orders";
import { rememberGuestOrder } from "@kuyash/api/guest-order";
import { useAuth } from "@kuyash/auth/AuthContext";
import { useCartStore } from "@kuyash/site-kit/store/useCartStore";
import type { CheckoutQuote, DeliveryInfo, PaymentMethod, StoreConfig } from "@kuyash/api/types";
import { formatPrice } from "@kuyash/ui/utils";
import { randomUUID } from "@kuyash/api/uuid";
import { listStates, type State } from "@kuyash/api/applications";
import { listAddresses } from "@kuyash/api/auth";
import { AcceptTermsField } from "@kuyash/ui/AcceptTermsField";
import { ActionMessage, type Notice } from "@kuyash/ui/ActionMessage";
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
  const { user, isAuthenticated } = useAuth();
  const { cart, error: cartError, load: loadCart } = useCartStore();

  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("PAYSTACK");
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [config, setConfig] = useState<StoreConfig | null>(null);
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
   * One key per checkout attempt, reused across retries.
   *
   * A double-clicked button or a dropped connection then returns the original
   * order rather than creating a second one and reserving stock twice.
   */
  const idempotencyKey = useMemo(() => randomUUID(), []);

  useEffect(() => {
    void loadCart();
    getStoreConfig().then(setConfig).catch(() => undefined);
    // Best-effort: if this fails the select falls back to a plain text box
    // below rather than blocking checkout on a secondary lookup.
    listStates().then(setStates).catch(() => undefined);
  }, [loadCart]);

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
        }
      })
      .catch(() => undefined);
  }, [isAuthenticated]);

  useEffect(() => {
    if (user) setEmail((current) => current || user.email);
  }, [user]);

  // Re-quote whenever the delivery state changes: shipping is per-state, and
  // the threshold for free delivery can be overridden per rule.
  const refreshQuote = useCallback(async () => {
    // The order's totals are fixed once it is placed; the emptied basket has none.
    if (orderPlaced.current) return;
    setQuoting(true);
    try {
      setQuote(await getQuote(address.state));
      setError(null);
    } catch (err) {
      setQuote(null);
      if (err instanceof ApiError && err.status !== 400) setError(err.message);
    } finally {
      setQuoting(false);
    }
  }, [address.state]);

  useEffect(() => {
    const timer = setTimeout(() => void refreshQuote(), 300);
    return () => clearTimeout(timer);
  }, [refreshQuote, cart?.updated_at]);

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
      document.getElementById(Object.keys(problems)[0]!)?.focus();
      return;
    }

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
          payment_method: paymentMethod,
          customer_notes: notes,
          accept_terms: acceptTerms,
        },
        idempotencyKey,
      );

      // A guest has no session, and the API checks ownership before it will
      // show or confirm an order — so remember the email the order was placed
      // with. sessionStorage, not localStorage: this dies with the tab, and it
      // is never needed again.
      if (!isAuthenticated) {
        rememberGuestOrder(order.order_number, email);
      }
      placed = true;
      orderPlaced.current = true;

      if (paymentMethod === "COD") {
        await loadCart();
        router.push(`/orders/${order.order_number}?placed=1`);
        return;
      }

      // Hand off to Paystack. We never see the card.
      // A guest proves the order is theirs with its email, as on every
      // other guest order call.
      const payment = await startPayment(order.order_number, isAuthenticated ? undefined : email);
      // `null`: already paid. Let the confirmation page say so.
      window.location.href = payment
        ? payment.authorization_url
        : `/checkout/confirm?reference=${encodeURIComponent(order.order_number)}`;
    } catch (err) {
      if (err instanceof ApiError) {
        // A card start that fails leaves the order waiting; choosing cash on
        // delivery then places it as that (P8-C-9), so say so when it is offered.
        const instead =
          placed && config?.cod_enabled
            ? " Your order is saved: you can choose Cash on delivery and place it now."
            : "";
        refuse(err.message + instead);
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
  // for about a second before the form, on every full page load.
  if (!cart) {
    return (
      <main className="min-h-screen bg-cream pt-24 pb-section-sm">
        <div className="content-container max-w-3xl text-center">
          {cartError ? (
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
    return (
      <main className="min-h-screen bg-cream pt-24 pb-section-sm">
        <div className="content-container max-w-3xl">
          <h1 className="mb-8 text-center font-serif text-h2 font-bold text-ink md:text-h1">Your cart is empty</h1>
          <EmptyState
            icon={ShoppingBag}
            title="Add something to your cart before checking out."
            description="Everything for sale, with today's prices, is in the shop."
            action={{ label: "Browse the shop", href: "/categories" }}
          />
        </div>
      </main>
    );
  }

  // Photos come from the cart; the quote lines carry no image of their own.
  const photos = new Map(items.map((item) => [item.product_slug, item.image]));

  // The step indicator follows the form. Delivery is done once every field
  // it asks for has something in it; payment always has a method chosen, so
  // the customer is then at the review and the button.
  const deliveryFilled =
    [address.recipient_name, address.street, address.city, address.state, address.phone].every((value) =>
      value.trim(),
    ) && (isAuthenticated || email.trim() !== "");
  const steps = [
    { id: "checkout-delivery", label: "Delivery details", done: deliveryFilled },
    { id: "checkout-payment", label: "Payment", done: deliveryFilled },
    { id: "checkout-review", label: "Review and place order", done: false },
  ];
  const currentStep = deliveryFilled ? 2 : 0;

  const deliveryDays = delivery?.delivery_days || config?.delivery_days || "";
  const areas = delivery?.areas ?? [];
  const everywhereElse = delivery?.everywhere_else ?? null;
  const areaCount = areas.length + (everywhereElse ? 1 : 0);

  return (
    <main className="min-h-screen bg-cream pt-24 pb-section-sm">
      <div className="content-container">
        <Link
          href="/categories"
          className="mb-6 inline-flex min-h-11 items-center gap-2 text-small font-semibold text-label hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> Continue shopping
        </Link>

        <SectionHeader as="h1" title="Checkout" className="mb-6" />

        <nav aria-label="Checkout steps" className="mb-8">
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-2">
            {steps.map((step, index) => {
              const current = index === currentStep;
              return (
                <li key={step.id} className="inline-flex items-center gap-2">
                  {index > 0 && <ChevronRight className="h-4 w-4 text-body" aria-hidden />}
                  <a
                    href={`#${step.id}`}
                    aria-current={current ? "step" : undefined}
                    className={cx(
                      "inline-flex min-h-11 items-center gap-2 rounded-pill px-3 text-small font-semibold",
                      current ? "bg-action text-white" : "text-ink hover:bg-white",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cx(
                        "flex h-6 w-6 items-center justify-center rounded-pill text-caption",
                        current ? "bg-white text-label" : step.done ? "bg-tone-success-bg text-tone-success" : "border border-control text-body",
                      )}
                    >
                      {step.done ? <Check className="h-3.5 w-3.5" /> : index + 1}
                    </span>
                    {step.label}
                    {step.done && <span className="sr-only">(done)</span>}
                  </a>
                </li>
              );
            })}
          </ol>
        </nav>

        {(deliveryDays || areaCount > 0) && (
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

        {error && (
          <div role="alert" className="mb-6 rounded-input bg-tone-danger-bg p-4 text-small text-tone-danger">
            {error}
          </div>
        )}

        {/*
          `noValidate`: handleSubmit checks every field, the terms box included,
          and marks them top to bottom. The terms box is natively `required`,
          and left to the browser it was the only control checked, so the first
          press pointed at the bottom of the page (P8-C-7).
        */}
        <form noValidate onSubmit={handleSubmit} className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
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

            <section className={PANEL}>
              <h2 id="checkout-payment" className="mb-6 scroll-mt-28 text-h4 font-semibold text-ink">Payment</h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <button type="button" onClick={() => setPaymentMethod("PAYSTACK")}
                  aria-pressed={paymentMethod === "PAYSTACK"}
                  className={paymentOptionClasses(paymentMethod === "PAYSTACK")}>
                  <Wallet className={cx("mb-2 h-6 w-6", paymentMethod === "PAYSTACK" ? "text-label" : "text-body")} aria-hidden />
                  <p className="font-semibold text-ink">Card or transfer</p>
                  <p className="text-caption text-body">Secured by Paystack</p>
                </button>

                {config?.cod_enabled && (
                  <button type="button" onClick={() => setPaymentMethod("COD")}
                    aria-pressed={paymentMethod === "COD"}
                    className={paymentOptionClasses(paymentMethod === "COD")}>
                    <Banknote className={cx("mb-2 h-6 w-6", paymentMethod === "COD" ? "text-label" : "text-body")} aria-hidden />
                    <p className="font-semibold text-ink">Cash on delivery</p>
                    <p className="text-caption text-body">Pay when it arrives</p>
                  </button>
                )}
              </div>

              {paymentMethod === "PAYSTACK" && (
                <p className="mt-4 flex items-start gap-2 rounded-input bg-tone-info-bg p-4 text-small text-tone-info">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  You will be taken to Paystack to pay. Your card details are entered there and
                  never reach Kuyash Integrated Farm.
                </p>
              )}
            </section>

            <section className={PANEL}>
              <Field label="Order notes (optional)" id="notes">
                <Textarea name="notes" value={notes}
                  onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={500}
                  placeholder="e.g. Call when you reach the estate gate — blue gate opposite the pharmacy." />
              </Field>
            </section>
          </div>

          <aside aria-labelledby="checkout-review" className="lg:col-span-1">
            <Card className="sticky top-24 p-6">
              <h2 id="checkout-review" className="mb-6 scroll-mt-28 text-h4 font-semibold text-ink">Order summary</h2>

              <ul className="mb-6 max-h-72 space-y-3 overflow-y-auto">
                {(quote?.lines ?? []).map((line) => {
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
                <Button type="submit" size="lg" className="w-full" loading={submitting} disabled={quoting || !quote}>
                  {submitting ? "Placing order…" : paymentMethod === "COD" ? "Place order" : "Pay with Paystack"}
                </Button>
              </div>

              <p className="mt-4 text-center text-caption text-body">
                Totals are calculated by Kuyash Integrated Farm and confirmed before payment.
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

/** A payment method: a pressed button, outlined in the action colour when chosen. */
function paymentOptionClasses(selected: boolean): string {
  return cx(
    "rounded-card border-2 p-4 text-left transition-colors",
    selected ? "border-action bg-tone-success-bg" : "border-control bg-white hover:border-action",
  );
}
