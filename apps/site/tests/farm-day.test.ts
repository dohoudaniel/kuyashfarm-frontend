import { describe, expect, it } from "vitest";

import type { DeliveryRun } from "@kuyash/api/admin";
import {
  DAY_END,
  DAY_START,
  clock,
  driversOnDuty,
  clockOf,
  duration,
  longDay,
  leadOf,
  minutesOf,
  needingADriver,
  percentOf,
  runTitle,
  type LeadPart,
} from "@kuyash/backoffice/overview/farmDay";

/**
 * The arithmetic behind "Today on the farm" (spec 23 SA-8b): where a time
 * falls on the 6am-to-6pm line, how it reads, and the sentence at the top.
 */

function text(parts: LeadPart[]): string {
  return parts.map((part) => (typeof part === "string" ? part : part.strong)).join("");
}

function run(extra: Partial<DeliveryRun>): DeliveryRun {
  return {
    id: "r",
    driver: null,
    driver_name: null,
    scheduled_for: "2026-12-10",
    name: "",
    departs_at: null,
    status: "PLANNED",
    started_at: null,
    completed_at: null,
    notes: "",
    stops: [],
    stop_count: 0,
    ...extra,
  } as DeliveryRun;
}

describe("times", () => {
  it("reads the API's hh:mm:ss as minutes since midnight, and refuses anything else", () => {
    expect(minutesOf("14:05:00")).toBe(14 * 60 + 5);
    expect(minutesOf("7:30")).toBe(7 * 60 + 30);
    expect(minutesOf(null)).toBeNull();
    expect(minutesOf("")).toBeNull();
    expect(minutesOf("25:00")).toBeNull();
    expect(minutesOf("soon")).toBeNull();
  });

  it("says a time the way people do", () => {
    expect(clock(14 * 60)).toBe("2pm");
    expect(clock(14 * 60 + 5)).toBe("2:05pm");
    expect(clock(12 * 60)).toBe("12pm");
    expect(clock(30)).toBe("12:30am");
  });

  it("names the day as the overview's headline does", () => {
    expect(longDay(new Date(2026, 11, 10, 10, 34))).toBe("Thursday, 10 December");
  });

  it("says a moment's time the same way", () => {
    expect(clockOf(new Date(2026, 11, 10, 19, 17))).toBe("7:17pm");
  });

  it("says a duration in words", () => {
    expect(duration(206)).toBe("3 hours 26 minutes");
    expect(duration(60)).toBe("1 hour");
    expect(duration(45)).toBe("45 minutes");
    expect(duration(1)).toBe("1 minute");
  });

  it("places a time on the line from 6am to 6pm, clamped to its ends", () => {
    expect(percentOf(DAY_START)).toBe(0);
    expect(percentOf(DAY_END)).toBe(100);
    expect(percentOf(12 * 60)).toBe(50);
    expect(percentOf(14 * 60)).toBe(66.67);
    expect(percentOf(3 * 60)).toBe(0);
    expect(percentOf(22 * 60)).toBe(100);
  });
});

describe("runs", () => {
  it("are called by their name, else by their time, else 'A run'", () => {
    expect(runTitle(run({ name: " Run 1 · Abuja " }))).toBe("Run 1 · Abuja");
    expect(runTitle(run({ departs_at: "15:00:00" }))).toBe("The 3pm run");
    expect(runTitle(run({}))).toBe("A run");
  });

  it("need a driver only while planned and without one", () => {
    const runs = [
      run({ id: "a" }),
      run({ id: "b", driver: "d1" }),
      run({ id: "c", status: "CANCELLED" }),
    ];
    expect(needingADriver(runs).map((r) => r.id)).toEqual(["a"]);
  });

  it("count each driver on duty once, and not on a cancelled run", () => {
    const runs = [
      run({ driver: "d1" }),
      run({ driver: "d1", status: "OUT" }),
      run({ driver: "d2", status: "CANCELLED" }),
      run({}),
    ];
    expect(driversOnDuty(runs)).toBe(1);
  });
});

describe("the sentence at the top", () => {
  const at = (h: number, m = 0) => h * 60 + m;

  it("counts down to the cut-off while there is time", () => {
    expect(text(leadOf({ toPack: 12, cutoff: at(14), now: at(10, 34), unassigned: [] }))).toBe(
      "12 orders to pack before the 2pm cut-off, 3 hours 26 minutes from now.",
    );
  });

  it("says plainly when the cut-off has passed", () => {
    expect(text(leadOf({ toPack: 1, cutoff: at(14), now: at(15), unassigned: [] }))).toBe(
      "1 order still to pack. The 2pm cut-off has passed.",
    );
  });

  it("names no cut-off the farm has not set", () => {
    expect(text(leadOf({ toPack: 3, cutoff: null, now: at(9), unassigned: [] }))).toBe("3 orders to pack.");
  });

  it("says when nothing is waiting, and says nothing when the count is unknown", () => {
    expect(text(leadOf({ toPack: 0, cutoff: at(14), now: at(9), unassigned: [] }))).toBe(
      "Nothing is waiting to be packed.",
    );
    expect(leadOf({ toPack: null, cutoff: at(14), now: at(9), unassigned: [] })).toEqual([]);
  });

  it("names a run that needs a driver, or counts several", () => {
    const keffi = run({ name: "Run 2 · Keffi" });
    expect(text(leadOf({ toPack: null, cutoff: null, now: at(9), unassigned: [keffi] }))).toBe(
      "Run 2 · Keffi still needs a driver.",
    );
    expect(text(leadOf({ toPack: 0, cutoff: null, now: at(9), unassigned: [keffi, run({})] }))).toBe(
      "Nothing is waiting to be packed. 2 runs still need a driver.",
    );
  });
});
