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
  RETRY_MS,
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
  /** The run whose stop in hand has been scrolled into view on opening. */
  const scrolledFor = useRef<string | null>(null);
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

  // A waiting tap is tried again on a timer and whenever the driver comes back
  // to the app, not only on the "online" event, which a phone on a weak
  // connection may never fire (P8-H-1). Only while a tap is waiting, and not
  // once the session has ended: those wait for the driver to sign in again.
  const waitingToSend = queue.some((entry) => !entry.refused);
  useEffect(() => {
    if (!waitingToSend || sessionGone) return;
    const timer = setInterval(() => void send(), RETRY_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void send();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [waitingToSend, sessionGone, send]);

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

  /**
   * Opening the app halfway through a run puts the stop in hand in view, once
   * per run: the done stops above it would otherwise push Call and Directions
   * under the thumb bar.
   */
  const shownRun = current?.id ?? null;
  const doneCount = done.length;
  useEffect(() => {
    if (loading || !shownRun || !doneCount || scrolledFor.current === shownRun) return;
    scrolledFor.current = shownRun;
    currentCard.current?.scrollIntoView?.({ block: "nearest" });
  }, [loading, shownRun, doneCount]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas">
        <RefreshCw aria-hidden className="h-6 w-6 animate-spin text-body" />
        <span className="sr-only">Loading your run</span>
      </main>
    );
  }

  const runState = (entry: DeliveryRun) => (entry.status === "OUT" ? "out" : entry.status === "PLANNED" ? "not left" : "finished");
  /** The switcher's order: runs on the road first, then those not yet left, then finished ones. */
  const rank = { OUT: 0, PLANNED: 1 } as Record<string, number>;
  const switcher = [...active].sort((a, b) => (rank[a.status] ?? 2) - (rank[b.status] ?? 2));

  return (
    <div className="min-h-screen bg-canvas pb-32 text-ink">
      <header className="border-b border-border bg-white">
        <div className="mx-auto max-w-xl px-4 pb-4 pt-2">
          <div className="flex min-h-12 items-center gap-2">
            <BrandLeaf aria-hidden className="h-5 w-5 shrink-0 text-action" />
            <span className="sr-only">Kuyash driver</span>
            <span
              role="status"
              aria-label="Connection"
              className={cn(
                "ml-auto inline-flex h-8 min-w-0 items-center gap-1.5 whitespace-nowrap rounded-pill px-3 text-small font-semibold",
                refusedCount
                  ? "bg-tone-danger-bg text-tone-danger"
                  : offline || toSend
                    ? "bg-tone-warning-bg text-tone-warning"
                    : "bg-tone-success-bg text-tone-success",
              )}
            >
              {offline ? <CloudOff aria-hidden className="h-4 w-4 shrink-0" /> : toSend ? null : <Check aria-hidden className="h-4 w-4 shrink-0" />}
              <span className="truncate">{connection}</span>
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="shrink-0 px-3 text-body"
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
          </div>

          {current ? (
            <>
              <h1 className="mt-1 text-h4 font-bold leading-tight text-ink [overflow-wrap:anywhere]">{runTitle(current)}</h1>
              <p className="mt-0.5 text-small text-body">
                {longDay(new Date(`${current.scheduled_for}T12:00:00`))}
                {current.driver_name ? ` · ${current.driver_name}` : ""}
              </p>
              <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-small text-body">
                <span>
                  <b className="font-semibold tabular-nums text-ink">
                    {done.length} of {stops.length}
                  </b>{" "}
                  done
                </span>
                <span>
                  {current.started_at ? (
                    <>
                      Left <b className="font-semibold tabular-nums text-ink">{clockOf(new Date(current.started_at))}</b>
                    </>
                  ) : (
                    "Not left yet"
                  )}
                </span>
                <span>
                  <b className="font-semibold tabular-nums text-ink">{formatPrice(cashKobo / 100)}</b> cash collected
                </span>
              </p>
            </>
          ) : (
            <h1 className="mt-1 text-h4 font-bold text-ink">My run</h1>
          )}

          {active.length > 1 && (
            <nav aria-label="Today's runs" className="mt-2">
              <label className="block">
                <span className="sr-only">{`Run on screen, one of ${active.length} today`}</span>
                <select
                  value={current?.id ?? ""}
                  onChange={(event) => {
                    setRunId(event.target.value);
                    setChosen(null);
                  }}
                  className="h-12 w-full min-w-0 truncate rounded-input border border-control bg-white px-3 text-base text-ink focus:border-action focus:outline-none focus:ring-3 focus:ring-action/15"
                >
                  {switcher.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {runTitle(entry)} ({runState(entry)})
                    </option>
                  ))}
                </select>
              </label>
            </nav>
          )}
        </div>
      </header>

      <main className="mx-auto flex max-w-xl flex-col gap-3 px-4 pt-4">
        {savedAt && (
          <p className="flex gap-2 rounded-card bg-tone-warning-bg px-4 py-3 text-base text-tone-warning">
            <CloudOff aria-hidden className="mt-1 h-4 w-4 shrink-0" />
            Saved on this phone at {clockOf(new Date(savedAt))}. It updates when you have signal.
          </p>
        )}
        {sessionGone && (
          <div role="alert" className="rounded-card bg-tone-warning-bg px-4 py-3 text-base text-tone-warning">
            <p>You are signed out, so your taps are kept on this phone. Sign in again to send them.</p>
            <Button className="mt-2" size="sm" href={routing.signIn(typeof window === "undefined" ? "" : window.location.href)}>
              Sign in
            </Button>
          </div>
        )}
        {error && (
          <p role="alert" className="rounded-card bg-tone-danger-bg px-4 py-3 text-base text-tone-danger">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="flex gap-2 rounded-card bg-tone-success-bg px-4 py-3 text-base text-tone-success">
            <Check aria-hidden className="mt-1 h-4 w-4 shrink-0" />
            {message}
          </p>
        )}

        {!current ? (
          !error && (
            <section className="rounded-card bg-white px-5 py-8 text-center shadow-card">
              <Package aria-hidden className="mx-auto h-8 w-8 text-control" />
              <h2 className="mt-3 text-lead font-semibold text-ink">Nothing to deliver right now</h2>
              <p className="mt-1 text-base text-body">When the office gives you a run, it appears here.</p>
            </section>
          )
        ) : (
          <>
            {current.status === "PLANNED" && (
              <p className="rounded-card bg-tone-warning-bg px-4 py-3 text-base text-tone-warning">
                This run hasn&apos;t left the farm yet. You can mark stops once it has.
              </p>
            )}

            <section aria-labelledby="route-title">
              <h2 id="route-title" className="sr-only">
                The route
              </h2>
              {stopNow && <p className="sr-only">{`Stop ${position(stopNow)} is next.`}</p>}

              {done.length > 0 && (
                <ol aria-label="Done">
                  {done.map((entry, index) => {
                    const state = waiting[entry.id];
                    const queued = queue.find((item) => item.stopId === entry.id);
                    const delivered = entry.status === "DELIVERED";
                    return (
                      <li key={entry.id} className="relative grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3 pb-2 pt-2">
                        <Rail above={index > 0 ? "done" : null} below="done" />
                        <span
                          className={cn(
                            "relative z-10 grid h-8 w-8 place-items-center justify-self-center rounded-pill text-white",
                            delivered ? "bg-action" : "bg-tone-danger",
                          )}
                        >
                          {delivered ? <Check aria-hidden className="h-4 w-4" /> : <X aria-hidden className="h-4 w-4" />}
                        </span>
                        <article className="min-w-0 bg-canvas pt-1">
                          <span className="sr-only">{delivered ? "Delivered" : "Not delivered"}</span>
                          <div className="flex min-h-6 min-w-0 items-baseline gap-2">
                            <h3 className="max-w-[55%] shrink-0 truncate text-base font-semibold text-ink">{entry.recipient_name}</h3>
                            <p className="min-w-0 flex-1 truncate text-small text-body">
                              <span className="sr-only">{entry.order_number}, </span>
                              {delivered ? `received by ${entry.received_by}` : `Not delivered: ${entry.failure_reason}`}
                            </p>
                            <span className="shrink-0">
                            {state === "refused" ? (
                              <TonePill tone="danger">Not sent</TonePill>
                            ) : state === "waiting" ? (
                              <TonePill tone="warning">Waiting to send</TonePill>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-small font-semibold text-tone-success">
                                <Check aria-hidden className="h-3.5 w-3.5" /> Sent
                              </span>
                            )}
                            </span>
                          </div>
                          {state === "refused" && queued?.refused && (
                            <div className="mt-2 rounded-input bg-tone-danger-bg px-3 py-2 text-small text-tone-danger">
                              <p>{queued.refused}</p>
                              <div className="mt-1 flex flex-wrap gap-2">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="bg-white"
                                  onClick={() => {
                                    retry(entry.id);
                                    setQueue(readQueue());
                                    void send();
                                  }}
                                >
                                  Try again
                                </Button>
                                <Button variant="ghost" size="sm" className="text-tone-danger" onClick={() => setRemoving(entry)}>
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
              )}

              {stopNow ? (
                <section
                  ref={currentCard}
                  aria-label="Current stop"
                  className="relative grid scroll-mb-28 scroll-mt-4 grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3 pb-2 pt-2"
                >
                  <Rail above={done.length ? "done" : null} below={toGo.length ? "todo" : null} node="large" />
                  <span className="relative z-10 mt-2 grid h-11 w-11 place-items-center justify-self-center rounded-pill bg-wheat text-lead font-bold tabular-nums text-ink ring-4 ring-canvas">
                    {position(stopNow)}
                  </span>
                  <div className="min-w-0 rounded-card bg-white p-4 shadow-card">
                    <h2 className="text-h4 font-bold leading-tight text-ink [overflow-wrap:anywhere]">{stopNow.recipient_name}</h2>
                    <p className="mt-1 text-lead leading-snug text-ink">{stopNow.address}</p>
                    <p className="mt-1 text-small text-body">
                      Stop {position(stopNow)} · <span className="font-code">{stopNow.order_number}</span>
                    </p>

                    {stopNow.amount_to_collect ? (
                      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 rounded-input bg-wheat px-4 py-3 text-ink">
                        <span className="text-base font-semibold">Collect in cash</span>
                        <b className="text-h4 font-bold tabular-nums">{formatPrice(stopNow.amount_to_collect)}</b>
                      </div>
                    ) : (
                      <p className="mt-3 inline-flex items-center gap-1.5 text-base font-semibold text-tone-success">
                        <Check aria-hidden className="h-4 w-4" /> Paid. Nothing to collect.
                      </p>
                    )}

                    {(stopNow.items ?? []).length > 0 && (
                      <ul aria-label="What to hand over" className="mt-3">
                        {stopNow.items.map((item, index) => (
                          <li
                            key={`${item.name}-${index}`}
                            className="flex min-h-11 items-center gap-3 border-t border-border first:border-t-0"
                          >
                            <span className="text-base text-ink">
                              <b className="font-semibold tabular-nums">{item.quantity} ×</b> {item.name}
                            </span>
                            {item.unit && <span className="ml-auto text-small text-body">{perUnit(item.unit)}</span>}
                          </li>
                        ))}
                      </ul>
                    )}

                    {stopNow.customer_notes && (
                      <p className="mt-2 flex gap-2.5 rounded-input bg-canvas px-3 py-2.5 text-base text-ink">
                        <MessageSquareText aria-hidden className="mt-1 h-4 w-4 shrink-0 text-body" />
                        {stopNow.customer_notes}
                      </p>
                    )}

                    <div className="mt-4 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
                      {telHref(stopNow.phone) ? (
                        <Button
                          href={telHref(stopNow.phone)!}
                          variant="ghost"
                          size="lg"
                          className="bg-wash px-3 active:scale-[0.98]"
                          aria-label={`Call ${stopNow.phone}`}
                        >
                          <Phone aria-hidden className="h-5 w-5 shrink-0" /> Call
                        </Button>
                      ) : (
                        <span className="flex items-center justify-center text-small text-body">No phone number</span>
                      )}
                      <Button href={directionsHref(stopNow.address)} external variant="ghost" size="lg" className="bg-wash px-3 active:scale-[0.98]">
                        <Navigation aria-hidden className="h-5 w-5 shrink-0" /> Directions
                      </Button>
                    </div>
                  </div>
                </section>
              ) : (
                <section aria-label="Current stop" className="relative grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3 pt-2">
                  <Rail above={done.length ? "done" : null} below={null} node="large" />
                  <span className="relative z-10 mt-2 grid h-11 w-11 place-items-center justify-self-center rounded-pill bg-action text-white ring-4 ring-canvas">
                    <Check aria-hidden className="h-5 w-5" />
                  </span>
                  <div className="rounded-card bg-white p-4 shadow-card">
                    <h2 className="text-lead font-semibold text-ink">
                      {current.status === "COMPLETED" ? "Run finished. Every stop is done." : "Every stop is done."}
                    </h2>
                    {cashKobo > 0 && (
                      <p className="mt-2 flex gap-2 text-lead font-semibold tabular-nums text-ink">
                        <Banknote aria-hidden className="mt-1 h-5 w-5 shrink-0 text-body" />
                        {`Hand in ${formatPrice(cashKobo / 100)} at the farm.`}
                      </p>
                    )}
                  </div>
                </section>
              )}

              {toGo.length > 0 && (
                <ol aria-label="Still to go">
                  {toGo.map((entry, index) => (
                    <li key={entry.id} className="relative grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3">
                      <Rail above="todo" below={index < toGo.length - 1 ? "todo" : null} />
                      <span className="relative z-10 mt-2 grid h-8 w-8 place-items-center justify-self-center rounded-pill border-2 border-control bg-white text-small font-bold tabular-nums text-label">
                        {position(entry)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setChosen(entry.id);
                          currentCard.current?.scrollIntoView?.({ block: "start", behavior: "smooth" });
                        }}
                        className="-mx-2 flex min-h-14 min-w-0 flex-col justify-center rounded-card px-2 py-2 text-left hover:bg-white active:bg-white focus-visible:bg-white focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-action/25"
                      >
                        <span className="flex min-w-0 items-baseline justify-between gap-3">
                          <span className="truncate text-base font-semibold text-ink">{entry.recipient_name}</span>
                          <span className="shrink-0 text-small text-body">
                            {entry.amount_to_collect ? (
                              <>
                                Collect <b className="font-semibold tabular-nums text-ink">{formatPrice(entry.amount_to_collect)}</b>
                              </>
                            ) : (
                              "Paid"
                            )}
                          </span>
                        </span>
                        <span className="block truncate text-small text-body">{entry.address}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </>
        )}
      </main>

      {canMark && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-white pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto grid max-w-xl grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-2 px-4">
            <Button
              variant="ghost"
              size="lg"
              className="border border-control bg-white px-2 leading-tight text-ink hover:bg-canvas active:scale-[0.98]"
              aria-expanded={asking === "fail"}
              onClick={(event) => ask("fail", event.currentTarget)}
            >
              Couldn&apos;t deliver
            </Button>
            <Button size="lg" className="px-2 leading-tight active:scale-[0.98]" aria-expanded={asking === "deliver"} onClick={(event) => ask("deliver", event.currentTarget)}>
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
            className="mx-auto w-full max-w-xl motion-safe:animate-rise-in rounded-t-card bg-white px-5 pb-[calc(20px+env(safe-area-inset-bottom))] pt-3 shadow-dropdown"
          >
            <span aria-hidden className="mx-auto mb-3 block h-1 w-10 rounded-pill bg-border" />
            <form
              onSubmit={submit}
              noValidate
              aria-label={
                asking === "deliver"
                  ? `Who took ${stopNow.order_number}?`
                  : `Why could ${stopNow.order_number} not be delivered?`
              }
            >
              <h2 id="sheet-title" className="text-h4 font-bold text-ink">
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
                placeholder={asking === "deliver" ? "Their name" : "Gate locked, nobody home"}
              />
              {asking === "deliver" && stopNow.amount_to_collect && (
                <label className="mt-3 flex min-h-14 items-center gap-3 rounded-input bg-wheat/50 px-3 text-lead font-semibold text-ink">
                  <input
                    type="checkbox"
                    className="h-6 w-6 shrink-0 accent-action"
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
                <Button variant="ghost" size="lg" className="px-3 text-body hover:bg-canvas" onClick={closeSheet}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="lg"
                  className="px-2 leading-tight"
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

/**
 * One stretch of the route line, behind a stop's node: green where the run has
 * been, pale where it is still to go. Each row draws the half above its node
 * and the half below, so the line runs unbroken from the first stop to the last.
 */
function Rail({
  above,
  below,
  node = "small",
}: {
  above: "done" | "todo" | null;
  below: "done" | "todo" | null;
  node?: "small" | "large";
}) {
  // The node's centre: 8 px of padding plus half a 32 px node, or 16 px plus half a 44 px one.
  const centre = node === "large" ? "h-[2.375rem]" : "h-6";
  const fromCentre = node === "large" ? "top-[2.375rem]" : "top-6";
  const tone = (part: "done" | "todo") => (part === "done" ? "bg-action" : "bg-wash-edge");
  return (
    <>
      {above && <span aria-hidden className={cn("absolute left-[1.375rem] top-0 w-1 -translate-x-1/2", centre, tone(above))} />}
      {below && <span aria-hidden className={cn("absolute bottom-0 left-[1.375rem] w-1 -translate-x-1/2", fromCentre, tone(below))} />}
    </>
  );
}
