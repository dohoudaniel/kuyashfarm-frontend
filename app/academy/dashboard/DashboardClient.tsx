"use client";

/**
 * Academy student dashboard.
 *
 * The visual language is DESIGN's dashboard (ejirocastro/kuyashfarm): summary
 * cards, status badges, the upcoming-class card with its countdown, empty
 * states that name the next action. The data is the API's and nothing else:
 * `GET /academy/registrations/mine/`.
 *
 * DESIGN's version ran on `lib/data/student.ts` — a mock student with course
 * progress percentages, certificates and grades, card/USSD payment records and
 * typed notifications. The API has none of those, and the contract forbids
 * displaying data the backend does not provide, so those panels are not here.
 * They come back when their endpoints do. What remains is what a registration
 * actually carries: the class, its date, its price and its status.
 *
 * Rendered inside the site layout (header and footer from `SiteChrome`), not
 * DESIGN's full-screen app shell, whose fixed sidebar would sit under the
 * site header.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight, CalendarDays, CheckCircle2, ChevronRight, Clock, CreditCard,
  GraduationCap, History, Loader2,
} from "lucide-react";

import { Container } from "@/components/ui";
import { useAuth } from "@/lib/context/AuthContext";
import { myRegistrations, type Registration, type RegistrationStatus } from "@/lib/api/academy";
import { formatPrice } from "@/lib/utils";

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

const STATUS_LABEL: Record<RegistrationStatus, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  CONFIRMED: "Confirmed",
  ATTENDED: "Attended",
  CANCELLED: "Cancelled",
  NO_SHOW: "Missed",
};

const STATUS_STYLE: Record<RegistrationStatus, string> = {
  PENDING_PAYMENT: "bg-gold/30 text-dark2 border-gold/50",
  CONFIRMED: "bg-brand-bg text-brand border-brand-border",
  ATTENDED: "bg-gray-100 text-gray-600 border-gray-200",
  CANCELLED: "bg-red-50 text-red-600 border-red-100",
  NO_SHOW: "bg-gray-100 text-gray-600 border-gray-200",
};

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

/* ─── pieces (DESIGN's) ─── */

function StatusBadge({ status }: { status: RegistrationStatus }) {
  return (
    <span className={`inline-flex items-center text-caption font-semibold px-2 py-0.5 rounded-full border ${STATUS_STYLE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

function EmptyState({ icon: Icon, title, body, action }: {
  icon: React.ElementType; title: string; body: string;
  action?: { label: string; href: string };
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-gray-100 bg-white py-14 px-6 text-center">
      <div className="w-14 h-14 rounded-2xl bg-brand-bg border border-brand-border flex items-center justify-center mb-4">
        <Icon className="w-6 h-6 text-brand" />
      </div>
      <p className="font-serif text-base font-bold text-gray-900 mb-1">{title}</p>
      <p className="text-sm text-gray-500 font-sans max-w-xs leading-relaxed">{body}</p>
      {action && (
        <Link href={action.href}
          className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand border border-brand-border px-4 rounded-full hover:bg-brand-bg transition-colors">
          {action.label} <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      )}
    </div>
  );
}

function Section({ id, title, subtitle, children }: {
  id: string; title: string; subtitle?: string; children: React.ReactNode;
}) {
  return (
    <section id={id} className="mb-10 scroll-mt-24">
      <div className="mb-5">
        <h2 className="font-serif text-lg font-bold text-gray-900">{title}</h2>
        {subtitle && <p className="text-xs text-gray-500 font-sans mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

function UpcomingClassCard({ registration, isNext }: { registration: Registration; isNext: boolean }) {
  const days = daysUntil(registration.scheduled_date);
  const countdownText = days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`;
  const countdownColor = days <= 1 ? "text-brand font-bold" : days <= 7 ? "text-dark2" : "text-gray-500";

  return (
    <div className={`bg-white rounded-2xl border transition-all duration-200 ${isNext ? "border-brand/30 shadow-md shadow-brand/5" : "border-gray-100 hover:border-gray-200"} p-5`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <StatusBadge status={registration.status} />
            <span className={`text-caption font-sans font-medium ${countdownColor}`}>{countdownText}</span>
          </div>
          <h3 className="font-serif font-bold text-gray-900 text-sm leading-tight mb-3">{registration.class_title}</h3>
          <div className="grid gap-1.5 text-caption text-gray-500 font-sans sm:grid-cols-2">
            <span className="flex items-center gap-1.5"><CalendarDays className="w-3 h-3 shrink-0 text-gray-500" />{fmtDate(registration.scheduled_date)}</span>
            <span className="flex items-center gap-1.5"><CreditCard className="w-3 h-3 shrink-0 text-gray-500" />{formatPrice(registration.price)}</span>
          </div>
        </div>
        <Link
          href={`/academy/registrations/${registration.reference}`}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-xs font-semibold text-white bg-brand px-3 rounded-lg hover:bg-brand-hover transition-colors"
        >
          {registration.status === "PENDING_PAYMENT" ? "Pay now" : "View"}
        </Link>
      </div>
      <div className="mt-4 pt-4 border-t border-gray-50">
        <span className="text-caption font-mono text-gray-500">Ref: {registration.reference}</span>
      </div>
    </div>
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
        <Loader2 className="h-6 w-6 animate-spin text-gray-500" aria-label="Loading your dashboard" />
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="min-h-screen bg-cream pb-24 pt-28">
        <div className="mx-auto max-w-md px-4 text-center">
          <GraduationCap className="mx-auto mb-4 h-12 w-12 text-gray-500" />
          <h1 className="mb-3 font-serif text-2xl font-bold text-dark">Sign in to see your dashboard</h1>
          <p className="mb-6 text-gray-600">
            Your classes, registrations and payments follow your account.
          </p>
          <Link
            href="/login?next=/academy/dashboard"
            className="inline-flex min-h-11 items-center rounded-full bg-brand px-6 font-semibold text-white transition-colors hover:bg-brand-hover"
          >
            Sign in
          </Link>
        </div>
      </main>
    );
  }

  const { upcoming, awaitingPayment, attended, history } = groupRegistrations(registrations ?? []);
  const next = upcoming[0];

  const summaryCards = [
    {
      icon: CalendarDays, label: "Upcoming Classes", value: upcoming.length,
      sub: next ? `Next: ${fmtDate(next.scheduled_date)}` : "Nothing booked yet", href: "#upcoming",
    },
    {
      icon: CreditCard, label: "Awaiting Payment", value: awaitingPayment.length,
      sub: awaitingPayment.length ? "Seats are held until paid" : "All paid up", href: "#payments",
    },
    {
      icon: CheckCircle2, label: "Classes Attended", value: attended.length,
      sub: "Marked by the academy", href: "#history",
    },
  ];

  return (
    <main className="min-h-screen bg-cream pb-24 pt-28">
      <Container>
        <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-caption font-mono uppercase tracking-[0.25em] text-brand mb-2">Kuyash Academy</p>
            <h1 className="font-serif text-3xl font-bold text-dark">
              {user?.full_name ? `Welcome back, ${user.full_name.split(" ")[0]}` : "Your dashboard"}
            </h1>
          </div>
          <Link href="/academy#classes" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand hover:underline underline-offset-2">
            Browse classes <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {failed && (
          <p role="alert" className="mb-6 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
            We couldn&apos;t load your registrations just now. Please refresh to try again.
          </p>
        )}

        {/* Summary cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
          {summaryCards.map((card, i) => {
            const Icon = card.icon;
            return (
              <motion.a
                key={card.label}
                href={card.href}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: i * 0.05 }}
                className="group text-left bg-white border border-gray-100 hover:border-brand-border rounded-2xl p-5 transition-all duration-200 hover:shadow-md"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="w-9 h-9 rounded-xl bg-brand-bg border border-brand-border flex items-center justify-center">
                    <Icon className="w-4 h-4 text-brand" />
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-500 group-hover:text-brand transition-colors" />
                </div>
                <p className="font-serif text-3xl font-bold text-gray-900">{card.value}</p>
                <p className="text-xs font-semibold text-gray-600 mt-0.5">{card.label}</p>
                <p className="text-caption text-gray-500 mt-1 font-sans">{card.sub}</p>
              </motion.a>
            );
          })}
        </div>

        <Section id="upcoming" title="Upcoming Classes" subtitle="Your next scheduled sessions">
          {upcoming.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No upcoming classes"
              body="When you book a class it appears here with a countdown."
              action={{ label: "Browse classes", href: "/academy#classes" }} />
          ) : (
            <div className="space-y-3">
              {upcoming.map((r, i) => <UpcomingClassCard key={r.id} registration={r} isNext={i === 0} />)}
            </div>
          )}
        </Section>

        <Section id="payments" title="Awaiting Payment" subtitle="Registrations held until they are paid">
          {awaitingPayment.length === 0 ? (
            <EmptyState icon={CreditCard} title="Nothing to pay" body="Every class you have booked is paid for." />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white divide-y divide-gray-50">
              {awaitingPayment.map((r) => (
                <div key={r.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-serif text-sm font-bold text-gray-900">{r.class_title}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-caption text-gray-500">
                      <Clock className="w-3 h-3" /> {fmtDate(r.scheduled_date)} · Ref {r.reference}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-serif text-base font-bold text-dark">{formatPrice(r.price)}</span>
                    <Link href={`/academy/registrations/${r.reference}`}
                      className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover transition-colors">
                      Pay now
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section id="history" title="Registration History" subtitle="Every class you have registered for">
          {history.length === 0 ? (
            <EmptyState icon={History} title="No registrations yet"
              body="Classes you register for are listed here, newest first."
              action={{ label: "Browse classes", href: "/academy#classes" }} />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-gray-100 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-gray-100 text-caption uppercase tracking-wide text-gray-500">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">Class</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Date</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Price</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Status</th>
                    <th scope="col" className="px-5 py-3 font-semibold"><span className="sr-only">Details</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {history.map((r) => (
                    <tr key={r.id}>
                      <td className="px-5 py-3 font-medium text-gray-900">{r.class_title}</td>
                      <td className="px-5 py-3 text-gray-600">{fmtDate(r.scheduled_date)}</td>
                      <td className="px-5 py-3 text-gray-600">{formatPrice(r.price)}</td>
                      <td className="px-5 py-3"><StatusBadge status={r.status} /></td>
                      <td className="px-5 py-3 text-right">
                        <Link href={`/academy/registrations/${r.reference}`} className="text-xs font-semibold text-brand hover:underline">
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
      </Container>
    </main>
  );
}
