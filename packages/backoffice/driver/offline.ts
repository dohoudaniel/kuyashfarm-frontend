/**
 * The driver's run on the phone, and the taps made without signal (spec 23
 * SA-8e, decision 3).
 *
 * Owner decisions (SA-8e): the phone keeps **today's** run, so the run opens
 * and works at a gate with no signal. Nothing older is kept: a saved run from
 * another day, or another person's, is wiped as soon as it is read, and
 * signing out wipes it with the taps.
 *
 * A tap ("Delivered", "Couldn't deliver") goes into a queue first and is sent
 * from there, in the order it was made. The API accepts the same tap twice
 * and returns the stop unchanged (SA-8a.7), so sending again after a lost
 * answer is always safe. What happens to a tap that cannot be sent:
 *
 *  * no connection, a timeout or a server fault (5xx): it waits, and so does
 *    everything after it, to keep the order;
 *  * not signed in (401): it waits for the session to come back;
 *  * refused (any other 4xx, such as cash that does not match the order): it
 *    is kept with the server's reason for the driver to see, and the queue
 *    goes on, because the next stop has nothing to do with this one.
 *
 * Plain functions over `localStorage`, no React, so the rules are tested on
 * their own. Storage can fail (a full phone, a private window); every write
 * is best-effort and the screen still works from memory.
 */

import { ApiError } from "@kuyash/api/client";
import type { DeliveryRun, DeliveryStop } from "@kuyash/api/admin";

export const ROUND_KEY = "kuyash.driver.round";
export const QUEUE_KEY = "kuyash.driver.queue";

/**
 * How often a waiting tap is tried again while one is waiting (P8-H-1). A phone
 * on a weak connection often reports itself online all along, so the browser's
 * "online" event cannot be relied on to say when to send.
 */
export const RETRY_MS = 15_000;

export interface SavedRound {
  userId: string;
  /** The farm's day it was saved on, `yyyy-mm-dd`. */
  day: string;
  savedAt: string;
  runs: DeliveryRun[];
}

interface TapBase {
  userId: string;
  stopId: string;
  orderNumber: string;
}

/** What the driver tapped, before it is queued. */
export type TapInput =
  | (TapBase & { kind: "delivered"; receivedBy: string; cashCollected: string | null })
  | (TapBase & { kind: "failed"; reason: string });

/** A queued tap: when it was made and, once refused, why. */
export type Tap = TapInput & { at: string; refused?: string };

export type SendState = "waiting" | "refused";

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Best-effort: a phone that will not store keeps working from memory.
  }
}

function forget(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing to do.
  }
}

/**
 * Today's date on the farm, as `yyyy-mm-dd`: the calendar runs are scheduled
 * in (the API's `TIME_ZONE` is Africa/Lagos). `toISOString()` gives the UTC
 * date, a day behind from midnight to 1 am in Lagos.
 */
export function farmToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function saveRound(userId: string, day: string, runs: DeliveryRun[]) {
  write(ROUND_KEY, { userId, day, savedAt: new Date().toISOString(), runs } satisfies SavedRound);
}

/**
 * Today's saved run. `userId` is null when nobody is known yet (the app was
 * opened with no signal); a run saved for somebody else, or on another day,
 * is wiped and not returned.
 */
export function loadRound(userId: string | null, day: string): SavedRound | null {
  const saved = read<SavedRound>(ROUND_KEY);
  if (!saved) return null;
  if (saved.day !== day || (userId !== null && saved.userId !== userId)) {
    forget(ROUND_KEY);
    return null;
  }
  return saved;
}

/** Sign-out: the run and every tap leave the phone. */
export function clearDevice() {
  forget(ROUND_KEY);
  forget(QUEUE_KEY);
}

export function readQueue(): Tap[] {
  return read<Tap[]>(QUEUE_KEY) ?? [];
}

function writeQueue(queue: Tap[]) {
  if (queue.length) write(QUEUE_KEY, queue);
  else forget(QUEUE_KEY);
}

/** Queue a tap. A newer tap on the same stop replaces the older one. */
export function enqueue(input: TapInput): Tap {
  const tap: Tap = { ...input, at: new Date().toISOString() };
  writeQueue([...readQueue().filter((queued) => queued.stopId !== input.stopId), tap]);
  return tap;
}

/** Send a refused tap again on the next flush. */
export function retry(stopId: string) {
  writeQueue(readQueue().map((tap) => (tap.stopId === stopId ? { ...tap, refused: undefined } : tap)));
}

/** Give up on a refused tap: the stop goes back to waiting for a tap. */
export function discard(stopId: string) {
  writeQueue(readQueue().filter((tap) => tap.stopId !== stopId));
}

/**
 * The runs as the driver should see them: what the server last said, with
 * the queued taps laid over it. Returns which stops are still waiting to be
 * sent, or were refused.
 */
export function overlay(
  runs: DeliveryRun[],
  queue: Tap[],
): { runs: DeliveryRun[]; waiting: Record<string, SendState> } {
  const waiting: Record<string, SendState> = {};
  const byStop = new Map(queue.map((tap) => [tap.stopId, tap]));

  const shown = runs.map((entry) => ({
    ...entry,
    stops: entry.stops.map((current): DeliveryStop => {
      const tap = byStop.get(current.id);
      if (!tap || current.status !== "PENDING") return current;
      waiting[current.id] = tap.refused ? "refused" : "waiting";
      return tap.kind === "delivered"
        ? {
            ...current,
            status: "DELIVERED",
            received_by: tap.receivedBy,
            cash_collected: tap.cashCollected,
            delivered_at: tap.at,
          }
        : { ...current, status: "FAILED", failure_reason: tap.reason };
    }),
  }));

  return { runs: shown, waiting };
}

export interface FlushResult {
  /** The stops as the server returned them. */
  sent: DeliveryStop[];
  refused: { stopId: string; reason: string }[];
  /** Stopped on a lost connection or a server fault; the rest waits. */
  offline: boolean;
  /** Stopped because the session has gone; the rest waits for sign-in. */
  signedOut: boolean;
}

/** Send what is waiting, in order. Refused taps are skipped until `retry`. */
export async function flush(send: (tap: Tap) => Promise<DeliveryStop>): Promise<FlushResult> {
  const result: FlushResult = { sent: [], refused: [], offline: false, signedOut: false };

  for (const tap of readQueue()) {
    if (tap.refused) continue;
    try {
      result.sent.push(await send(tap));
      writeQueue(readQueue().filter((queued) => !(queued.stopId === tap.stopId && queued.at === tap.at)));
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        result.signedOut = true;
        break;
      }
      if (caught instanceof ApiError && caught.status >= 400 && caught.status < 500) {
        result.refused.push({ stopId: tap.stopId, reason: caught.message });
        writeQueue(
          readQueue().map((queued) =>
            queued.stopId === tap.stopId && queued.at === tap.at ? { ...queued, refused: caught.message } : queued,
          ),
        );
        continue;
      }
      // No connection, a timeout or a server fault: everything waits.
      result.offline = true;
      break;
    }
  }

  return result;
}
