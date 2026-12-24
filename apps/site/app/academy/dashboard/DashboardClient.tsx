"use client";

/**
 * My classes: the customer's places at the academy.
 *
 * The data is the API's and nothing else: `GET /academy/registrations/mine/`.
 * DESIGN's version ran on a mock student (progress, certificates, grades);
 * the API has none of those, so none of them are here.
 *
 * **Part E/F redesign (16 December 2026).** The approved customer-area design
 * leads with a seat held awaiting payment (when the hold runs out, pay, or
 * give the seat up), then each confirmed class with its facts (when, where,
 * format, level, teacher, fee), its details and the place to show at the
 * gate, then past classes. The summary counts and the history table are
 * gone; every booking is still listed, and each links to its own page.
 */

import { useContext, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { GraduationCap, Loader2 } from "lucide-react";

import { Button, ConfirmDialog, PILL_CLASSES, StatusPill, TONE_CLASSES, cx } from "@kuyash/ui";
import { formatPrice } from "@kuyash/ui/utils";
import { ApiError } from "@kuyash/api/client";
import { useAuth } from "@kuyash/auth/AuthContext";
import {
  cancelRegistration,
  myRegistrations,
  payForRegistration,
  type Registration,
} from "@kuyash/api/academy";
import { InShell } from "@/components/account/AccountContext";
import { cancelMoneyText, formatText, isFree, levelText, timeText } from "@/components/academy/format";

/* ─── helpers ─── */

/** Whole days from today to `iso`, both taken at local midnight. */
export function daysUntil(iso: string, now: Date = new Date()): number {
  const target = new Date(iso);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

/** "30 Dec 2026", in Lagos time, as the design writes a date. */
function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Lagos",
  });
}

/** Split registrations into the groups the page shows. Pure, for testing. */
export function groupRegistrations(registrations: Registration[], now: Date = new Date()) {
  const live = registrations.filter((r) => r.status === "CONFIRMED" || r.status === "PENDING_PAYMENT");
  const upcoming = live
    .filter((r) => daysUntil(r.scheduled_date, now) >= 0)
    .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
  const awaitingPayment = upcoming.filter((r) => r.status === "PENDING_PAYMENT");
  const attended = registrations.filter((r) => r.status === "ATTENDED");
  const history = [...registrations].sort((a, b) => b.registered_at.localeCompare(a.registered_at));
  /** Everything not coming up: attended, missed, cancelled, or in the past. */
  const past = registrations
    .filter((r) => !upcoming.includes(r))
    .sort((a, b) => b.scheduled_date.localeCompare(a.scheduled_date));
  return { upcoming, awaitingPayment, attended, history, past };
}

function bookingHref(r: Registration) {
  return `/academy/registrations/${r.reference}`;
}

function fee(r: Registration): string {
  return isFree(r.price) ? "Free" : formatPrice(r.price);
}

/* ─── pieces ─── */

const FIND_A_CLASS =
  "inline-flex min-h-11 items-center rounded-pill border border-action bg-white px-5 text-small font-semibold text-label transition-colors hover:bg-brand-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action";

const QUIET_BUTTON =
  "inline-flex min-h-11 items-center rounded-pill px-4 text-small font-semibold text-tone-danger transition-colors hover:bg-tone-danger-bg focus-visible:outline-2 focus-visible:outline-action";

/** A seat held until it is paid for: pay, or give it back. */
function HeldSeat({ registration, onGiveUp }: { registration: Registration; onGiveUp: () => void }) {
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const id = `held-${registration.reference}`;
  const amount = formatPrice(registration.price);

  async function pay() {
    setPaying(true);
    setError("");
    try {
      const result = await payForRegistration(registration.reference);
      // Null: an earlier payment had gone through. The booking's page shows it.
      window.location.href = result ? result.authorization_url : bookingHref(registration);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not start that payment. Please try again.");
      setPaying(false);
    }
  }

  const until = registration.hold_expires_at
    ? `Your seat is held until ${timeText(registration.hold_expires_at)} on ${shortDate(registration.hold_expires_at)}. Pay ${amount} to keep it; after that it goes back to the class.`
    : `Your seat is held for you. Pay ${amount} to keep it.`;

  return (
    <section
      aria-labelledby={id}
      className="flex flex-wrap items-center gap-4 rounded-card border-2 border-tone-warning bg-white p-6"
    >
      <div className="flex min-w-64 flex-1 flex-col gap-2">
        <span className={cx(PILL_CLASSES, TONE_CLASSES.warning, "self-start")}>Awaiting payment</span>
        <h2 id={id} className="font-serif text-h4 font-bold text-ink">
          {registration.class_title}
        </h2>
        <p className="text-base text-ink">{until}</p>
        <p className="text-small text-body">
          {shortDate(registration.scheduled_date)}. Place{" "}
          <Link href={bookingHref(registration)} className="font-code text-label underline-offset-4 hover:underline">
            {registration.reference}
          </Link>
          .
        </p>
        {error && (
          <p role="alert" className="text-small text-tone-danger">
            {error}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void pay()} loading={paying}>
          {paying ? "Opening Paystack" : `Pay ${amount}`}
        </Button>
        <button type="button" onClick={onGiveUp} className={QUIET_BUTTON}>
          Give up the seat
        </button>
      </div>
    </section>
  );
}

/** A confirmed place: the class's facts, and what to bring to the gate. */
function ConfirmedClass({ registration, onCancel }: { registration: Registration; onCancel: () => void }) {
  const id = `class-${registration.reference}`;
  const when = [
    shortDate(registration.scheduled_date),
    timeText(registration.scheduled_date),
    registration.class_duration,
  ]
    .filter(Boolean)
    .join(", ");
  const facts: [string, string][] = [
    ["When", when],
    ["Where", registration.class_location ?? ""],
    ["Format", registration.class_format ? formatText(registration.class_format) : ""],
    ["Level", registration.class_level ? levelText(registration.class_level) : ""],
    ["Teacher", registration.class_instructor ?? ""],
    ["Fee", fee(registration)],
  ];

  return (
    <section
      aria-labelledby={id}
      className={cx(
        "grid grid-cols-1 overflow-hidden rounded-card border border-border bg-white",
        registration.class_image && "md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]",
      )}
    >
      {/* A class with no cover photo gets no panel: an icon on an empty block
          only pushed the facts aside. */}
      {registration.class_image && (
        <div className="relative min-h-40 bg-brand-bg">
          <Image src={registration.class_image} alt="" fill sizes="(min-width: 768px) 16rem, 100vw" className="object-cover" />
        </div>
      )}
      <div className="flex flex-col gap-4 p-6">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill kind="registration" status={registration.status} />
          {registration.class_program && (
            <span className={cx(PILL_CLASSES, "bg-brand-bg text-label")}>{registration.class_program}</span>
          )}
        </div>
        <h2 id={id} className="font-serif text-h4 font-bold text-ink">
          {registration.class_title}
        </h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3">
          {facts
            .filter(([, value]) => value)
            .map(([term, value]) => (
              <div key={term} className={cx("flex min-w-0 flex-col gap-0.5", term === "When" && "col-span-2 sm:col-span-1")}>
                <dt className="text-caption text-body">{term}</dt>
                <dd className="text-small font-semibold text-ink">{value}</dd>
              </div>
            ))}
        </dl>
        <div className="flex flex-wrap items-center gap-3">
          <Link href={`/academy/classes/${registration.class_slug}`} className={FIND_A_CLASS}>
            See class details
          </Link>
          <button type="button" onClick={onCancel} className={QUIET_BUTTON}>
            Cancel my place
          </button>
          <span className="text-small text-body">
            Show place{" "}
            <Link href={bookingHref(registration)} className="font-code font-semibold text-label underline-offset-4 hover:underline">
              {registration.reference}
            </Link>{" "}
            at the gate.
          </span>
        </div>
      </div>
    </section>
  );
}

/* ─── page ─── */

export function DashboardClient() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const inShell = useContext(InShell);

  /**
   * `null` means "not fetched yet". No separate loading flag: setting one at
   * the top of the effect writes state synchronously inside it, which the
   * linter rejects (see SavedClient for the same pattern).
   */
  const [registrations, setRegistrations] = useState<Registration[] | null>(null);
  const [failed, setFailed] = useState(false);
  /** The booking being cancelled or given up, while the dialog asks. */
  const [cancelling, setCancelling] = useState<Registration | null>(null);
  /** Decided when the dialog opens, against `refund_until`. */
  const [money, setMoney] = useState("");
  const [busy, setBusy] = useState(false);
  const [cancelError, setCancelError] = useState("");

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    myRegistrations()
      .then((rows) => !cancelled && setRegistrations(rows))
      .catch(() => {
        if (cancelled) return;
        setFailed(true);
        setRegistrations([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  function askToCancel(booking: Registration) {
    setMoney(cancelMoneyText(booking));
    setCancelling(booking);
  }

  async function confirmCancel() {
    if (!cancelling) return;
    setBusy(true);
    setCancelError("");
    try {
      const updated = await cancelRegistration(cancelling.reference);
      setRegistrations((current) => (current ?? []).map((r) => (r.reference === updated.reference ? { ...r, ...updated } : r)));
      setCancelling(null);
    } catch (caught) {
      setCancelError(caught instanceof ApiError ? caught.message : "We couldn't cancel that booking.");
      setCancelling(null);
    } finally {
      setBusy(false);
    }
  }

  const mainClass = cx("min-h-screen", !inShell && "bg-cream pb-section pt-28");

  if (authLoading || (isAuthenticated && registrations === null)) {
    return (
      <main className={mainClass}>
        <div className="flex justify-center px-4 py-section-sm">
          <Loader2 className="h-6 w-6 motion-safe:animate-spin text-body" aria-label="Loading your classes" />
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className={mainClass}>
        <div className="content-container">
          <div className="mx-auto max-w-md rounded-card border border-border bg-white p-8 text-center">
            <GraduationCap className="mx-auto mb-4 h-12 w-12 text-label" aria-hidden />
            <h1 className="font-serif text-h3 font-bold text-ink">Sign in to see your classes</h1>
            <p className="mt-3 text-base text-body">Your places at the academy follow your account.</p>
            <Button href="/login?next=/academy/dashboard" className="mt-6">
              Sign in
            </Button>
          </div>
        </div>
      </main>
    );
  }

  const { upcoming, past } = groupRegistrations(registrations ?? []);
  const held = upcoming.filter((r) => r.status === "PENDING_PAYMENT");
  const confirmed = upcoming.filter((r) => r.status === "CONFIRMED");

  return (
    <main className={mainClass}>
      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 pt-6 pb-12 sm:px-6 lg:px-8 lg:pt-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-h2 font-bold text-ink">My classes</h1>
            <p className="mt-1 text-base text-body">Your places at the Kuyash academy.</p>
          </div>
          <Link href="/academy#classes" className={FIND_A_CLASS}>
            Find a class
          </Link>
        </div>

        {failed && (
          <p role="alert" className="rounded-input border border-error-border bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
            We couldn&apos;t load your registrations just now. Please refresh to try again.
          </p>
        )}
        {cancelError && (
          <p role="alert" className="rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
            {cancelError}
          </p>
        )}

        {held.map((r) => (
          <HeldSeat key={r.id} registration={r} onGiveUp={() => askToCancel(r)} />
        ))}

        {confirmed.map((r) => (
          <ConfirmedClass key={r.id} registration={r} onCancel={() => askToCancel(r)} />
        ))}

        {upcoming.length === 0 && !failed && (
          <section className="flex flex-col items-start gap-3 rounded-card border border-border bg-white p-8">
            <h2 className="font-serif text-h4 font-bold text-ink">No classes booked</h2>
            <p className="max-w-xl text-base text-body">
              Hands-on days at the farm: poultry, fish, crops and processing. Book a place and it shows here.
            </p>
            <Link href="/academy#classes" className={FIND_A_CLASS}>
              Find a class
            </Link>
          </section>
        )}

        <section aria-labelledby="past-classes" className="flex flex-col gap-3">
          <h2 id="past-classes" className="font-serif text-h4 font-bold text-ink">
            Past classes
          </h2>
          {past.length === 0 ? (
            <p className="text-small text-body">Classes you attend show here.</p>
          ) : (
            <ul className="divide-y divide-border rounded-card border border-border bg-white">
              {past.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="text-base font-semibold text-ink">{r.class_title}</span>
                    <span className="text-small text-body">
                      {shortDate(r.scheduled_date)}, {fee(r)}
                    </span>
                  </div>
                  <StatusPill kind="registration" status={r.status} />
                  <Link
                    href={bookingHref(r)}
                    aria-label={`View ${r.class_title}, ${shortDate(r.scheduled_date)}`}
                    className="inline-flex min-h-11 items-center px-2 text-small font-semibold text-label underline-offset-4 hover:underline"
                  >
                    View
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={cancelling !== null}
        title={cancelling?.status === "PENDING_PAYMENT" ? "Give up your seat?" : "Cancel your place?"}
        description={`${money}The seat goes back to the class for someone else. This cannot be undone.`}
        confirmLabel={cancelling?.status === "PENDING_PAYMENT" ? "Give up the seat" : "Cancel my place"}
        cancelLabel={cancelling?.status === "PENDING_PAYMENT" ? "Keep the seat" : "Keep my place"}
        destructive
        busy={busy}
        onConfirm={() => void confirmCancel()}
        onCancel={() => setCancelling(null)}
      />
    </main>
  );
}
