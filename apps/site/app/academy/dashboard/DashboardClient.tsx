"use client";

/**
 * Academy student dashboard.
 *
 * The data is the API's and nothing else: `GET /academy/registrations/mine/`.
 * DESIGN's version ran on `lib/data/student.ts`, a mock student with course
 * progress percentages, certificates, grades, card/USSD payment records and
 * typed notifications. The API has none of those, and the contract forbids
 * displaying data the backend does not provide, so those panels are not here.
 * What remains is what a registration carries: the class, its date, its
 * price and its status.
 *
 * Built from the design-system components (AB-5): StatusPill with the shared
 * `registration` tones, Price, EmptyState, Button, and sentence case
 * throughout. Rendered inside the site layout (header and footer from
 * `SiteChrome`).
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, CheckCircle2, CreditCard, GraduationCap, History, Loader2 } from "lucide-react";

import { Button, EmptyState, Price, StatusPill } from "@kuyash/ui";
import { useAuth } from "@kuyash/auth/AuthContext";
import { myRegistrations, type Registration } from "@kuyash/api/academy";

/* ─── helpers ─── */

/** Whole days from today to `iso`, both taken at local midnight. */
export function daysUntil(iso: string, now: Date = new Date()): number {
  const target = new Date(iso);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

/** Split registrations into the groups the dashboard shows. Pure, for testing. */
export function groupRegistrations(registrations: Registration[], now: Date = new Date()) {
  const live = registrations.filter((r) => r.status === "CONFIRMED" || r.status === "PENDING_PAYMENT");
  const upcoming = live
    .filter((r) => daysUntil(r.scheduled_date, now) >= 0)
    .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
  const awaitingPayment = upcoming.filter((r) => r.status === "PENDING_PAYMENT");
  const attended = registrations.filter((r) => r.status === "ATTENDED");
  const history = [...registrations].sort((a, b) => b.registered_at.localeCompare(a.registered_at));
  return { upcoming, awaitingPayment, attended, history };
}

/* ─── pieces ─── */

function Section({ id, title, lead, children }: { id: string; title: string; lead?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="mt-12 scroll-mt-24">
      <h2 id={`${id}-heading`} className="font-serif text-h3 font-bold text-ink">
        {title}
      </h2>
      {lead && <p className="mt-1 text-small text-body">{lead}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** "Free" for a free class, as the class page says, never "₦0.00" (P8-D-4). */
function ClassPrice({ amount }: { amount: string }) {
  return Number(amount) === 0 ? (
    <span className="text-small font-semibold text-ink">Free</span>
  ) : (
    <Price amount={amount} size="sm" />
  );
}

function bookingHref(r: Registration) {
  return `/academy/registrations/${r.reference}`;
}

function UpcomingClassCard({ registration, isNext }: { registration: Registration; isNext: boolean }) {
  const days = daysUntil(registration.scheduled_date);
  const countdown = days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`;

  return (
    <li className={`rounded-card border bg-white p-5 ${isNext ? "border-brand-border shadow-card" : "border-border"}`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <StatusPill kind="registration" status={registration.status} />
            <span className={`text-small ${days <= 1 ? "font-semibold text-label" : "text-body"}`}>{countdown}</span>
          </div>
          <h3 className="text-h4 font-semibold text-ink">{registration.class_title}</h3>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-small text-body">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4 shrink-0 text-label" aria-hidden />
              {fmtDate(registration.scheduled_date)}
            </span>
            <ClassPrice amount={registration.price} />
          </p>
          <p className="mt-3 text-caption text-body">
            Reference <span className="font-code">{registration.reference}</span>
          </p>
        </div>
        <Button
          href={bookingHref(registration)}
          size="sm"
          variant={registration.status === "PENDING_PAYMENT" ? "primary" : "secondary"}
        >
          {registration.status === "PENDING_PAYMENT" ? "Pay now" : "View"}
        </Button>
      </div>
    </li>
  );
}

/* ─── page ─── */

export function DashboardClient() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();

  /**
   * `null` means "not fetched yet". No separate loading flag: setting one at
   * the top of the effect writes state synchronously inside it, which the
   * linter rejects (see SavedClient for the same pattern).
   */
  const [registrations, setRegistrations] = useState<Registration[] | null>(null);
  const [failed, setFailed] = useState(false);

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

  if (authLoading || (isAuthenticated && registrations === null)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-cream">
        <Loader2 className="h-6 w-6 animate-spin text-body" aria-label="Loading your dashboard" />
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="min-h-screen bg-cream pb-section pt-28">
        <div className="content-container">
          <div className="mx-auto max-w-md rounded-card border border-border bg-white p-8 text-center">
            <GraduationCap className="mx-auto mb-4 h-12 w-12 text-label" aria-hidden />
            <h1 className="font-serif text-h3 font-bold text-ink">Sign in to see your dashboard</h1>
            <p className="mt-3 text-base text-body">Your classes, registrations and payments follow your account.</p>
            <Button href="/login?next=/academy/dashboard" className="mt-6">
              Sign in
            </Button>
          </div>
        </div>
      </main>
    );
  }

  const { upcoming, awaitingPayment, attended, history } = groupRegistrations(registrations ?? []);
  const next = upcoming[0];

  const summary = [
    {
      icon: CalendarDays,
      label: "Upcoming classes",
      value: upcoming.length,
      sub: next ? `Next: ${fmtDate(next.scheduled_date)}` : "Nothing booked yet",
      href: "#upcoming",
    },
    {
      icon: CreditCard,
      label: "Awaiting payment",
      value: awaitingPayment.length,
      sub: awaitingPayment.length ? "Seats are held until paid" : "All paid up",
      href: "#payments",
    },
    {
      icon: CheckCircle2,
      label: "Classes attended",
      value: attended.length,
      sub: "Marked by the academy",
      href: "#history",
    },
  ];

  return (
    <main className="min-h-screen bg-cream pb-section pt-28">
      <div className="content-container">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow mb-2 text-label">Kuyash Academy</p>
            <h1 className="font-serif text-h2 font-bold text-ink">
              {user?.full_name ? `Welcome back, ${user.full_name.split(" ")[0]}` : "Your dashboard"}
            </h1>
          </div>
          <Button href="/academy#classes" variant="secondary">
            Browse classes
          </Button>
        </div>

        {failed && (
          <p role="alert" className="mt-6 rounded-input border border-error-border bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
            We couldn&apos;t load your registrations just now. Please refresh to try again.
          </p>
        )}

        {/* Counts of this account's own registrations, nothing more. */}
        <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {summary.map(({ icon: Icon, label, value, sub, href }) => (
            <li key={label}>
              <a
                href={href}
                className="block h-full rounded-card border border-border bg-white p-5 transition-all duration-200 hover:border-brand-border hover:shadow-card-hover"
              >
                <Icon className="h-5 w-5 text-label" aria-hidden />
                <p className="mt-3 font-serif text-h3 font-bold text-ink">{value}</p>
                <p className="text-small font-semibold text-ink">{label}</p>
                <p className="mt-1 text-caption text-body">{sub}</p>
              </a>
            </li>
          ))}
        </ul>

        <Section id="upcoming" title="Upcoming classes" lead="Your next scheduled sessions.">
          {upcoming.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No upcoming classes."
              description="When you book a class it appears here with a countdown."
              action={{ label: "Browse classes", href: "/academy#classes" }}
            />
          ) : (
            <ul className="space-y-3">
              {upcoming.map((r, i) => (
                <UpcomingClassCard key={r.id} registration={r} isNext={i === 0} />
              ))}
            </ul>
          )}
        </Section>

        <Section id="payments" title="Awaiting payment" lead="Registrations held until they are paid.">
          {awaitingPayment.length === 0 ? (
            <EmptyState icon={CreditCard} title="Nothing to pay." description="Every class you have booked is paid for." />
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-white">
              {awaitingPayment.map((r) => (
                <li key={r.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-ink">{r.class_title}</p>
                    <p className="mt-0.5 text-small text-body">
                      {fmtDate(r.scheduled_date)} · Reference <span className="font-code">{r.reference}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <Price amount={r.price} />
                    <Button href={bookingHref(r)} size="sm">
                      Pay now
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section id="history" title="Registration history" lead="Every class you have registered for.">
          {history.length === 0 ? (
            <EmptyState
              icon={History}
              title="No registrations yet."
              description="Classes you register for are listed here, newest first."
              action={{ label: "Browse classes", href: "/academy#classes" }}
            />
          ) : (
            // `relative`, so the sr-only "Details" header (absolutely
            // positioned) is placed inside this scroll box and clipped by it.
            // Without it the header sat against the page and widened a 375 px
            // screen by the table's overflow (P8-D-5).
            <div className="relative overflow-x-auto rounded-card border border-border bg-white">
              <table className="w-full text-left text-small">
                <thead className="border-b border-border text-body">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">Class</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Date</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Price</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Status</th>
                    <th scope="col" className="px-5 py-3 font-semibold"><span className="sr-only">Details</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {history.map((r) => (
                    <tr key={r.id}>
                      <td className="px-5 py-3 font-medium text-ink">{r.class_title}</td>
                      <td className="px-5 py-3 text-body">{fmtDate(r.scheduled_date)}</td>
                      <td className="px-5 py-3"><ClassPrice amount={r.price} /></td>
                      <td className="px-5 py-3"><StatusPill kind="registration" status={r.status} /></td>
                      <td className="px-5 py-3 text-right">
                        <Link
                          href={bookingHref(r)}
                          className="inline-flex min-h-11 items-center font-semibold text-label underline-offset-4 hover:underline"
                          aria-label={`View ${r.class_title}, ${fmtDate(r.scheduled_date)}`}
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      </div>
    </main>
  );
}
