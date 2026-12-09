"use client";

/**
 * The driver's round.
 *
 * **Deliberately not under `/admin`.** A driver is not staff — `AdminGuard`
 * would turn them away, and giving them a back-office account so it wouldn't
 * hands the order queue, the stock ledger and the customer list to whoever is
 * holding the delivery phone. On a round, that is whoever picked it up.
 *
 * Designed for one hand, at a gate, on mobile data:
 *
 *  * stops are in driving order, and the next one is the one at the top;
 *  * the address and phone are on the card, because a driver at the wheel
 *    cannot look an order up;
 *  * the phone number is a `tel:` link, since "call ahead" is the single most
 *    common action after "arrived";
 *  * both buttons ask one question each and nothing more, in a form that
 *    opens under them (BO-3; it was a browser prompt) with large targets.
 *
 * `received_by` is required by the server, and this screen does not try to be
 * clever about it. "Delivered" with nobody's name against it is the answer
 * that cannot be checked when a customer says the parcel never arrived, and
 * the driver is the only person who will ever be able to supply it.
 */

import { useCallback, useEffect, useState } from "react";
import { Banknote, CheckCircle2, Loader2, MapPin, Phone, Truck, XCircle } from "lucide-react";

import { ApiError } from "@/lib/api/client";
import {
  markDelivered,
  markFailed,
  myRuns,
  type DeliveryRun,
  type DeliveryStop,
} from "@/lib/api/admin";
import { formatPrice } from "@/lib/utils";
import { useAuth } from "@/lib/context/AuthContext";
import { StatusPill } from "@/components/admin/DataScreen";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, Input } from "@/components/ui/Field";
import { InlineForm } from "@/components/admin/InlineForm";

/** The stop whose question is open, and which question. */
type Asking = { stopId: string; kind: "deliver" | "fail" } | null;

export default function DriverClient() {
  const { isLoading: authLoading, isAuthenticated } = useAuth();

  const [runs, setRuns] = useState<DeliveryRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busyStop, setBusyStop] = useState("");
  const [asking, setAsking] = useState<Asking>(null);
  const [answer, setAnswer] = useState("");
  const [answerError, setAnswerError] = useState("");
  const [collected, setCollected] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRuns(await myRuns());
      setError("");
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Could not load your round. Check your connection and pull to refresh.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading || !isAuthenticated) return;
    void load();
  }, [authLoading, isAuthenticated, load]);

  function ask(stopId: string, kind: "deliver" | "fail") {
    setAsking({ stopId, kind });
    setAnswer("");
    setAnswerError("");
    setCollected(false);
  }

  function closeQuestion() {
    setAsking(null);
    setAnswer("");
    setAnswerError("");
    setCollected(false);
  }

  async function deliver(stop: DeliveryStop) {
    const { id: stopId, order_number: orderNumber, amount_to_collect: due } = stop;
    const receivedBy = answer.trim();
    if (!receivedBy) {
      setAnswerError("Enter the name of whoever took it.");
      return;
    }
    // The order is paid on this tick (owner decision, spec 18), so it is
    // asked for, never assumed. No cash, no delivery: it is a failed stop.
    if (due && !collected) {
      setAnswerError(
        `Tick that you collected ${formatPrice(due)}. If they cannot pay, record it as not delivered.`,
      );
      return;
    }
    closeQuestion();

    setBusyStop(stopId);
    setError("");
    try {
      await (due
        ? markDelivered(stopId, receivedBy, { cashCollected: due })
        : markDelivered(stopId, receivedBy));
      setMessage(
        due ? `${orderNumber} delivered and ${formatPrice(due)} collected.` : `${orderNumber} delivered.`,
      );
      void load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not record that.");
    } finally {
      setBusyStop("");
    }
  }

  async function fail(stopId: string, orderNumber: string) {
    const reason = answer.trim();
    if (!reason) {
      setAnswerError("Say what happened, so the office can rebook it.");
      return;
    }
    closeQuestion();

    setBusyStop(stopId);
    setError("");
    try {
      await markFailed(stopId, reason);
      // Said plainly, because a driver reasonably assumes "failed" means the
      // order is finished with. It is not — it goes back on a van.
      setMessage(`${orderNumber} recorded as not delivered. The office will rebook it.`);
      void load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not record that.");
    } finally {
      setBusyStop("");
    }
  }

  if (authLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas">
        <Loader2 aria-hidden className="h-6 w-6 animate-spin text-body" />
        <span className="sr-only">Loading</span>
      </main>
    );
  }

  /**
   * Today's round, including one that has just finished.
   *
   * Filtering to OUT and PLANNED alone means the run disappears the instant
   * the last stop is delivered — the driver taps "Delivered", the whole screen
   * empties, and there is no way to check it registered. Standing at a gate
   * with no signal that the thing you just did worked is exactly when people
   * tap it again.
   *
   * A completed run stays until the day rolls over, which is also the answer
   * to "what did I deliver this morning?".
   */
  const today = farmToday();
  const active = runs.filter(
    (run) =>
      run.status === "OUT" ||
      run.status === "PLANNED" ||
      (run.status === "COMPLETED" && run.scheduled_for === today),
  );

  return (
    <main className="min-h-screen bg-canvas pb-16">
      <header className="sticky top-0 z-10 bg-ink px-4 py-3 text-white">
        <h1 className="flex items-center gap-2 text-lead font-semibold">
          <Truck aria-hidden className="h-5 w-5" /> My round
        </h1>
      </header>

      <div className="mx-auto max-w-xl space-y-4 p-4">
        {error && (
          <p role="alert" className="rounded-input bg-tone-danger-bg px-4 py-3 text-base text-tone-danger">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="rounded-input bg-tone-success-bg px-4 py-3 text-base text-tone-success">
            {message}
          </p>
        )}

        {loading ? (
          <p role="status" className="py-16 text-center">
            <Loader2 aria-hidden className="mx-auto h-6 w-6 animate-spin text-body" />
            <span className="sr-only">Loading</span>
          </p>
        ) : active.length === 0 ? (
          <EmptyState title="Nothing to deliver right now." />
        ) : (
          active.map((run) => {
            const stops = [...run.stops].sort((a, b) => a.sequence - b.sequence);
            const remaining = stops.filter((stop) => stop.status === "PENDING");
            const cashKobo = stops.reduce((sum, stop) => sum + toKobo(stop.cash_collected), 0);

            return (
              <section key={run.id} className="space-y-3">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="text-lead font-semibold text-ink">
                    {/* A date with no time is read as UTC midnight: format it in UTC
                        too, or a phone west of UTC shows the day before. */}
                    {new Date(run.scheduled_for).toLocaleDateString("en-NG", {
                      timeZone: "UTC",
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                    })}
                  </h2>
                  <p className="text-small text-body">
                    {remaining.length} of {stops.length} left
                  </p>
                </div>

                {/* What to hand in at the farm at the end of the day. */}
                {cashKobo > 0 && (
                  <p className="flex items-center gap-2 rounded-input bg-white px-4 py-3 text-base font-semibold text-ink shadow-card">
                    <Banknote aria-hidden className="h-5 w-5 text-body" />
                    {`Cash collected: ${formatPrice(cashKobo / 100)}`}
                  </p>
                )}

                {run.status === "PLANNED" && (
                  <p className="rounded-input bg-tone-warning-bg px-4 py-3 text-base text-tone-warning">
                    This run has not been started at the farm yet.
                  </p>
                )}

                {run.status === "COMPLETED" && (
                  <p className="rounded-input bg-tone-success-bg px-4 py-3 text-base text-tone-success">
                    Round finished. Nothing left to deliver.
                  </p>
                )}

                {stops.map((stop, index) => {
                  const done = stop.status !== "PENDING";
                  const question = asking?.stopId === stop.id ? asking.kind : null;
                  const prompt =
                    question === "deliver"
                      ? `Who took ${stop.order_number}?`
                      : `Why could ${stop.order_number} not be delivered?`;

                  return (
                    <article
                      key={stop.id}
                      // Done is said by the status pill and a canvas surface, not
                      // by fading: opacity-60 failed contrast (BO-8).
                      className={`rounded-card p-4 shadow-card ${done ? "bg-canvas" : "bg-white"}`}
                    >
                      <div className="mb-2 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-small text-body">
                            Stop {index + 1} · <span className="font-code">{stop.order_number}</span>
                          </p>
                          <p className="text-lead font-semibold text-ink">{stop.recipient_name}</p>
                        </div>
                        {done && <StatusPill status={stop.status} />}
                      </div>

                      <p className="mb-1 flex items-start gap-2 text-base text-ink">
                        <MapPin aria-hidden className="mt-1 h-4 w-4 shrink-0 text-body" />
                        {stop.address}
                      </p>

                      {/* A tel: link, not text. "Call ahead" is the commonest
                          action after "arrived", and retyping a number at the
                          wheel is both slow and unsafe. */}
                      {stop.phone && (
                        <a
                          href={`tel:${stop.phone}`}
                          className="mb-3 inline-flex min-h-12 items-center gap-2 text-base font-semibold text-action hover:underline"
                        >
                          <Phone aria-hidden className="h-5 w-5" /> {stop.phone}
                        </a>
                      )}

                      {!done && stop.amount_to_collect && (
                        <p className="mb-2 flex items-center gap-2 rounded-input bg-tone-warning-bg px-3 py-2 text-base font-semibold text-tone-warning">
                          <Banknote aria-hidden className="h-5 w-5 shrink-0" />
                          {`Collect ${formatPrice(stop.amount_to_collect)} cash`}
                        </p>
                      )}

                      {stop.status === "DELIVERED" && (
                        <p className="flex items-center gap-2 text-base text-tone-success">
                          <CheckCircle2 aria-hidden className="h-5 w-5 shrink-0" />
                          Received by {stop.received_by}
                        </p>
                      )}
                      {stop.status === "FAILED" && (
                        <p className="flex items-start gap-2 text-base text-tone-danger">
                          <XCircle aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
                          Not delivered: {stop.failure_reason}. The office will rebook it.
                        </p>
                      )}

                      {!done && run.status === "OUT" && (
                        <div className="mt-3 flex gap-2">
                          <Button
                            size="lg"
                            className="flex-1"
                            loading={busyStop === stop.id}
                            aria-expanded={question === "deliver"}
                            onClick={() => ask(stop.id, "deliver")}
                          >
                            {busyStop !== stop.id && <CheckCircle2 aria-hidden className="h-5 w-5" />}
                            Delivered
                          </Button>
                          <Button
                            variant="secondary"
                            size="lg"
                            disabled={busyStop === stop.id}
                            aria-expanded={question === "fail"}
                            onClick={() => ask(stop.id, "fail")}
                          >
                            Couldn&apos;t deliver
                          </Button>
                        </div>
                      )}

                      {question && (
                        <InlineForm
                          label={prompt}
                          submitLabel={question === "deliver" ? "Mark as delivered" : "Mark as failed"}
                          destructive={question === "fail"}
                          large
                          onSubmit={() =>
                            void (question === "deliver"
                              ? deliver(stop)
                              : fail(stop.id, stop.order_number))
                          }
                          onCancel={closeQuestion}
                          className="mt-3 bg-canvas p-3 shadow-none"
                        >
                          <Field label={prompt} error={answerError || undefined} required>
                            <Input
                              value={answer}
                              onChange={(event) => setAnswer(event.target.value)}
                              autoComplete="off"
                              className="min-h-12"
                            />
                          </Field>
                          {question === "deliver" && stop.amount_to_collect && (
                            <label className="mt-3 flex min-h-12 items-center gap-3 text-base font-semibold text-ink">
                              <input
                                type="checkbox"
                                className="h-6 w-6 accent-action"
                                checked={collected}
                                onChange={(event) => setCollected(event.target.checked)}
                              />
                              {`I collected ${formatPrice(stop.amount_to_collect)}`}
                            </label>
                          )}
                        </InlineForm>
                      )}
                    </article>
                  );
                })}
              </section>
            );
          })
        )}
      </div>
    </main>
  );
}

/**
 * A money string ("5000.50") in kobo, exactly. Adding the day's cash as
 * floats would drift; integers do not.
 */
function toKobo(amount: string | null): number {
  if (!amount) return 0;
  const [naira = "0", kobo = ""] = amount.split(".");
  return Number(naira) * 100 + Number(kobo.padEnd(2, "0").slice(0, 2));
}

/**
 * Today's date on the farm, as `YYYY-MM-DD`: the calendar rounds are
 * scheduled in (the API's `TIME_ZONE` is Africa/Lagos). `toISOString()` gives
 * the UTC date, a day behind from midnight to 1 am in Lagos.
 */
function farmToday(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
