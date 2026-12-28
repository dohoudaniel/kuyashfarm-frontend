"use client";

/**
 * Where Paystack sends the customer after they pay.
 *
 * This URL has been Paystack's `callback_url` since Phase 4 and the page did
 * not exist — customers landed on a 404 immediately after being charged.
 *
 * Two things this page deliberately does *not* do:
 *
 *  1. It does not trust the redirect. Anyone can visit this URL with any
 *     reference; the payment is only real because the API re-asks Paystack.
 *  2. It does not treat "not paid yet" as failure. Paystack redirects the
 *     browser and calls the webhook independently, and the browser usually
 *     wins the race, so a first look can legitimately show PENDING. We poll a
 *     few times before saying anything discouraging — telling someone their
 *     payment failed when it succeeded is the worst outcome available here.
 *
 * The states and their words are the customer area's (owner, 16 December
 * 2026; design "Checkout and payment states"). A payment Paystack reports as
 * failed can be tried again, or paid on delivery instead where the farm
 * offers that; the API decides whether either is still possible and says why
 * not.
 */

import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { AlertCircle, CheckCircle2, Clock, Loader2 } from "lucide-react";

import { Button, TONE_CLASSES, cx, type Tone } from "@kuyash/ui";
import { Field, Input } from "@kuyash/ui/Field";
import { formatPrice } from "@kuyash/ui/utils";
import { ApiError } from "@kuyash/api/client";
import { getStoreConfig } from "@kuyash/api/cart";
import { payOnDeliveryInstead, startPayment, verifyPayment } from "@kuyash/api/orders";
import { guestEmailFor, rememberGuestOrder } from "@kuyash/api/guest-order";
import { forgetPendingPayment } from "@kuyash/api/pending-payment";
import { useAuth } from "@kuyash/auth/AuthContext";
import { useCartStore } from "@kuyash/site-kit/store/useCartStore";

import { InShell } from "@/components/account/AccountContext";

type Outcome =
  | "checking"
  | "paid"
  | "pending"
  | "failed"
  | "unfinished"
  | "refunding"
  | "cancelled"
  | "whose"
  | "unmatched"
  | "cash";

/** Paystack's redirect usually beats its own webhook. Give it a moment. */
const ATTEMPTS = 5;
const GAP_MS = 2000;
/** A page left at Paystack is asked about twice, in case the money was just landing. */
const ABANDONED_AFTER = 2;

export default function ConfirmClient() {
  const params = useSearchParams();
  const inShell = useContext(InShell);
  const reloadCart = useCartStore((state) => state.load);
  const { isLoading: sessionLoading, isAuthenticated, user } = useAuth();

  // Paystack sends both; `reference` is ours, `trxref` is theirs.
  const reference = params.get("reference") ?? params.get("trxref") ?? "";

  // Derived during render: a missing reference is knowable from the URL on the
  // first pass, so setting it from an effect just costs a cascading render.
  const [outcome, setOutcome] = useState<Outcome>(reference ? "checking" : "unmatched");
  const [orderNumber, setOrderNumber] = useState(reference);
  const [message, setMessage] = useState(reference ? "" : "This link is missing its payment reference.");
  const [attempt, setAttempt] = useState(1);
  const [cashTotal, setCashTotal] = useState("");
  const [codOn, setCodOn] = useState(false);
  // For signed-in customers with a confirmed email (A4 BIZ-5). The API holds
  // the other limits, and its reason is shown if it refuses.
  const codOffered = codOn && isAuthenticated && user?.is_email_verified !== false;
  const [busy, setBusy] = useState<"" | "retry" | "cash">("");
  const [problem, setProblem] = useState("");
  const [email, setEmail] = useState("");
  const [asking, setAsking] = useState(false);
  const started = useRef(false);

  const check = useCallback(async (typed?: string) => {
    for (let tries = 1; tries <= ATTEMPTS; tries += 1) {
      try {
        const result = await verifyPayment(reference, typed ?? guestEmailFor(reference));
        setOrderNumber(result.order_number);
        // For the order's own page, and for paying again from here.
        if (typed) rememberGuestOrder(result.order_number, typed);

        if (result.payment_status === "PAID") {
          setOutcome("paid");
          forgetPendingPayment(result.order_number);
          // The order consumed the cart server-side; drop the local copy so
          // the badge doesn't still show the items they just bought.
          void reloadCart();
          return;
        }
        // Before "cancelled", which says no money was taken.
        if (result.outcome === "REFUNDING") {
          setOutcome("refunding");
          return;
        }
        if (result.status === "CANCELLED") {
          setOutcome("cancelled");
          forgetPendingPayment(result.order_number);
          return;
        }
        // The order itself stays UNPAID after a decline, so the customer can
        // pay again: only the attempt says it was declined (A4 FE-3).
        if (result.outcome === "DECLINED" || result.payment_status === "FAILED") {
          setOutcome("failed");
          return;
        }
        if (result.outcome === "ABANDONED" && tries >= ABANDONED_AFTER) {
          setOutcome("unfinished");
          return;
        }
      } catch (caught) {
        // A 403 means we cannot tell this order is theirs: a guest whose bank
        // app came back in another tab, where nothing is remembered. Ask for
        // the email address; paying again is the last thing to offer them
        // (A4 UX-12).
        if (caught instanceof ApiError && caught.status === 403) {
          if (typed) setProblem("That email address does not match this order. Check it and try again.");
          setOutcome("whose");
          return;
        }
        if (caught instanceof ApiError && caught.status === 404) {
          setOutcome("unmatched");
          setMessage(
            "We couldn't match that payment to an order. If you were charged, " +
              "contact us with the reference below and we'll sort it out.",
          );
          return;
        }
        // Anything else is likely transient; fall through and retry.
      }

      if (tries < ATTEMPTS) {
        await new Promise((resolve) => setTimeout(resolve, GAP_MS));
        // Bumped after the wait, never synchronously on entry.
        setAttempt(tries + 1);
      }
    }

    // Still not confirmed. The webhook is authoritative and will land; this is
    // a slow path, not a failure, and it must not read like one.
    setOutcome("pending");
  }, [reference, reloadCart]);

  useEffect(() => {
    if (!reference) return;
    // Not before the session is restored: asked without it, the API refuses
    // to show a signed-in customer their own order, and the page told people
    // who had paid that we could not confirm it (A4 FE-2).
    if (sessionLoading) return;
    if (started.current) return;
    started.current = true;
    // Fetch-on-mount: every setState inside `check` runs after an await, not
    // synchronously in the effect body. The rule cannot see past the async
    // boundary, so it is suppressed here rather than the code contorted.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void check();
  }, [reference, check, sessionLoading]);

  // Cash on delivery is offered only where the farm delivers that way.
  useEffect(() => {
    if (outcome !== "failed" && outcome !== "unfinished") return;
    let cancelled = false;
    getStoreConfig().then(
      (config) => !cancelled && setCodOn(Boolean(config?.cod_enabled)),
      () => !cancelled && setCodOn(false),
    );
    return () => {
      cancelled = true;
    };
  }, [outcome]);

  async function sayWhose(event: React.FormEvent) {
    event.preventDefault();
    setProblem("");
    setAsking(true);
    setAttempt(1);
    await check(email.trim());
    setAsking(false);
  }

  async function tryAgain() {
    setBusy("retry");
    setProblem("");
    try {
      const payment = await startPayment(orderNumber, guestEmailFor(orderNumber));
      if (payment) {
        window.location.href = payment.authorization_url;
        return;
      }
      // An earlier attempt was paid after all.
      setOutcome("paid");
      void reloadCart();
    } catch (caught) {
      setProblem(caught instanceof ApiError ? caught.message : "We could not start the payment. Please try again.");
    }
    setBusy("");
  }

  async function payCash() {
    setBusy("cash");
    setProblem("");
    try {
      const order = await payOnDeliveryInstead(orderNumber, guestEmailFor(orderNumber));
      setCashTotal(order.grand_total);
      setOutcome("cash");
      forgetPendingPayment(orderNumber);
      void reloadCart();
    } catch (caught) {
      setProblem(
        caught instanceof ApiError ? caught.message : "We could not switch this order to cash on delivery. Please try again.",
      );
    }
    setBusy("");
  }

  const number = <span className="font-code text-ink">{orderNumber}</span>;

  return (
    <main className={cx("min-h-screen", !inShell && "bg-cream pt-28 pb-section-sm")}>
      <div className="px-4 pt-6 pb-12 sm:px-6 lg:px-8 lg:pt-10">
        <section className="flex max-w-2xl flex-col items-start gap-3.5 rounded-card border border-border bg-white p-6 sm:p-10">
          {/* One live region for every outcome, so a screen reader hears the
              check finish without moving focus. */}
          <div role="status" className="flex flex-col items-start gap-3.5">
            {outcome === "checking" && (
              <>
                <Badge tone="success" icon={Loader2} spin />
                <h1 className={TITLE}>Checking your payment</h1>
                <p className={BODY}>Paystack sent you back. We are confirming with them that the money arrived.</p>
                <p className={SMALL}>This usually takes a few seconds. Please keep this page open.</p>
                <div className="flex w-full max-w-sm gap-1.5" aria-hidden>
                  {Array.from({ length: ATTEMPTS }, (_, index) => (
                    <span
                      key={index}
                      className={cx("h-1.5 flex-1 rounded-pill", index < attempt ? "bg-action" : "bg-border")}
                    />
                  ))}
                </div>
                {attempt > 1 && (
                  <p className={SMALL}>
                    Check {attempt} of {ATTEMPTS} with Paystack.
                  </p>
                )}
              </>
            )}

            {outcome === "paid" && (
              <>
                <Badge tone="success" icon={CheckCircle2} />
                <h1 className={TITLE}>Paid. Your order is confirmed</h1>
                <p className={BODY}>
                  We have your payment and we have started on order {number}. A receipt is on its way to your email.
                </p>
                <p className={SMALL}>
                  {isAuthenticated
                    ? "You can follow it from Orders at any time."
                    : "Follow it with the button below. On another device you will need the order number and the email address you gave us."}
                </p>
              </>
            )}

            {outcome === "pending" && (
              <>
                <Badge tone="warning" icon={Clock} />
                <h1 className={TITLE}>Your payment is still being processed</h1>
                <p className={BODY}>
                  Paystack has not confirmed it yet for order {number}. Bank transfers and USSD can take a few minutes.
                  You do not need to pay again.
                </p>
                <p className={SMALL}>
                  Your order shows Waiting for payment until it lands, then changes to Paid by itself. We will email
                  you too.
                </p>
              </>
            )}

            {outcome === "failed" && (
              <>
                <Badge tone="danger" icon={AlertCircle} />
                <h1 className={TITLE}>The payment did not go through</h1>
                <p className={BODY}>
                  Paystack reported it was declined or cancelled, so no money was taken. Your order {number} is kept and
                  your stock is held for a while.
                </p>
                <p className={SMALL}>
                  {codOffered
                    ? "Try again with Paystack, or switch to cash on delivery."
                    : "Try again with Paystack: card, bank transfer or USSD."}
                </p>
              </>
            )}

            {outcome === "unfinished" && (
              <>
                <Badge tone="warning" icon={Clock} />
                <h1 className={TITLE}>This order is not paid yet</h1>
                <p className={BODY}>
                  Paystack shows no payment for order {number}. The order is kept and your stock is held for a while.
                </p>
                <p className={SMALL}>
                  If you have just sent a bank transfer, wait a few minutes: the order changes to Paid by itself.
                </p>
              </>
            )}

            {outcome === "refunding" && (
              <>
                <Badge tone="warning" icon={Clock} />
                <h1 className={TITLE}>Your payment is being refunded</h1>
                <p className={BODY}>
                  Your payment arrived, but order {number} could no longer take it. We are returning all of it.
                </p>
                <p className={SMALL}>
                  It goes back to the card or account you paid with. Banks usually take 5 to 10 working days to show
                  it. We will email you.
                </p>
              </>
            )}

            {outcome === "cancelled" && (
              <>
                <Badge tone="neutral" icon={AlertCircle} />
                <h1 className={TITLE}>This order was cancelled</h1>
                <p className={BODY}>
                  The payment for order {number} did not go through and the order was cancelled, so no money was
                  taken.
                </p>
                <p className={SMALL}>The items went back on sale. You can order them again from the shop.</p>
              </>
            )}

            {outcome === "cash" && (
              <>
                <Badge tone="success" icon={CheckCircle2} />
                <h1 className={TITLE}>Order placed. Pay when it arrives</h1>
                <p className={BODY}>
                  Order {number} is with us. Have {formatPrice(cashTotal)} ready in cash for the driver.
                </p>
                <p className={SMALL}>We confirm it and tell you when it is on the way.</p>
              </>
            )}

            {outcome === "whose" && (
              <>
                <Badge tone="warning" icon={Clock} />
                <h1 className={TITLE}>
                  {isAuthenticated ? "This order is not on your account" : "Which email did you order with?"}
                </h1>
                <p className={BODY}>
                  {isAuthenticated
                    ? "It was placed with another account, or without signing in. Sign out and open this page again, or contact us with the reference below. Please do not pay again before you have checked."
                    : "We need it to show you what became of this payment. Please do not pay again before you have checked."}
                </p>
                <p className={SMALL}>
                  Reference: <span className="font-code text-ink">{reference}</span>
                </p>
              </>
            )}

            {outcome === "unmatched" && (
              <>
                <Badge tone="danger" icon={AlertCircle} />
                <h1 className={TITLE}>We couldn&apos;t confirm this payment</h1>
                <p className={BODY}>{message}</p>
                {reference && (
                  <p className={SMALL}>
                    Reference: <span className="font-code text-ink">{reference}</span>
                  </p>
                )}
              </>
            )}
          </div>

          {problem && (
            <p role="alert" className="w-full rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
              {problem}
            </p>
          )}

          {/* Signed in, the API goes by the account and not by an email. */}
          {outcome === "whose" && isAuthenticated && <Button href="/contact">Contact us</Button>}
          {outcome === "whose" && !isAuthenticated && (
            <form onSubmit={(event) => void sayWhose(event)} className="flex w-full max-w-sm flex-col gap-3">
              <Field label="Email address">
                <Input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  autoComplete="email"
                />
              </Field>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <Button type="submit" loading={asking}>
                  Check my payment
                </Button>
                <Button href="/contact" variant="secondary">
                  Contact us
                </Button>
              </div>
            </form>
          )}

          <div className="mt-1.5 flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap">
            {(outcome === "paid" || outcome === "cash") && (
              <>
                <Button href={`/orders/${orderNumber}`}>Follow your order</Button>
                <Button href="/shop" variant="secondary">
                  Keep shopping
                </Button>
              </>
            )}
            {outcome === "pending" && (
              <>
                <Button href={`/orders/${orderNumber}`}>See your order</Button>
                <Button href="/shop" variant="secondary">
                  Keep shopping
                </Button>
              </>
            )}
            {outcome === "refunding" && (
              <>
                <Button href={`/orders/${orderNumber}`}>See the order</Button>
                <Button href="/contact" variant="secondary">
                  Contact us
                </Button>
              </>
            )}
            {(outcome === "failed" || outcome === "unfinished") && (
              <>
                <Button onClick={() => void tryAgain()} loading={busy === "retry"} disabled={busy !== ""}>
                  {outcome === "failed" ? "Try paying again" : "Pay now"}
                </Button>
                {codOffered && (
                  <Button
                    variant="secondary"
                    onClick={() => void payCash()}
                    loading={busy === "cash"}
                    disabled={busy !== ""}
                  >
                    Pay on delivery instead
                  </Button>
                )}
              </>
            )}
            {outcome === "cancelled" && (
              <>
                <Button href="/shop">Keep shopping</Button>
                <Button href={`/orders/${orderNumber}`} variant="secondary">
                  See the order
                </Button>
              </>
            )}
            {outcome === "unmatched" && (
              <>
                <Button href="/contact">Contact us</Button>
                <Button href="/checkout" variant="secondary">
                  Back to checkout
                </Button>
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

const TITLE = "font-serif text-h3 font-bold text-ink";
const BODY = "max-w-prose text-base text-ink";
const SMALL = "max-w-prose text-small text-body";

/** The outcome's icon on its status tone. */
function Badge({ tone, icon: Icon, spin = false }: { tone: Tone; icon: LucideIcon; spin?: boolean }) {
  return (
    <span className={cx("flex h-14 w-14 items-center justify-center rounded-pill", TONE_CLASSES[tone])}>
      <Icon className={cx("h-7 w-7", spin && "animate-spin motion-reduce:animate-none")} aria-hidden />
    </span>
  );
}
