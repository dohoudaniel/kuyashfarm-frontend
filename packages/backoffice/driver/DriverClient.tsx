"use client";

/**
 * The driver's run (spec 23 SA-7 mockup, built in SA-8e).
 *
 * **Deliberately not under `/admin`.** A driver is not staff — `AdminGuard`
 * would turn them away, and giving them a back-office account so it wouldn't
 * hands the order queue, the stock ledger and the customer list to whoever is
 * holding the delivery phone. On a run, that is whoever picked it up.
 *
 * Designed for one hand, at a gate, on mobile data:
 *
 *  * one stop at a time: the current stop's card says who, where, the cash to
 *    collect, what to hand over and the customer's note, with Call and
 *    Directions; "Couldn't deliver" and "Delivered" sit in a bar the thumb
 *    reaches. Route order is the default, and any stop still to go can be
 *    made the current one (owner, SA-8e);
 *  * no times or distances (SA-8 decision 2): "Left" is the run's real start;
 *  * it works without signal (decision 3). Today's run is kept on the phone
 *    and every tap is queued there first, then sent; see `offline.ts`. The
 *    header says whether everything has been sent.
 *
 * `received_by` is required by the server, and the box starts empty (owner,
 * SA-8e). "Delivered" with nobody's name against it is the answer that cannot
 * be checked when a customer says the parcel never arrived, and the driver is
 * the only person who will ever be able to supply it. On a cash order the
 * cash is asked for, never assumed: the order is paid on this tap (spec 18).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Banknote,
  Check,
  CloudOff,
  LogOut,
  MessageSquareText,
  Navigation,
  Package,
  Phone,
  RefreshCw,
  X,
} from "lucide-react";

import { ApiError, NetworkError } from "@kuyash/api/client";
import { markDelivered, markFailed, myRuns, type DeliveryRun, type DeliveryStop } from "@kuyash/api/admin";
import { useAuth } from "@kuyash/auth/AuthContext";
import { telHref } from "@kuyash/site-kit/lib/contact";
import { BrandLeaf } from "@kuyash/ui/BrandLeaf";
import { Button } from "@kuyash/ui/Button";
import { ConfirmDialog } from "@kuyash/ui/ConfirmDialog";
import { Input } from "@kuyash/ui/Field";
import { cn, formatPrice } from "@kuyash/ui/utils";

import { clockOf, longDay, runTitle } from "../overview/farmDay";
import { useBackofficeRouting } from "../routing";
import { TonePill } from "../parts/TonePill";
import {
  clearDevice,
  discard,
  enqueue,
  farmToday,
  flush,
  loadRound,
  overlay,
  readQueue,
  retry,
  saveRound,
  type Tap,
  type TapInput,
} from "./offline";

/** Which question the sheet is asking about the current stop. */
type Asking = "deliver" | "fail" | null;

/** "per crate", "per kg": the unit as a price would say it. */
function perUnit(unit: string): string {
  const name = unit.trim();
  if (!name) return "";
  return /^per\b/i.test(name) ? name : `per ${name}`;
}

/** The phone's maps app, with the address as the destination. */
function directionsHref(address: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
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

/** Put the stops the server returned into the runs it came from. */
function withStops(runs: DeliveryRun[], stops: DeliveryStop[]): DeliveryRun[] {
  if (!stops.length) return runs;
  const byId = new Map(stops.map((entry) => [entry.id, entry]));
  return runs.map((entry) => ({ ...entry, stops: entry.stops.map((current) => byId.get(current.id) ?? current) }));
}

export default function DriverClient() {
  const { user, logout } = useAuth();
  const routing = useBackofficeRouting();
  const today = farmToday();

  /** What the server last said (or the phone saved), before queued taps are laid over it. */
  const [runs, setRuns] = useState<DeliveryRun[]>([]);
  const [queue, setQueue] = useState<Tap[]>(() => readQueue());
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  /** When the run on screen was saved on the phone, if it came from there. */
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [owner, setOwner] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  /** The server said the session is over: taps wait until they sign in again. */
  const [sessionGone, setSessionGone] = useState(false);

  const [runId, setRunId] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [asking, setAsking] = useState<Asking>(null);
  const [answer, setAnswer] = useState("");
  const [collected, setCollected] = useState(false);
  const [answerError, setAnswerError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [removing, setRemoving] = useState<DeliveryStop | null>(null);
  const sending = useRef(false);
  /**
   * Every stop the server confirmed, in order. A reload that was already on
   * its way when a tap landed carries the server's older copy; these go over it.
   */
  const confirmed = useRef<DeliveryStop[]>([]);
  const currentCard = useRef<HTMLElement>(null);
  /** The button that opened the sheet, to give focus back to when it closes. */
  const opener = useRef<HTMLButtonElement | null>(null);

  /** Whose taps these are; empty only if neither the session nor the phone knows. */
  const userId = user?.id ?? owner ?? "";

  const send = useCallback(async () => {
    if (sending.current || !readQueue().some((tap) => !tap.refused)) {
      setQueue(readQueue());
      return;
    }
    sending.current = true;
    try {
      const result = await flush((tap) =>
        tap.kind === "delivered"
          ? tap.cashCollected
            ? markDelivered(tap.stopId, tap.receivedBy, { cashCollected: tap.cashCollected })
            : markDelivered(tap.stopId, tap.receivedBy)
          : markFailed(tap.stopId, tap.reason),
      );
      setQueue(readQueue());
      setOffline(result.offline);
      setSessionGone(result.signedOut);
      if (result.sent.length) {
        confirmed.current.push(...result.sent);
        setRuns((current) => {
          const next = withStops(current, result.sent);
          const who = user?.id ?? owner;
          if (who) saveRound(who, today, next);
          return next;
        });
      }
    } finally {
      sending.current = false;
    }
  }, [owner, today, user?.id]);

  const load = useCallback(async () => {
    const since = confirmed.current.length;
    try {
      const fetched = withStops(await myRuns(), confirmed.current.slice(since));
      setRuns(fetched);
      setSavedAt(null);
      setOffline(false);
      setError("");
      if (user?.id) saveRound(user.id, today, fetched);
    } catch (caught) {
      // No signal: today's run from the phone, if it has one.
      const saved = loadRound(user?.id ?? null, today);
      if (caught instanceof NetworkError || saved) {
        setOffline(caught instanceof NetworkError);
        if (saved) {
          setRuns(saved.runs);
          setSavedAt(saved.savedAt);
          setOwner(saved.userId);
        } else {
          setError("No signal, and this phone has no saved run for today. Try again when you have signal.");
        }
      } else {
        setError(caught instanceof ApiError ? caught.message : "Could not load your run.");
      }
    } finally {
      setLoading(false);
    }
    void send();
  }, [send, today, user?.id]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    const goneOffline = () => setOffline(true);
    const backOnline = async () => {
      setOffline(false);
      // Taps first, then the run: the run then already has them.
      await send();
      await load();
    };
    window.addEventListener("offline", goneOffline);
    const onOnline = () => void backOnline();
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", goneOffline);
      window.removeEventListener("online", onOnline);
    };
  }, [load, send]);

  // ── What is on screen ──────────────────────────────────────────────────
  const { runs: shownRuns, waiting } = useMemo(() => overlay(runs, queue), [runs, queue]);

  /**
   * Today's runs, including one that has just finished. A completed run stays
   * until the day rolls over: tapping the last "Delivered" must not empty the
   * screen, or there is no way to check it registered.
   */
  const active = shownRuns.filter(
    (entry) =>
      entry.status === "OUT" ||
      entry.status === "PLANNED" ||
      (entry.status === "COMPLETED" && entry.scheduled_for === today),
  );
  const current =
    active.find((entry) => entry.id === runId) ??
    active.find((entry) => entry.status === "OUT") ??
    active.find((entry) => entry.status === "PLANNED") ??
    active[0] ??
    null;

  const stops = current ? [...current.stops].sort((a, b) => a.sequence - b.sequence) : [];
  const position = (target: DeliveryStop) => stops.findIndex((entry) => entry.id === target.id) + 1;
  const pending = stops.filter((entry) => entry.status === "PENDING");
  const done = stops.filter((entry) => entry.status !== "PENDING");
  const stopNow = pending.find((entry) => entry.id === chosen) ?? pending[0] ?? null;
  const toGo = pending.filter((entry) => entry !== stopNow);
  const cashKobo = stops.reduce((sum, entry) => sum + toKobo(entry.cash_collected), 0);
  const canMark = current?.status === "OUT" && stopNow !== null;

  const toSend = queue.filter((tap) => !tap.refused).length;
  const refusedCount = queue.length - toSend;
  const connection = offline
    ? toSend
      ? `Offline · ${toSend} to send`
      : "Offline"
    : refusedCount
      ? `${refusedCount} not sent`
      : toSend
        ? `Sending ${toSend}…`
        : "All sent";

  // ── Taps ───────────────────────────────────────────────────────────────
  function ask(kind: Asking, from: HTMLButtonElement) {
    opener.current = from;
    setAsking(kind);
    setAnswer("");
    setCollected(false);
    setAnswerError("");
  }

  function closeSheet() {
    setAsking(null);
    // After the sheet has gone, or the focus lands on nothing.
    setTimeout(() => opener.current?.focus(), 0);
  }

  function tap(input: TapInput) {
    enqueue(input);
    setQueue(readQueue());
    setAsking(null);
    setChosen(null);
    setMessage(
      input.kind === "delivered"
        ? `${input.orderNumber} marked delivered.`
        : `${input.orderNumber} marked not delivered. The office will rebook it.`,
    );
    void send();
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!stopNow) return;
    const text = answer.trim();
    if (asking === "deliver") {
      if (!text) return setAnswerError("Enter the name of whoever took it.");
      const due = stopNow.amount_to_collect;
      // No cash, no delivery: it is a stop that could not be delivered.
      if (due && !collected) {
        return setAnswerError(`Tick that you collected ${formatPrice(due)}. If they cannot pay, mark it not delivered.`);
      }
      tap({
        userId,
        stopId: stopNow.id,
        orderNumber: stopNow.order_number,
        kind: "delivered",
        receivedBy: text,
        cashCollected: due,
      });
    } else {
      if (!text) return setAnswerError("Say what happened, so the office can rebook it.");
      tap({ userId, stopId: stopNow.id, orderNumber: stopNow.order_number, kind: "failed", reason: text });
    }
  }

  async function signOut() {
    setSigningOut(false);
    clearDevice();
    setQueue([]);
    await logout();
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas">
        <RefreshCw aria-hidden className="h-6 w-6 animate-spin text-body" />
        <span className="sr-only">Loading your run</span>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-canvas pb-32 text-ink">
      <header className="bg-dark2 px-4 pb-6 pt-2 text-white">
        <div className="mx-auto max-w-xl">
          <div className="flex min-h-13 items-center justify-between gap-3">
            <span className="flex items-center gap-2.5 whitespace-nowrap text-small font-semibold text-on-dark-label">
              <span className="grid h-8 w-8 place-items-center rounded-input bg-white/10">
                <BrandLeaf className="h-4 w-4" />
              </span>
              Kuyash driver
            </span>
            <span className="flex items-center">
              <span
                role="status"
                aria-label="Connection"
                className={cn(
                  "inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-pill px-3 text-small font-semibold",
                  offline || refusedCount ? "bg-wheat/15 text-wheat" : "text-on-dark-label",
                )}
              >
                {offline ? <CloudOff aria-hidden className="h-4 w-4" /> : toSend ? null : <Check aria-hidden className="h-4 w-4" />}
                {connection}
              </span>
              <Button
                variant="quiet"
                onDark
                size="sm"
                className="whitespace-nowrap px-3"
                onClick={() => {
                  // Storage, not the mirror: another tab may have queued a tap.
                  const unsent = readQueue();
                  setQueue(unsent);
                  if (unsent.length) setSigningOut(true);
                  else void signOut();
                }}
              >
                <LogOut aria-hidden className="h-4 w-4" /> Sign out
              </Button>
            </span>
          </div>

          {current ? (
            <>
              <h1 className="mt-2 text-h3 font-semibold text-white">{runTitle(current)}</h1>
              <p className="mt-1 text-base text-on-dark-label">
                {longDay(new Date(`${current.scheduled_for}T12:00:00`))}
                {current.driver_name ? ` · ${current.driver_name}` : ""}
              </p>
              <Progress stops={stops} next={stopNow} />
              <div className="mt-3.5 flex flex-wrap justify-between gap-x-4 gap-y-1 text-small text-on-dark-label">
                <span>
                  {current.started_at ? (
                    <>
                      Left <b className="font-semibold text-white">{clockOf(new Date(current.started_at))}</b>
                    </>
                  ) : (
                    "Not left yet"
                  )}
                </span>
                <span>
                  <b className="font-semibold text-white">
                    {done.length} of {stops.length}
                  </b>{" "}
                  done
                </span>
                <span>
                  <b className="font-semibold text-white">{formatPrice(cashKobo / 100)}</b> cash collected
                </span>
              </div>
            </>
          ) : (
            <h1 className="mt-2 text-h3 font-semibold text-white">My run</h1>
          )}
        </div>
      </header>

      <main className="mx-auto flex max-w-xl flex-col gap-4 p-4">
        {active.length > 1 && (
          <nav aria-label="Today's runs" className="-mx-4 flex gap-2 overflow-x-auto px-4 [&>*]:shrink-0">
            {active.map((entry) => (
              <Button
                key={entry.id}
                size="sm"
                variant={entry.id === current?.id ? "primary" : "secondary"}
                onClick={() => {
                  setRunId(entry.id);
                  setChosen(null);
                }}
              >
                {runTitle(entry)}
                <span className="font-normal">
                  {"· "}
                  {entry.status === "OUT" ? "Out" : entry.status === "PLANNED" ? "Not left" : "Finished"}
                </span>
              </Button>
            ))}
          </nav>
        )}

        {savedAt && (
          <p className="rounded-input bg-white px-4 py-3 text-base text-body shadow-card">
            Saved on this phone at {clockOf(new Date(savedAt))}. It updates when you have signal.
          </p>
        )}
        {sessionGone && (
          <div role="alert" className="rounded-input bg-tone-warning-bg px-4 py-3 text-base text-tone-warning">
            <p>
              You are signed out, so your taps are kept on this phone. Sign in again to send them.
            </p>
            <Button className="mt-2" size="sm" href={routing.signIn(typeof window === "undefined" ? "" : window.location.href)}>
              Sign in
            </Button>
          </div>
        )}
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

        {!current ? (
          !error && <p className="rounded-card bg-white p-6 text-center text-base text-body shadow-card">Nothing to deliver right now.</p>
        ) : (
          <>
            {current.status === "PLANNED" && (
              <p className="rounded-input bg-tone-warning-bg px-4 py-3 text-base text-tone-warning">
                This run hasn&apos;t left the farm yet. You can mark stops once it has.
              </p>
            )}

            {stopNow ? (
              <section
                ref={currentCard}
                aria-label="Current stop"
                className="scroll-mt-4 rounded-card border-2 border-action bg-white p-5 shadow-card">
                <h2 className="text-h4 font-bold leading-tight text-ink">{stopNow.recipient_name}</h2>
                <p className="mt-1 text-lead text-ink">{stopNow.address}</p>
                <p className="mt-0.5 text-base text-body">
                  Stop {position(stopNow)} · <span className="font-code">{stopNow.order_number}</span>
                </p>

                {stopNow.amount_to_collect && (
                  <div className="mt-4 flex items-center justify-between gap-3 rounded-input bg-wheat px-4 py-3.5 text-ink">
                    <span className="text-base font-semibold">Collect in cash</span>
                    <b className="text-h4 font-bold tabular-nums">{formatPrice(stopNow.amount_to_collect)}</b>
                  </div>
                )}

                {(stopNow.items ?? []).length > 0 && (
                  <ul aria-label="What to hand over" className="mt-4">
                    {stopNow.items.map((item, index) => (
                      <li
                        key={`${item.name}-${index}`}
                        className="flex min-h-12 items-center gap-3 border-t border-border first:border-t-0"
                      >
                        <Package aria-hidden className="h-5 w-5 shrink-0 text-body" />
                        <span className="text-lead">
                          {item.quantity} × {item.name}
                        </span>
                        {item.unit && <span className="ml-auto text-small text-body">{perUnit(item.unit)}</span>}
                      </li>
                    ))}
                  </ul>
                )}

                {stopNow.customer_notes && (
                  <p className="mt-3 flex gap-3 rounded-input border border-border bg-canvas px-4 py-3 text-base text-ink">
                    <MessageSquareText aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-body" />
                    {stopNow.customer_notes}
                  </p>
                )}

                <div className="mt-4 grid grid-cols-2 gap-2">
                  {telHref(stopNow.phone) ? (
                    <Button href={telHref(stopNow.phone)!} variant="secondary" size="lg" aria-label={`Call ${stopNow.phone}`}>
                      <Phone aria-hidden className="h-5 w-5" /> Call
                    </Button>
                  ) : (
                    <span className="flex items-center justify-center text-small text-body">No phone number</span>
                  )}
                  <Button href={directionsHref(stopNow.address)} external variant="secondary" size="lg">
                    <Navigation aria-hidden className="h-5 w-5" /> Directions
                  </Button>
                </div>
              </section>
            ) : (
              <section aria-label="Current stop" className="rounded-card bg-white p-5 text-center shadow-card">
                <h2 className="text-lead font-semibold text-ink">
                  {current.status === "COMPLETED" ? "Run finished. Every stop is done." : "Every stop is done."}
                </h2>
                {cashKobo > 0 && (
                  <p className="mt-2 flex items-center justify-center gap-2 text-base text-body">
                    <Banknote aria-hidden className="h-5 w-5" />
                    Hand in {formatPrice(cashKobo / 100)} at the farm.
                  </p>
                )}
              </section>
            )}

            {toGo.length > 0 && (
              <section aria-labelledby="to-go">
                <h2 id="to-go" className="px-1 py-2 text-lead font-semibold text-ink">
                  Still to go
                </h2>
                <ol aria-label="Still to go" className="rounded-card border border-border bg-white px-4">
                  {toGo.map((entry) => (
                    <li key={entry.id} className="border-t border-border first:border-t-0">
                      <button
                        type="button"
                        onClick={() => {
                          setChosen(entry.id);
                          currentCard.current?.scrollIntoView?.({ block: "start", behavior: "smooth" });
                        }}
                        className="flex min-h-18 w-full items-center gap-3.5 py-3 text-left"
                      >
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-pill border-2 border-border text-small font-bold text-label">
                          {position(entry)}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-lead font-semibold text-ink">{entry.recipient_name}</span>
                          <span className="block text-small text-body">
                            {entry.address} ·{" "}
                            {entry.amount_to_collect ? `Collect ${formatPrice(entry.amount_to_collect)}` : "Paid"}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {done.length > 0 && (
              <section aria-labelledby="done">
                <h2 id="done" className="px-1 py-2 text-lead font-semibold text-ink">
                  Done
                </h2>
                <ol aria-label="Done" className="overflow-hidden rounded-card border border-border bg-canvas">
                  {done.map((entry) => {
                    const state = waiting[entry.id];
                    const queued = queue.find((item) => item.stopId === entry.id);
                    return (
                      <li key={entry.id} className="border-t border-border first:border-t-0">
                        {/* Full contrast on a canvas surface, never faded: a phone in daylight (BO-8). */}
                        <article className="bg-canvas px-4 py-3">
                          <div className="flex min-h-12 items-center gap-3.5">
                            <span
                              className={cn(
                                "grid h-9 w-9 shrink-0 place-items-center rounded-pill text-white",
                                entry.status === "DELIVERED" ? "bg-action" : "bg-tone-danger",
                              )}
                            >
                              {entry.status === "DELIVERED" ? (
                                <Check aria-hidden className="h-5 w-5" />
                              ) : (
                                <X aria-hidden className="h-5 w-5" />
                              )}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-lead font-semibold text-ink">{entry.recipient_name}</span>
                              <span className="block text-small text-body">
                                <span className="font-code">{entry.order_number}</span> ·{" "}
                                <span className="font-semibold text-ink">
                                  {entry.status === "DELIVERED" ? "Delivered" : "Not delivered"}
                                </span>
                                {entry.status === "DELIVERED"
                                  ? `${entry.delivered_at ? ` ${clockOf(new Date(entry.delivered_at))}` : ""} · received by ${entry.received_by}`
                                  : `: ${entry.failure_reason}`}
                              </span>
                              <span className="mt-1.5 block">
                                {state === "refused" ? (
                                  <TonePill tone="danger">Not sent</TonePill>
                                ) : state === "waiting" ? (
                                  <TonePill tone="warning">Waiting to send</TonePill>
                                ) : (
                                  <TonePill tone="success">Sent</TonePill>
                                )}
                              </span>
                            </span>
                          </div>
                          {state === "refused" && queued?.refused && (
                            <div className="mt-2 rounded-input bg-tone-danger-bg px-3 py-2 text-small text-tone-danger">
                              <p>{queued.refused}</p>
                              <div className="mt-1 flex flex-wrap gap-2">
                                <Button
                                  variant="quiet"
                                  size="sm"
                                  onClick={() => {
                                    retry(entry.id);
                                    setQueue(readQueue());
                                    void send();
                                  }}
                                >
                                  Try again
                                </Button>
                                <Button variant="quiet" size="sm" className="text-tone-danger" onClick={() => setRemoving(entry)}>
                                  Remove
                                </Button>
                              </div>
                            </div>
                          )}
                        </article>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}
          </>
        )}
      </main>

      {canMark && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-white px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 shadow-dropdown">
          <div className="mx-auto grid max-w-xl grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-2">
            <Button variant="secondary" size="lg" className="whitespace-nowrap px-4" aria-expanded={asking === "fail"} onClick={(event) => ask("fail", event.currentTarget)}>
              Couldn&apos;t deliver
            </Button>
            <Button size="lg" className="whitespace-nowrap px-4" aria-expanded={asking === "deliver"} onClick={(event) => ask("deliver", event.currentTarget)}>
              <Check aria-hidden className="h-5 w-5" /> Delivered
            </Button>
          </div>
        </div>
      )}

      {asking && stopNow && (
        <div className="fixed inset-0 z-30 flex items-end bg-ink/40" onClick={closeSheet}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sheet-title"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key === "Escape") closeSheet();
            }}
            className="mx-auto w-full max-w-xl rounded-t-card bg-white p-5 pb-[calc(20px+env(safe-area-inset-bottom))] shadow-dropdown"
          >
            <form
              onSubmit={submit}
              noValidate
              aria-label={
                asking === "deliver"
                  ? `Who took ${stopNow.order_number}?`
                  : `Why could ${stopNow.order_number} not be delivered?`
              }
            >
              <h2 id="sheet-title" className="text-h4 font-semibold text-ink">
                {asking === "deliver" ? "Who took it?" : "Why couldn't it be delivered?"}
              </h2>
              <p className="mt-1 text-base text-body">
                {stopNow.recipient_name} · <span className="font-code">{stopNow.order_number}</span>
              </p>
              <Input
                aria-labelledby="sheet-title"
                value={answer}
                onChange={(event) => {
                  setAnswer(event.target.value);
                  setAnswerError("");
                }}
                autoComplete="off"
                autoFocus
                className="mt-4 min-h-12 text-lead"
                placeholder={asking === "deliver" ? "Their name" : "Nobody home, gate locked, wrong address"}
              />
              {asking === "deliver" && stopNow.amount_to_collect && (
                <label className="mt-3 flex min-h-12 items-center gap-3 text-lead font-semibold text-ink">
                  <input
                    type="checkbox"
                    className="h-6 w-6 accent-action"
                    checked={collected}
                    onChange={(event) => {
                      setCollected(event.target.checked);
                      setAnswerError("");
                    }}
                  />
                  {`I collected ${formatPrice(stopNow.amount_to_collect)}`}
                </label>
              )}
              {answerError && (
                <p role="alert" className="mt-3 rounded-input bg-tone-danger-bg px-3 py-2 text-base text-tone-danger">
                  {answerError}
                </p>
              )}
              <div className="mt-5 grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-2">
                <Button variant="secondary" size="lg" className="px-4" onClick={closeSheet}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="lg"
                  className="whitespace-nowrap px-4"
                  variant={asking === "fail" ? "destructive" : "primary"}
                >
                  {asking === "deliver" ? "Mark as delivered" : "Mark as not delivered"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={signingOut}
        title="Sign out?"
        description={`${queue.length} ${queue.length === 1 ? "tap has" : "taps have"} not been sent. Signing out deletes ${queue.length === 1 ? "it" : "them"} from this phone, and the office will not hear about ${queue.length === 1 ? "it" : "them"}.`}
        confirmLabel="Sign out anyway"
        destructive
        onCancel={() => setSigningOut(false)}
        onConfirm={() => void signOut()}
      />

      <ConfirmDialog
        open={removing !== null}
        title="Remove this tap?"
        description={removing && `${removing.recipient_name} goes back to the stops still to go, and nothing is sent.`}
        confirmLabel="Remove tap"
        destructive
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) discard(removing.id);
          setRemoving(null);
          setQueue(readQueue());
        }}
      />
    </div>
  );
}

/** The run as a line of stops: done, the next one large, the rest to come. */
function Progress({ stops, next }: { stops: DeliveryStop[]; next: DeliveryStop | null }) {
  const doneCount = stops.filter((entry) => entry.status !== "PENDING").length;
  const nextAt = next ? stops.indexOf(next) + 1 : null;
  const label = `${doneCount} of ${stops.length} stops done${nextAt ? `, stop ${nextAt} is next` : ""}`;

  // Past nine stops the circles no longer fit a phone: a bar says the same.
  if (stops.length > 9 || stops.length === 0) {
    return (
      <div role="img" aria-label={label} className="mt-6 h-1 rounded-pill bg-white/20">
        <div
          className="h-1 rounded-pill bg-on-dark-label"
          style={{ width: `${stops.length ? (doneCount / stops.length) * 100 : 0}%` }}
        />
      </div>
    );
  }

  return (
    <ol aria-label={label} className="relative mt-6 flex items-center justify-between">
      <span aria-hidden className="absolute inset-x-3.5 top-1/2 h-1 -translate-y-1/2 rounded-pill bg-white/20" />
      {stops.map((entry, index) => {
        const isNext = entry === next;
        const isDone = entry.status !== "PENDING";
        return (
          <li
            key={entry.id}
            aria-label={`Stop ${index + 1}, ${isDone ? (entry.status === "DELIVERED" ? "delivered" : "not delivered") : isNext ? "next" : "to come"}`}
            className={cn(
              "relative z-10 grid place-items-center rounded-pill text-caption font-bold",
              isNext
                ? "h-11 w-11 bg-wheat text-lead text-ink ring-6 ring-wheat/20"
                : isDone
                  ? "h-7 w-7 bg-on-dark-label text-dark2"
                  : "h-7 w-7 border-2 border-white/35 bg-dark2 text-white",
            )}
          >
            {isDone ? (
              entry.status === "DELIVERED" ? <Check aria-hidden className="h-4 w-4" /> : <X aria-hidden className="h-4 w-4" />
            ) : (
              index + 1
            )}
          </li>
        );
      })}
    </ol>
  );
}
