/**
 * "Today on the farm" (spec 23 SA-7, approved): packing and each delivery run
 * on one line from 6am to 6pm, with now and the packing cut-off marked.
 *
 * Nothing on it is estimated. A planned run is a mark at its departure time,
 * not a bar of invented length; a run on the road runs from when it left to
 * now; a finished run from when it left to when it came back. A run with no
 * departure time has no place on the line and says so in its label.
 *
 * On a computer it is a picture with a spoken summary (`role="img"`); on a
 * phone the same facts are an ordered list, read in time order.
 */

import { AlertCircle, Clock } from "lucide-react";

import type { DeliveryRun } from "@kuyash/api/admin";
import { cn } from "@kuyash/ui/utils";

import { DAY_END, DAY_START, clock, minutesOf, minutesOfDate, onTheLine, percentOf, runTitle } from "./farmDay";

export interface Packing {
  packed: number;
  toPack: number;
}

const HOURS = [6, 8, 10, 12, 14, 16, 18].map((hour) => hour * 60);

function delivered(run: DeliveryRun): number {
  return run.stops.filter((stop) => stop.status === "DELIVERED").length;
}

function stopsText(run: DeliveryRun): string {
  return `${run.stop_count} stop${run.stop_count === 1 ? "" : "s"}`;
}

/** The label under a run's name: who drives it, or that nobody does yet. */
function runDetail(run: DeliveryRun): string {
  const who = run.driver_name ?? "No driver yet";
  const leaves = minutesOf(run.departs_at);
  const when = leaves === null && run.status === "PLANNED" ? " · no time set" : "";
  return `${who} · ${stopsText(run)}${when}`;
}

/** A run as a sentence, for the spoken summary and the phone's list. */
function runSentence(run: DeliveryRun): string {
  const title = runTitle(run);
  if (run.status === "OUT") return `${title} is on the road with ${run.driver_name}, ${delivered(run)} of ${stopsText(run)} delivered.`;
  if (run.status === "COMPLETED") return `${title} is back, ${delivered(run)} of ${stopsText(run)} delivered.`;
  const leaves = minutesOf(run.departs_at);
  const at = leaves === null ? "" : ` at ${clock(leaves)}`;
  if (!run.driver) return `${title}${at} has no driver yet, ${stopsText(run)}.`;
  return `${title} leaves${at} with ${run.driver_name}, ${stopsText(run)}.`;
}

/** Where a run sits on the line: [start, end] in minutes, or null to leave it off. */
function spanOf(run: DeliveryRun, now: number): [number, number | null] | null {
  if (run.status === "CANCELLED") return null;
  if (run.status === "OUT" && run.started_at) return [minutesOfDate(new Date(run.started_at)), now];
  if (run.status === "COMPLETED" && run.started_at && run.completed_at) {
    return [minutesOfDate(new Date(run.started_at)), minutesOfDate(new Date(run.completed_at))];
  }
  const leaves = minutesOf(run.departs_at);
  return leaves === null ? null : [leaves, null];
}

function Dots({ run }: { run: DeliveryRun }) {
  const shown = run.stops.slice(0, 12);
  if (shown.length === 0) return null;
  return (
    <span aria-hidden className="ml-auto hidden gap-1 min-[1180px]:flex">
      {shown.map((stop) => (
        <i
          key={stop.id}
          className={cn(
            "h-2 w-2 rounded-pill border-2 border-current opacity-75",
            stop.status === "DELIVERED" && "bg-current",
          )}
        />
      ))}
    </span>
  );
}

function RunBar({ run, now }: { run: DeliveryRun; now: number }) {
  const span = spanOf(run, now);
  if (!span) return null;
  const [from, to] = span;
  const left = percentOf(from);
  const style: React.CSSProperties =
    to === null
      ? { left: `${left}%`, maxWidth: `${100 - left}%` }
      : { left: `${left}%`, width: `${Math.max(percentOf(to) - left, 1)}%` };

  const tone =
    run.status === "COMPLETED"
      ? "bg-tone-success-bg text-tone-success"
      : run.status === "PLANNED" && !run.driver
        ? "bg-tone-danger-bg text-tone-danger"
        : "bg-tone-info-bg text-tone-info";

  return (
    <div
      className={cn(
        "absolute bottom-2 top-2 flex items-center gap-2.5 overflow-hidden whitespace-nowrap rounded-input px-3 text-small font-semibold",
        tone,
      )}
      style={style}
    >
      {run.status === "PLANNED" && !run.driver && <AlertCircle aria-hidden className="h-4 w-4 shrink-0" />}
      {run.status === "PLANNED"
        ? `${clock(from)}${run.driver ? "" : " · no driver"}`
        : run.status === "OUT"
          ? `Out since ${clock(from)} · ${delivered(run)} delivered`
          : `Back ${clock(to ?? from)} · ${delivered(run)} delivered`}
      <Dots run={run} />
    </div>
  );
}

export function DayLine({
  packing,
  ordersToday,
  cutoff,
  now,
  runs,
}: {
  /** Null when this account cannot see orders. */
  packing: Packing | null;
  ordersToday: number | null;
  cutoff: number | null;
  now: number;
  runs: DeliveryRun[] | null;
}) {
  // In the order they leave; a run with no time goes last.
  const shownRuns = (runs ?? [])
    .filter((run) => run.status !== "CANCELLED")
    .sort((a, b) => (spanOf(a, now)?.[0] ?? 24 * 60) - (spanOf(b, now)?.[0] ?? 24 * 60));
  const lanes = (packing ? 1 : 0) + shownRuns.length;
  const packEnd = cutoff ?? DAY_END;
  const share = packing && packing.packed + packing.toPack > 0 ? packing.packed / (packing.packed + packing.toPack) : 0;

  const summary = [
    packing &&
      `Packing: ${packing.packed} packed, ${packing.toPack} to pack${cutoff !== null ? ` before the ${clock(cutoff)} cut-off` : ""}.`,
    ...shownRuns.map(runSentence),
    `It is ${clock(now)}.`,
  ]
    .filter(Boolean)
    .join(" ");

  if (lanes === 0) {
    return (
      <p className="px-6 pb-5 text-small text-body">
        No runs are planned for today. It is {clock(now)}.
      </p>
    );
  }

  // The phone's list, in time order. Runs without a time go last.
  const events: { at: number; key: string; node: React.ReactNode }[] = [];
  if (packing) {
    events.push({
      at: DAY_START,
      key: "packing",
      node: (
        <span className="rounded-input bg-tone-warning-bg px-3 py-2 text-small font-semibold text-tone-warning">
          Packing · {packing.packed} packed, {packing.toPack} to pack
        </span>
      ),
    });
  }
  if (cutoff !== null) {
    events.push({
      at: cutoff,
      key: "cutoff",
      node: (
        <span className="inline-flex items-center gap-2 text-small font-semibold text-tone-warning">
          <Clock aria-hidden className="h-4 w-4" /> Packing cut-off
        </span>
      ),
    });
  }
  shownRuns.forEach((run) => {
    const span = spanOf(run, now);
    events.push({
      at: span ? span[0] : 24 * 60,
      key: run.id,
      node: (
        <span
          className={cn(
            "rounded-input px-3 py-2 text-small font-semibold",
            run.status === "PLANNED" && !run.driver
              ? "bg-tone-danger-bg text-tone-danger"
              : run.status === "COMPLETED"
                ? "bg-tone-success-bg text-tone-success"
                : "bg-tone-info-bg text-tone-info",
          )}
        >
          {runSentence(run)}
        </span>
      ),
    });
  });
  events.sort((a, b) => a.at - b.at);
  const nowIndex = events.findIndex((event) => event.at > now);

  return (
    <>
      <div
        role="img"
        aria-label={summary}
        className="hidden grid-cols-[148px_minmax(0,1fr)] gap-y-2 px-6 pb-3 pt-1 min-[760px]:grid"
        style={{ gridTemplateRows: `32px repeat(${lanes}, 56px) 32px` }}
      >
        <div className="relative col-start-2 row-start-1">
          {HOURS.filter((hour) => cutoff === null || Math.abs(hour - cutoff) > 40).map((hour) => (
            <span
              key={hour}
              className={cn(
                "absolute bottom-1 whitespace-nowrap text-caption font-medium text-body",
                hour === DAY_START ? "" : hour === DAY_END ? "-translate-x-full" : "-translate-x-1/2",
              )}
              style={{ left: `${percentOf(hour)}%` }}
            >
              {clock(hour)}
            </span>
          ))}
        </div>

        {packing && (
          <div className="col-start-1 row-start-2 flex flex-col justify-center pr-4 text-small font-semibold">
            Packing
            <small className="text-caption font-normal text-body">
              {ordersToday === null ? "" : `${ordersToday} order${ordersToday === 1 ? "" : "s"} today`}
            </small>
          </div>
        )}
        {shownRuns.map((run, index) => (
          <div
            key={run.id}
            className="col-start-1 flex min-w-0 flex-col justify-center pr-4 text-small font-semibold"
            style={{ gridRowStart: index + (packing ? 3 : 2) }}
          >
            <span className="truncate">{runTitle(run)}</span>
            <small
              className={cn(
                "truncate text-caption",
                run.status === "PLANNED" && !run.driver ? "font-semibold text-tone-danger" : "font-normal text-body",
              )}
            >
              {runDetail(run)}
            </small>
          </div>
        ))}

        <div
          className="relative col-start-2 rounded-input border-r border-border"
          style={{
            gridRow: `2 / ${lanes + 2}`,
            backgroundImage: "linear-gradient(to right, var(--color-border) 1px, transparent 1px)",
            backgroundSize: "calc(100% / 12) 100%",
          }}
        >
          {onTheLine(now) && (
            <div
              className="absolute inset-y-0 left-0 rounded-l-input"
              style={{
                width: `${percentOf(now)}%`,
                backgroundImage:
                  "repeating-linear-gradient(135deg, color-mix(in srgb, var(--color-ink) 3.5%, transparent) 0 6px, transparent 6px 12px)",
              }}
            />
          )}
          {cutoff !== null && onTheLine(cutoff) && (
            <div
              className="pointer-events-none absolute -bottom-2 -top-2 z-20 w-0 border-l-2 border-dashed border-tone-warning"
              style={{ left: `${percentOf(cutoff)}%` }}
            >
              <span className="absolute -top-[34px] left-0 -translate-x-1/2 whitespace-nowrap rounded-pill border border-tone-warning/25 bg-tone-warning-bg px-2.5 py-1 text-caption font-semibold text-tone-warning">
                Cut-off {clock(cutoff)}
              </span>
            </div>
          )}
          {onTheLine(now) && (
            <div
              className="pointer-events-none absolute -bottom-2 -top-2 z-20 w-0 border-l-2 border-ink"
              style={{ left: `${percentOf(now)}%` }}
            >
              <span className="absolute -bottom-8 left-0 -translate-x-1/2 whitespace-nowrap rounded-pill bg-ink px-2.5 py-1 text-caption font-semibold text-white">
                Now {clock(now)}
              </span>
            </div>
          )}
        </div>

        {packing && (
          <div className="relative z-10 col-start-2 row-start-2">
            <div
              className="absolute bottom-2 top-2 flex items-center overflow-hidden whitespace-nowrap rounded-input bg-tone-warning-bg text-small font-semibold text-tone-warning"
              style={{ left: "0%", width: `${percentOf(packEnd)}%` }}
            >
              <div
                className="absolute inset-y-0 left-0 border-r-2 border-white bg-tone-success-bg"
                style={{ width: `${Math.round(share * 100)}%` }}
              />
              <span className="relative px-3 text-tone-success">{packing.packed} packed</span>
              <span className="relative ml-auto px-3">{packing.toPack} to pack</span>
            </div>
          </div>
        )}
        {shownRuns.map((run, index) => (
          <div
            key={run.id}
            className="relative z-10 col-start-2"
            style={{ gridRowStart: index + (packing ? 3 : 2) }}
          >
            <RunBar run={run} now={now} />
          </div>
        ))}
      </div>

      <ol className="px-4 pb-2 min-[760px]:hidden">
        {events.map((event, index) => (
          <li key={event.key} className="contents">
            {index === nowIndex && <NowRow now={now} />}
            <div className="grid grid-cols-[76px_1fr] items-center gap-3 border-t border-border py-2.5 first:border-t-0">
              <time className="text-small font-semibold tabular-nums">
                {event.at >= 24 * 60 ? "No time" : clock(event.at)}
              </time>
              {event.node}
            </div>
          </li>
        ))}
        {nowIndex === -1 && (
          <li className="contents">
            <NowRow now={now} />
          </li>
        )}
      </ol>
    </>
  );
}

function NowRow({ now }: { now: number }) {
  return (
    <div className="grid grid-cols-[76px_1fr] items-center gap-3 border-t border-border py-2.5">
      <span className="text-small font-semibold tabular-nums text-ink">Now {clock(now)}</span>
      <span aria-hidden className="relative h-0.5 bg-ink before:absolute before:-top-1 before:left-0 before:h-2.5 before:w-2.5 before:rounded-pill before:bg-ink" />
    </div>
  );
}
