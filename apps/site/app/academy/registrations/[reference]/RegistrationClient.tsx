"use client";

/**
 * A single academy booking.
 *
 * The backend has been emailing this URL since Phase 6 and the page did not
 * exist, so every booking confirmation dead-ended on a 404.
 *
 * Two audiences land here: someone who has just booked (pushed straight from
 * the class page) and someone clicking a link in an email days later, possibly
 * on a different device with no session. The second case is why anonymous
 * visitors are offered an email box rather than a locked door.
 *
 * Layout (AB-5): the status is a StatusPill from the shared tone map, the
 * amount a Price, and cancelling asks in a ConfirmDialog, never the browser's
 * own dialog (D-18).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, CalendarDays, Clock, Loader2, MapPin } from "lucide-react";

import { Breadcrumb, Button, ConfirmDialog, Field, Input, Price, StatusPill } from "@kuyash/ui";
import { dateText, timeText } from "@/components/academy/format";
import { ApiError } from "@kuyash/api/client";
import {
  cancelRegistration,
  getClass,
  getRegistration,
  payForRegistration,
  verifyClassPayment,
  type Registration,
} from "@kuyash/api/academy";
import { registrationEmailFor } from "@kuyash/api/guest-registration";
import { useAuth } from "@kuyash/auth/AuthContext";
import { formatPrice } from "@kuyash/ui/utils";
import { validateEmail } from "@kuyash/site-kit/lib/validation";

/** One sentence under the status: what it means for the customer. */
const STATUS_BLURB: Record<Exclude<Registration["status"], "PENDING_PAYMENT">, string> = {
  CONFIRMED: "You're all set. We'll see you on the day.",
  ATTENDED: "Thank you for coming. Your certificate follows by email.",
  CANCELLED: "This booking was cancelled and the seat released.",
  NO_SHOW: "This seat was booked but not taken up.",
};

/** Added for a cancelled booking that had been paid (owner, 23 December 2026). */
const REFUND_BLURB = {
  "": "",
  IN_PROGRESS: " Your money is on its way back. Banks usually take 5 to 10 working days to show it.",
  BY_HAND: " We will contact you to return your money.",
  REFUNDED: " Your money has been refunded.",
};

function blurbFor(booking: Registration): string {
  if (booking.status === "CANCELLED") return STATUS_BLURB.CANCELLED + REFUND_BLURB[booking.refund_status ?? ""];
  if (booking.status !== "PENDING_PAYMENT") return STATUS_BLURB[booking.status];
  // Guests have a deadline; a verified account may pay on arrival, and has none.
  return booking.hold_expires_at
    ? `Your place is held for now. Pay by ${timeText(booking.hold_expires_at)} on ${dateText(booking.hold_expires_at)} to keep it.`
    : "Your place is reserved. Pay online, or when you arrive at the farm.";
}

/** What Paystack said about the payment the customer has just come back from. */
type Check = "" | "checking" | "PENDING" | "DECLINED" | "ABANDONED" | "REFUNDING";

const CHECK_TEXT: Record<Exclude<Check, "">, string> = {
  checking: "Checking your payment with Paystack. Please keep this page open.",
  PENDING:
    "Paystack has not confirmed your payment yet. Bank transfers and USSD can take a few minutes. You do not need to pay again: this booking changes by itself.",
  DECLINED: "The payment did not go through, so no money was taken. You can try again.",
  ABANDONED:
    "Paystack shows no payment yet. If you have just sent a bank transfer, wait a few minutes. Otherwise you can pay below.",
  REFUNDING:
    "Your payment could not be used for this booking, so we are returning all of it. We have emailed you the reason.",
};

/** Paystack's redirect usually beats its own webhook. Give it a moment. */
const CHECKS = 5;
const CHECK_GAP_MS = 2000;

const CARD = "rounded-card border border-border bg-white p-6 sm:p-8";

export default function RegistrationClient({
  reference,
  paymentReference,
}: {
  reference: string;
  /** From Paystack's redirect: the payment the customer has just made or left. */
  paymentReference?: string;
}) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [registration, setRegistration] = useState<Registration | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsEmail, setNeedsEmail] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [emailError, setEmailError] = useState("");
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [askingToCancel, setAskingToCancel] = useState(false);
  const [paying, setPaying] = useState(false);
  /** Why the last action failed. Shown on the booking, which stays on screen. */
  const [problem, setProblem] = useState("");
  const [check, setCheck] = useState<Check>("");
  const checked = useRef(false);
  /** Decided when the dialog opens, against `refund_until`. */
  const [refundable, setRefundable] = useState(false);
  /**
   * Set once a cancel succeeds. "Cancel booking" leaves the page with it, so
   * focus would fall to the body (P8-C-11); the booking's heading takes it
   * instead, once the cancelled booking is shown. In an effect, so it runs
   * after the dialog has handed focus back.
   */
  const focusHeadingNext = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!focusHeadingNext.current) return;
    focusHeadingNext.current = false;
    headingRef.current?.focus();
  }, [registration]);

  /**
   * Ask what became of the payment before offering another. The page used to
   * show "Pay now" to people who had just paid, and they paid twice (A4 PAY-2).
   */
  const settle = useCallback(async (payment: string, email?: string) => {
    let latest: Check = "PENDING";
    for (let tries = 1; tries <= CHECKS; tries += 1) {
      try {
        const result = await verifyClassPayment(payment, email);
        setRegistration(result.registration);
        if (result.outcome === "PAID") {
          setCheck("");
          return;
        }
        latest = result.outcome;
        if (latest === "DECLINED" || latest === "REFUNDING") break;
        if (latest === "ABANDONED" && tries > 1) break;
      } catch {
        // Likely transient. Until Paystack answers we do not know, so the
        // page must not invite a second payment.
        latest = "PENDING";
      }
      if (tries < CHECKS) await new Promise((resolve) => setTimeout(resolve, CHECK_GAP_MS));
    }
    setCheck(latest);
  }, []);

  const load = useCallback(
    async (email?: string) => {
      setLoading(true);
      setError("");
      try {
        const found = await getRegistration(reference, email);
        setRegistration(found);
        setNeedsEmail(false);
        if (
          paymentReference?.startsWith(`${reference}-`) &&
          found.status === "PENDING_PAYMENT" &&
          !checked.current
        ) {
          checked.current = true;
          setCheck("checking");
          void settle(paymentReference, email);
        }
      } catch (caught) {
        if (caught instanceof ApiError && caught.status === 403) {
          // Not proof of anything — just that we haven't identified ourselves.
          setNeedsEmail(true);
          if (email) setError("That email doesn't match this booking.");
        } else if (caught instanceof ApiError && caught.status === 404) {
          setError("We couldn't find a booking with that reference.");
        } else {
          setError("We couldn't load this booking. Please try again.");
        }
      } finally {
        setLoading(false);
      }
    },
    [reference, paymentReference, settle],
  );

  useEffect(() => {
    // Wait for the session check, so a signed-in user isn't briefly asked for
    // an email they don't need to give.
    if (authLoading) return;
    void load(isAuthenticated ? undefined : registrationEmailFor(reference));
  }, [authLoading, isAuthenticated, reference, load]);

  async function onPay() {
    if (!registration) return;
    setPaying(true);
    setProblem("");
    const email = isAuthenticated ? undefined : registrationEmailFor(reference) || emailInput || undefined;
    try {
      // Guests identify themselves with the email the booking was made with —
      // the same rule as viewing it, because a reference appears in an email
      // that can be forwarded.
      const result = await payForRegistration(reference, email);
      if (result) {
        window.location.href = result.authorization_url;
        return;
      }
      // An earlier payment had gone through after all.
      setRegistration(await getRegistration(reference, email));
      setCheck("");
      setPaying(false);
    } catch (caught) {
      setProblem(caught instanceof ApiError ? caught.message : "We could not start that payment. Please try again.");
      setPaying(false);
    }
  }

  async function onCancel() {
    setCancelling(true);
    setProblem("");
    try {
      const cancelled = await cancelRegistration(reference);
      focusHeadingNext.current = true;
      setRegistration(cancelled);
    } catch (caught) {
      setProblem(caught instanceof ApiError ? caught.message : "We couldn't cancel that booking.");
    } finally {
      setCancelling(false);
      setAskingToCancel(false);
    }
  }

  const blurb = registration ? blurbFor(registration) : null;
  const paid = Number(registration?.amount_paid ?? 0) > 0;
  /**
   * A verified account may pay online or on arrival (PRD §13 Q6); a guest has
   * a deadline to pay online (owner, 23 December 2026). Nobody is offered a
   * payment while the last one may still land.
   */
  const canPay =
    registration &&
    registration.status === "PENDING_PAYMENT" &&
    Number(registration.price) > 0 &&
    check !== "checking" &&
    check !== "PENDING";

  function askToCancel() {
    const until = registration?.refund_until;
    setRefundable(!until || Date.now() <= new Date(until).getTime());
    setAskingToCancel(true);
  }

  const canCancel =
    registration &&
    isAuthenticated &&
    (registration.status === "PENDING_PAYMENT" || registration.status === "CONFIRMED");

  return (
    <main className="min-h-screen bg-cream pb-section pt-28">
      <div className="content-container">
        <div className="mx-auto max-w-xl">
          <Breadcrumb items={[{ label: "Academy", href: "/academy" }, { label: "Your booking" }]} />

          <div className="mt-4">
            {loading ? (
              <div className={`${CARD} text-center`}>
                <Loader2 className="mx-auto h-8 w-8 animate-spin text-body" aria-label="Loading your booking" />
              </div>
            ) : needsEmail ? (
              <div className={CARD}>
                <h1 className="font-serif text-h3 font-bold text-ink">Confirm it&apos;s you</h1>
                <p className="mt-2 text-base text-body">
                  Enter the email address this booking was made with, or{" "}
                  <Link href="/login" className="font-semibold text-label underline underline-offset-4">
                    sign in
                  </Link>
                  .
                </p>
                {error && (
                  <p role="alert" className="mt-4 rounded-input border border-error-border bg-tone-danger-bg px-3 py-2 text-small text-tone-danger">
                    {error}
                  </p>
                )}
                <form
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    // A malformed address just returns 403 — the API cannot
                    // distinguish "wrong email" from "not your booking", by
                    // design — so the customer sees "that isn't the right
                    // email" for what is really a typo. Catch it here instead.
                    const problem = validateEmail(emailInput);
                    if (problem) {
                      setEmailError(problem);
                      return;
                    }
                    setEmailError("");
                    void load(emailInput.trim());
                  }}
                  className="mt-6 space-y-4"
                >
                  <Field id="booking-email" label="Email address" error={emailError || undefined} required>
                    <Input
                      type="email"
                      autoComplete="email"
                      value={emailInput}
                      onChange={(event) => {
                        setEmailInput(event.target.value);
                        setEmailError("");
                      }}
                      onBlur={() => setEmailError(validateEmail(emailInput) ?? "")}
                      placeholder="The email you booked with, e.g. adaeze.okonkwo@gmail.com"
                    />
                  </Field>
                  <Button type="submit" className="w-full">
                    View booking
                  </Button>
                </form>
              </div>
            ) : error || !registration || !blurb ? (
              <div className={`${CARD} text-center`}>
                <AlertCircle className="mx-auto mb-4 h-12 w-12 text-tone-danger" aria-hidden />
                <h1 className="font-serif text-h3 font-bold text-ink">Booking not found</h1>
                <p className="mt-2 text-base text-body">{error}</p>
                <Button href="/academy#classes" className="mt-6">
                  Browse classes
                </Button>
              </div>
            ) : (
              <div className={CARD}>
                <div className="text-center">
                  <StatusPill kind="registration" status={registration.status} />
                  <h1
                    ref={headingRef}
                    tabIndex={-1}
                    className="mt-4 font-serif text-h3 font-bold text-ink focus:outline-none"
                  >
                    {registration.class_title}
                  </h1>
                  <p className="mt-2 text-base text-body">{blurb}</p>
                </div>

                {/* One live region, so a screen reader hears the check finish. */}
                <div role="status">
                  {check && (
                    <p
                      className={`mt-6 rounded-input px-4 py-3 text-small ${
                        check === "DECLINED" ? "bg-tone-danger-bg text-tone-danger" : "bg-tone-warning-bg text-tone-warning"
                      }`}
                    >
                      {CHECK_TEXT[check]}
                    </p>
                  )}
                </div>
                {problem && (
                  <p role="alert" className="mt-6 rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
                    {problem}
                  </p>
                )}

                <dl className="mt-6 space-y-3 border-t border-border pt-6 text-small">
                  <Row label="Reference" value={registration.reference} code />
                  <Row label="Name" value={registration.full_name} />
                  <Row label="Email" value={registration.email} />
                  {registration.phone && <Row label="Phone" value={registration.phone} />}
                  <Row label="Date" value={dateText(registration.scheduled_date, true)} icon={CalendarDays} />
                  <Row label="Time" value={timeText(registration.scheduled_date)} icon={Clock} />
                  <ClassLocation slug={registration.class_slug} />
                </dl>

                <div className="mt-6 flex items-center justify-between border-t border-border pt-6">
                  <span className="text-small text-body">
                    {Number(registration.price) === 0
                      ? "Cost"
                      : paid
                        ? "Paid"
                        : registration.status === "PENDING_PAYMENT"
                          ? "Amount to pay"
                          : "Price"}
                  </span>
                  {Number(registration.price) === 0 ? (
                    <span className="text-h4 font-semibold text-ink">Free</span>
                  ) : (
                    <Price amount={paid ? registration.amount_paid! : registration.price} size="lg" />
                  )}
                </div>

                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                  <Button href={`/academy/classes/${registration.class_slug}`} variant="secondary" className="flex-1">
                    View the class
                  </Button>
                  {canPay && (
                    <Button onClick={onPay} loading={paying} className="flex-1">
                      {paying ? "Opening payment…" : `Pay ${formatPrice(registration.price)} now`}
                    </Button>
                  )}
                  {canCancel && (
                    <Button variant="quiet" onClick={askToCancel} disabled={cancelling} className="flex-1">
                      {cancelling ? "Cancelling…" : "Cancel booking"}
                    </Button>
                  )}
                </div>

                {!isAuthenticated && registration.status === "CONFIRMED" && paid && (
                  <p className="mt-3 text-center text-small text-body">
                    To cancel this booking,{" "}
                    <Link href="/contact" className="font-semibold text-label underline underline-offset-4">
                      contact us
                    </Link>
                    .
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={askingToCancel}
        title="Cancel this booking?"
        description={`${
          !paid
            ? ""
            : refundable
              ? `${formatPrice(registration!.amount_paid!)} will be refunded in full. `
              : "The class is less than 48 hours away, so your payment will not be refunded. "
        }This will release the seat for someone else, and cannot be undone.`}
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
        destructive
        busy={cancelling}
        onConfirm={() => void onCancel()}
        onCancel={() => setAskingToCancel(false)}
      />
    </main>
  );
}

function Row({
  label,
  value,
  code,
  icon: Icon,
}: {
  label: string;
  value: string;
  /** A reference, set in the code face. */
  code?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="flex items-center gap-2 text-body">
        {Icon && <Icon className="h-4 w-4 text-label" />}
        {label}
      </dt>
      <dd className={`text-right font-semibold text-ink ${code ? "font-code" : ""}`}>{value}</dd>
    </div>
  );
}

/**
 * Where the class is held, as staff entered it on the class.
 *
 * This read "Kuyash Integrated Farm, Lagos" for every booking; the farm is in
 * Nasarawa State (A3 §6). A booking does not carry its class's location, so
 * it is read from the class. If that fails the row is left out, not guessed.
 */
function ClassLocation({ slug }: { slug: string }) {
  const [location, setLocation] = useState("");

  useEffect(() => {
    let live = true;
    getClass(slug).then(
      (cls) => live && setLocation(cls.location),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [slug]);

  return location ? <Row label="Location" value={location} icon={MapPin} /> : null;
}
