/**
 * The arithmetic behind "Today on the farm" (spec 23 SA-8b): where on a
 * 6am-to-6pm line a time falls, how a time reads aloud, and the sentence at
 * the top of the overview. Kept apart from the screen so it can be tested
 * without rendering anything.
 *
 * Times are the farm's wall clock. The API sends the cut-off and a run's
 * departure as `hh:mm:ss` with no zone, meaning local time at the farm; the
 * back office is used there, so the browser's clock is the farm's.
 */

import type { DeliveryRun } from "@kuyash/api/admin";

/** The day line runs from 6am to 6pm. */
export const DAY_START = 6 * 60;
export const DAY_END = 18 * 60;

/** Minutes since midnight from `hh:mm` or `hh:mm:ss`; null if it is not one. */
export function minutesOf(time: string | null | undefined): number | null {
  if (!time) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/** Minutes since midnight of a moment, on the browser's clock. */
export function minutesOfDate(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

/** Where a time falls on the day line, 0 to 100, clamped to its ends. */
export function percentOf(minutes: number): number {
  const share = (minutes - DAY_START) / (DAY_END - DAY_START);
  return Math.round(Math.min(1, Math.max(0, share)) * 10000) / 100;
}

/** Whether a time is on the visible day line at all. */
export function onTheLine(minutes: number): boolean {
  return minutes >= DAY_START && minutes <= DAY_END;
}

/** "2pm", "2:05pm", "12pm", "12:30am". */
export function clock(minutes: number): string {
  const hours = Math.floor(minutes / 60) % 24;
  const mins = minutes % 60;
  const suffix = hours < 12 ? "am" : "pm";
  const twelve = hours % 12 === 0 ? 12 : hours % 12;
  return mins === 0 ? `${twelve}${suffix}` : `${twelve}:${String(mins).padStart(2, "0")}${suffix}`;
}

/** A moment's time of day the way the back office says it: "9:50am". */
export function clockOf(date: Date): string {
  return clock(minutesOfDate(date));
}

/** "3 hours 26 minutes", "1 hour", "45 minutes". */
export function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} hour${hours === 1 ? "" : "s"}`);
  if (mins > 0 || hours === 0) parts.push(`${mins} minute${mins === 1 ? "" : "s"}`);
  return parts.join(" ");
}

/** `yyyy-mm-dd` of a moment on the browser's clock, as the API filters by. */
export function isoDay(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

/** "today", "yesterday" or "on 8 Dec", for "edited by Amaka Obi yesterday". */
export function dayPhrase(date: Date, now = new Date()): string {
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isoDay(date) === isoDay(now)) return "today";
  if (isoDay(date) === isoDay(yesterday)) return "yesterday";
  return `on ${date.getDate()} ${date.toLocaleDateString("en-GB", { month: "short" })}`;
}

/** "Thursday, 10 December". */
export function longDay(date: Date): string {
  // Built from parts: ICU versions disagree on the comma after the weekday.
  const weekday = date.toLocaleDateString("en-GB", { weekday: "long" });
  const month = date.toLocaleDateString("en-GB", { month: "long" });
  return `${weekday}, ${date.getDate()} ${month}`;
}

/** What a run is called on screen: its name, else its time, else "A run". */
export function runTitle(run: Pick<DeliveryRun, "name" | "departs_at">): string {
  if (run.name.trim()) return run.name.trim();
  const leaves = minutesOf(run.departs_at);
  return leaves === null ? "A run" : `The ${clock(leaves)} run`;
}

/** Runs that are planned and still have nobody to drive them. */
export function needingADriver(runs: DeliveryRun[]): DeliveryRun[] {
  return runs.filter((run) => run.status === "PLANNED" && !run.driver);
}

/** People driving today: distinct drivers on runs that are not cancelled. */
export function driversOnDuty(runs: DeliveryRun[]): number {
  return new Set(runs.filter((run) => run.status !== "CANCELLED" && run.driver).map((run) => run.driver)).size;
}

/**
 * The sentence under the date, as parts so the screen can embolden the
 * figures. Says only what the API supports: no cut-off set, no countdown.
 */
export type LeadPart = string | { strong: string };

export function leadOf({
  toPack,
  cutoff,
  now,
  unassigned,
}: {
  toPack: number | null;
  cutoff: number | null;
  now: number;
  unassigned: DeliveryRun[];
}): LeadPart[] {
  const parts: LeadPart[] = [];
  if (toPack !== null) {
    if (toPack === 0) {
      parts.push("Nothing is waiting to be packed.");
    } else {
      const orders = { strong: `${toPack} order${toPack === 1 ? "" : "s"}` };
      if (cutoff === null) {
        parts.push(orders, " to pack.");
      } else if (now < cutoff) {
        parts.push(orders, " to pack before the ", { strong: `${clock(cutoff)} cut-off` }, `, ${duration(cutoff - now)} from now.`);
      } else {
        parts.push(orders, " still to pack. The ", { strong: `${clock(cutoff)} cut-off` }, " has passed.");
      }
    }
  }
  if (unassigned.length === 1) {
    parts.push(parts.length ? " " : "", `${runTitle(unassigned[0]!)} still `, { strong: "needs a driver" }, ".");
  } else if (unassigned.length > 1) {
    parts.push(parts.length ? " " : "", { strong: `${unassigned.length} runs` }, " still need a driver.");
  }
  return parts;
}
