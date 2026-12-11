import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, NetworkError } from "@kuyash/api/client";
import type { DeliveryRun, DeliveryStop } from "@kuyash/api/admin";
import {
  QUEUE_KEY,
  ROUND_KEY,
  clearDevice,
  enqueue,
  flush,
  loadRound,
  overlay,
  readQueue,
  retry,
  saveRound,
} from "@kuyash/backoffice/driver/offline";

/**
 * The driver's run on the phone (spec 23 SA-8e).
 *
 * Owner decisions: the phone keeps today's run so it opens without signal,
 * only today's, wiped at sign-out and when the day changes. A tap made
 * without signal is kept and sent when signal returns; the API accepts the
 * same tap twice without harm (SA-8a.7), so sending again is always safe.
 */

function stop(id: string, extra: Partial<DeliveryStop> = {}): DeliveryStop {
  return {
    id, order_number: `KF-${id}`, sequence: Number(id.replace(/\D/g, "")) || 1, status: "PENDING",
    recipient_name: "Ifeoma Nwosu", address: "12 Market Road, Uke Karu", phone: "08035550142",
    amount_to_collect: null, cash_collected: null, delivered_at: null, received_by: "",
    failure_reason: "", notes: "", items: [], customer_notes: "", ...extra,
  };
}

function run(stops: DeliveryStop[]): DeliveryRun {
  return {
    id: "r1", driver: "d1", driver_name: "Emeka Musa", name: "Run 1 · Abuja", departs_at: "14:00:00",
    scheduled_for: "2026-12-11", status: "OUT", started_at: "2026-12-11T13:05:00Z", completed_at: null,
    notes: "", stops, stop_count: stops.length,
  };
}

beforeEach(() => localStorage.clear());

describe("today's run on the phone", () => {
  it("is kept for the person and the day it was saved", () => {
    saveRound("u1", "2026-12-11", [run([stop("s1")])]);
    expect(loadRound("u1", "2026-12-11")?.runs[0]!.stops).toHaveLength(1);
    // Before anyone is known (opened with no signal), today's is still today's.
    expect(loadRound(null, "2026-12-11")?.runs).toHaveLength(1);
  });

  it("is wiped when the day changes", () => {
    saveRound("u1", "2026-12-11", [run([stop("s1")])]);
    expect(loadRound("u1", "2026-12-12")).toBeNull();
    expect(localStorage.getItem(ROUND_KEY)).toBeNull();
  });

  it("is wiped when somebody else signs in on the phone", () => {
    saveRound("u1", "2026-12-11", [run([stop("s1")])]);
    expect(loadRound("u2", "2026-12-11")).toBeNull();
    expect(localStorage.getItem(ROUND_KEY)).toBeNull();
  });

  it("is wiped, with the taps, at sign-out", () => {
    saveRound("u1", "2026-12-11", [run([stop("s1")])]);
    enqueue({ userId: "u1", stopId: "s1", orderNumber: "KF-s1", kind: "failed", reason: "Gate locked" });
    clearDevice();
    expect(localStorage.getItem(ROUND_KEY)).toBeNull();
    expect(localStorage.getItem(QUEUE_KEY)).toBeNull();
  });

  it("survives a phone that refuses to store anything", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    expect(() => saveRound("u1", "2026-12-11", [])).not.toThrow();
    setItem.mockRestore();
  });
});

describe("taps made without signal", () => {
  it("show on the run as done, waiting to be sent", () => {
    const runs = [run([stop("s1", { amount_to_collect: "17200.00" }), stop("s2")])];
    enqueue({
      userId: "u1", stopId: "s1", orderNumber: "KF-s1", kind: "delivered",
      receivedBy: "Ifeoma", cashCollected: "17200.00",
    });
    enqueue({ userId: "u1", stopId: "s2", orderNumber: "KF-s2", kind: "failed", reason: "Nobody home" });

    const { runs: shown, waiting } = overlay(runs, readQueue());
    const [first, second] = shown[0]!.stops;
    expect(first).toMatchObject({ status: "DELIVERED", received_by: "Ifeoma", cash_collected: "17200.00" });
    expect(first!.delivered_at).not.toBeNull();
    expect(second).toMatchObject({ status: "FAILED", failure_reason: "Nobody home" });
    expect(waiting).toEqual({ s1: "waiting", s2: "waiting" });
    // The saved copy is not changed: it is what the server last said.
    expect(runs[0]!.stops[0]!.status).toBe("PENDING");
  });

  it("are sent in the order they were made, and leave the queue once sent", async () => {
    enqueue({ userId: "u1", stopId: "s1", orderNumber: "KF-s1", kind: "failed", reason: "Nobody home" });
    enqueue({ userId: "u1", stopId: "s2", orderNumber: "KF-s2", kind: "delivered", receivedBy: "Musa", cashCollected: null });
    const send = vi.fn(async (tap: { stopId: string }) => stop(tap.stopId, { status: "DELIVERED" }));

    const result = await flush(send);

    expect(send.mock.calls.map(([tap]) => tap.stopId)).toEqual(["s1", "s2"]);
    expect(result.sent.map((entry) => entry.id)).toEqual(["s1", "s2"]);
    expect(readQueue()).toEqual([]);
  });

  it("stop at the first lost connection and keep the rest for later", async () => {
    enqueue({ userId: "u1", stopId: "s1", orderNumber: "KF-s1", kind: "failed", reason: "Nobody home" });
    enqueue({ userId: "u1", stopId: "s2", orderNumber: "KF-s2", kind: "failed", reason: "Closed" });
    const send = vi.fn().mockRejectedValue(new NetworkError());

    const result = await flush(send);

    expect(send).toHaveBeenCalledTimes(1);
    expect(result.offline).toBe(true);
    expect(readQueue().map((tap) => tap.stopId)).toEqual(["s1", "s2"]);
  });

  it("keep a tap the server refuses, with its reason, and go on with the next", async () => {
    enqueue({ userId: "u1", stopId: "s1", orderNumber: "KF-s1", kind: "delivered", receivedBy: "Ifeoma", cashCollected: "100.00" });
    enqueue({ userId: "u1", stopId: "s2", orderNumber: "KF-s2", kind: "failed", reason: "Closed" });
    const send = vi
      .fn()
      .mockRejectedValueOnce(new ApiError("Collect the full total: ₦17,200.00.", 400))
      .mockResolvedValueOnce(stop("s2", { status: "FAILED" }));

    const result = await flush(send);

    expect(result.refused).toEqual([{ stopId: "s1", reason: "Collect the full total: ₦17,200.00." }]);
    expect(readQueue()).toEqual([expect.objectContaining({ stopId: "s1", refused: "Collect the full total: ₦17,200.00." })]);
    expect(overlay([run([stop("s1"), stop("s2")])], readQueue()).waiting).toEqual({ s1: "refused" });
  });

  it("wait for a signed-in session rather than counting a 401 as a refusal", async () => {
    enqueue({ userId: "u1", stopId: "s1", orderNumber: "KF-s1", kind: "failed", reason: "Closed" });
    const result = await flush(vi.fn().mockRejectedValue(new ApiError("Not signed in.", 401)));
    expect(result.signedOut).toBe(true);
    expect(readQueue()[0]!.refused).toBeUndefined();
  });

  it("treat a server fault as passing, and try again later", async () => {
    enqueue({ userId: "u1", stopId: "s1", orderNumber: "KF-s1", kind: "failed", reason: "Closed" });
    const result = await flush(vi.fn().mockRejectedValue(new ApiError("Server error.", 503)));
    expect(result.offline).toBe(true);
    expect(readQueue()[0]!.refused).toBeUndefined();
  });

  it("send a refused tap again when asked", async () => {
    enqueue({ userId: "u1", stopId: "s1", orderNumber: "KF-s1", kind: "failed", reason: "Closed" });
    await flush(vi.fn().mockRejectedValue(new ApiError("No.", 400)));
    retry("s1");
    expect(readQueue()[0]!.refused).toBeUndefined();
    const send = vi.fn().mockResolvedValue(stop("s1", { status: "FAILED" }));
    await flush(send);
    expect(send).toHaveBeenCalledTimes(1);
    expect(readQueue()).toEqual([]);
  });

  it("replace an earlier tap on the same stop rather than sending both", () => {
    enqueue({ userId: "u1", stopId: "s1", orderNumber: "KF-s1", kind: "failed", reason: "Closed" });
    enqueue({ userId: "u1", stopId: "s1", orderNumber: "KF-s1", kind: "delivered", receivedBy: "Musa", cashCollected: null });
    expect(readQueue()).toEqual([expect.objectContaining({ stopId: "s1", kind: "delivered" })]);
  });
});
