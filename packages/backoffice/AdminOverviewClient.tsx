"use client";

/**
 * The first screen after signing in: today on the farm (spec 23 SA-7,
 * approved; built in SA-8b). It answers "what needs me today?" in one
 * sentence, draws the day from 6am to 6pm, and lists the three queues that
 * somebody is waiting on.
 *
 * Every piece is fetched only when this account holds its ability, and a
 * piece that fails to load is left out rather than shown as zero: a zero
 * reads as "nothing to do", which is worse than no figure. Staff see the same
 * screen without takings (spec 24, decision 3).
 *
 * Nothing on it is invented. There are no estimates of when a run will be
 * back, no "packing slips" button (no such feature exists), and no cut-off
 * countdown when the farm has not set one.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, GraduationCap, ImageIcon, Plus, RefreshCw, Truck } from "lucide-react";

import {
  getFiguresFor,
  getOrderCounts,
  getSettings,
  listRunsOn,
  listStaffApplications,
  listStaffClasses,
  listStaffOrders,
  listStaffProducts,
  type DeliveryRun,
  type OrderCounts,
  type PeriodFigures,
  type StaffAcademyClass,
  type StaffApplication,
  type StaffOrder,
  type StaffProduct,
} from "@kuyash/api/admin";
import type { Ability } from "@kuyash/auth/abilities";
import { holds } from "@kuyash/auth/abilities";
import { useAuth } from "@kuyash/auth/AuthContext";
import { Button } from "@kuyash/ui/Button";
import { IconButton } from "@kuyash/ui/IconButton";
import { cn, formatPrice, initials } from "@kuyash/ui/utils";

import { DayLine } from "./overview/DayLine";
import {
  clock,
  driversOnDuty,
  isoDay,
  leadOf,
  longDay,
  minutesOf,
  minutesOfDate,
  needingADriver,
  type LeadPart,
} from "./overview/farmDay";
import { useBackofficeRouting } from "./routing";

/** A class with this many seats or fewer left is "filling". */
const FILLING = 5;

interface Day {
  cutoff: number | null;
  counts: OrderCounts | null;
  ordersToday: number | null;
  cashToConfirm: StaffOrder[] | null;
  failed: StaffOrder[] | null;
  toPack: StaffOrder[] | null;
  runs: DeliveryRun[] | null;
  low: StaffProduct[] | null;
  applications: { rows: StaffApplication[]; count: number } | null;
  classes: StaffAcademyClass[] | null;
  figures: PeriodFigures | null;
}

const EMPTY: Day = {
  cutoff: null,
  counts: null,
  ordersToday: null,
  cashToConfirm: null,
  failed: null,
  toPack: null,
  runs: null,
  low: null,
  applications: null,
  classes: null,
  figures: null,
};

/** Fetch only with the ability; null when it is not held or the call fails. */
function when<T>(allowed: boolean, load: () => Promise<T>): Promise<T | null> {
  if (!allowed) return Promise.resolve(null);
  return Promise.resolve()
    .then(load)
    .then((value) => value ?? null, () => null);
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function sinceDays(iso: string, today: Date): string {
  const days = Math.floor((today.getTime() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "today";
  return days === 1 ? "1 day" : `${days} days`;
}

export default function AdminOverviewClient() {
  const routing = useBackofficeRouting();
  const { user } = useAuth();
  const can = useCallback((ability: Ability) => holds(user, ability), [user]);

  const [now, setNow] = useState(() => new Date());
  const [day, setDay] = useState<Day>(EMPTY);
  const [loading, setLoading] = useState(true);

  // The "now" marker moves with the clock; a minute is fine enough.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Loading starts true; the Refresh button sets it again before calling.
  const load = useCallback(async () => {
    const today = isoDay(new Date());
    const orders = can("orders.view");
    const [settings, counts, placedToday, cashToConfirm, failed, toPack, runs, low, applications, classes, figures] =
      await Promise.all([
        when(can("settings.view"), getSettings),
        when(orders, () => getOrderCounts()),
        when(orders, () => getOrderCounts({ placedOn: today })),
        when(orders, () => listStaffOrders({ status: "PENDING", paymentMethod: "COD", ordering: "placed_at", pageSize: 3 })),
        when(orders, () => listStaffOrders({ paymentFailed: true, ordering: "-placed_at", pageSize: 3 })),
        when(orders, () => listStaffOrders({ status: "CONFIRMED,PROCESSING", ordering: "placed_at", pageSize: 5 })),
        when(can("delivery.plan"), () => listRunsOn(today)),
        when(can("catalog.edit"), () => listStaffProducts({ low_stock: true, pageSize: 4 })),
        when(can("applications.review"), () => listStaffApplications({ status: "PENDING" })),
        when(can("academy.manage"), listStaffClasses),
        when(can("analytics.finance"), () => getFiguresFor(today, today)),
      ]);
    setDay({
      cutoff: minutesOf(settings?.packing_cutoff),
      counts,
      ordersToday: placedToday?.total ?? null,
      cashToConfirm: cashToConfirm?.results ?? null,
      failed: failed?.results ?? null,
      toPack: toPack?.results ?? null,
      runs,
      low: low?.results ?? null,
      applications: applications ? { rows: applications.results, count: applications.count } : null,
      classes: classes
        ? classes.results
            .filter((c) => c.is_active && c.scheduled_date >= today && c.seats_left > 0 && c.seats_left <= FILLING)
            .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date))
        : null,
      figures,
    });
    setNow(new Date());
    setLoading(false);
  }, [can]);

  // Deferred a tick, as the other screens do, so a remount in development
  // does not fetch everything twice.
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  const minutes = minutesOfDate(now);
  const byStatus = day.counts?.by_status ?? {};
  const toPackCount = day.counts ? (byStatus.CONFIRMED ?? 0) + (byStatus.PROCESSING ?? 0) : null;
  const packing = day.counts ? { packed: byStatus.PACKED ?? 0, toPack: toPackCount ?? 0 } : null;
  const unassigned = needingADriver(day.runs ?? []);
  const lead = leadOf({ toPack: toPackCount, cutoff: day.cutoff, now: minutes, unassigned });

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 min-[760px]:flex-row min-[760px]:flex-wrap min-[760px]:items-end min-[760px]:justify-between">
        <div className="min-w-0">
          <h1 className="font-serif text-h2 font-semibold text-ink min-[760px]:text-h1">{longDay(now)}</h1>
          {lead.length > 0 && <Lead parts={lead} />}
        </div>
        <div className="flex gap-2">
          <IconButton
            icon={RefreshCw}
            label="Refresh today"
            disabled={loading}
            onClick={() => {
              setLoading(true);
              void load();
            }}
            className="rounded-pill border border-border bg-white"
          />
          {unassigned.length > 0 && routing.mounted("/delivery") && (
            <Button href={routing.href("/delivery")} size="sm" className="flex-1">
              <Truck aria-hidden className="h-4 w-4" /> Assign a driver
            </Button>
          )}
        </div>
      </header>

      {(packing || day.runs) && (
        <Panel
          id="day-h"
          title="Today on the farm"
          sub="6am to 6pm"
          more={day.runs ? { label: "Delivery", href: routing.href("/delivery") } : undefined}
        >
          <DayLine packing={packing} ordersToday={day.ordersToday} cutoff={day.cutoff} now={minutes} runs={day.runs} />
          <DayFoot
            ordersToday={day.ordersToday}
            takings={day.figures?.net_revenue ?? null}
            failed={day.counts?.payment_failed ?? null}
            drivers={day.runs ? driversOnDuty(day.runs) : null}
            failedHref={routing.href("/orders?payment_failed=true")}
          />
        </Panel>
      )}

      {loading && day === EMPTY && (
        <p role="status" className="py-10 text-center text-small text-body">
          Loading today…
        </p>
      )}

      <div className="grid items-start gap-5 min-[760px]:grid-cols-2 min-[1180px]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
        {can("orders.view") && (
          <OrdersQueue
            className="min-[760px]:col-span-2 min-[1180px]:col-span-1"
            toPack={day.toPack}
            toPackCount={toPackCount}
            cashToConfirm={day.cashToConfirm}
            failed={day.failed}
            cutoff={day.cutoff}
            href={(path) => routing.href(path)}
          />
        )}
        {can("catalog.edit") && (
          <RunningLow
            rows={day.low}
            restock={can("inventory.manage") && routing.mounted("/inventory")}
            href={(path) => routing.href(path)}
          />
        )}
        {(can("applications.review") || can("academy.manage")) && (
          <WaitingOnYou
            applications={day.applications}
            classes={day.classes}
            now={now}
            href={(path) => routing.href(path)}
            showApplications={can("applications.review")}
          />
        )}
      </div>
    </div>
  );
}

function Lead({ parts }: { parts: LeadPart[] }) {
  return (
    <p className="mt-2 max-w-[62ch] text-base text-pretty text-body min-[760px]:mt-2.5 min-[760px]:text-lead">
      {parts.map((part, index) =>
        typeof part === "string" ? (
          <span key={index}>{part}</span>
        ) : (
          <b key={index} className="font-semibold text-ink">
            {part.strong}
          </b>
        ),
      )}
    </p>
  );
}

function Panel({
  id,
  title,
  sub,
  more,
  className,
  children,
}: {
  id: string;
  title: string;
  sub?: string;
  more?: { label: string; href: string };
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={cn("min-w-0 rounded-card border border-border bg-white shadow-card", className)}>
      <div className="flex min-h-[60px] items-center justify-between gap-3 pb-0 pl-4 pr-2 pt-2 min-[760px]:pl-6 min-[760px]:pr-4 min-[760px]:pt-3">
        <h2 id={id} className="text-base font-semibold text-ink">
          {title}
          {sub && <span className="hidden text-small font-normal text-body min-[760px]:inline"> · {sub}</span>}
        </h2>
        {more && (
          <Link
            href={more.href}
            className="inline-flex min-h-11 items-center gap-1 whitespace-nowrap rounded-pill px-2 text-small font-semibold text-label hover:bg-wash"
          >
            <span>{more.label}</span>
            <ChevronRight aria-hidden className="h-4 w-4" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function DayFoot({
  ordersToday,
  takings,
  failed,
  drivers,
  failedHref,
}: {
  ordersToday: number | null;
  takings: string | null;
  failed: number | null;
  drivers: number | null;
  failedHref: string;
}) {
  const items: React.ReactNode[] = [];
  if (ordersToday !== null) items.push(<><b className="font-semibold text-ink">{ordersToday}</b> {ordersToday === 1 ? "order" : "orders"} today</>);
  if (takings !== null) items.push(<><b className="font-semibold text-ink">{formatPrice(takings)}</b> taken so far</>);
  if (failed !== null && failed > 0) {
    items.push(
      <Link href={failedHref} className="hover:underline">
        <b className="font-semibold text-tone-danger">{failed}</b> failed {failed === 1 ? "payment" : "payments"}
      </Link>,
    );
  }
  if (drivers !== null) items.push(<><b className="font-semibold text-ink">{drivers}</b> {drivers === 1 ? "driver" : "drivers"} on duty</>);
  if (items.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 border-t border-border px-4 py-3 text-small text-body min-[760px]:gap-x-7 min-[760px]:px-6 min-[760px]:py-3.5">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

type Href = (path: string) => string;

function Pill({ tone, children }: { tone: "neutral" | "info" | "success" | "warning" | "danger"; children: React.ReactNode }) {
  const tones = {
    neutral: "bg-tone-neutral-bg text-tone-neutral",
    info: "bg-tone-info-bg text-tone-info",
    success: "bg-tone-success-bg text-tone-success",
    warning: "bg-tone-warning-bg text-tone-warning",
    danger: "bg-tone-danger-bg text-tone-danger",
  };
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill px-2.5 text-caption font-semibold before:h-1.5 before:w-1.5 before:rounded-pill before:bg-current",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

function Row({ lead, title, detail, end }: { lead?: React.ReactNode; title: React.ReactNode; detail: React.ReactNode; end?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 border-t border-border py-3 first:border-t-0">
      {lead}
      <div className="min-w-0 flex-1">
        <div className="truncate text-small font-semibold text-ink">{title}</div>
        <div className="truncate text-caption text-body">{detail}</div>
      </div>
      {end}
    </li>
  );
}

function Quiet({ children }: { children: React.ReactNode }) {
  return <p className="px-4 pb-5 pt-1 text-small text-body min-[760px]:px-6">{children}</p>;
}

function OrderLink({ order, href }: { order: StaffOrder; href: Href }) {
  return (
    <Link href={href(`/orders?search=${encodeURIComponent(order.order_number)}`)} className="hover:underline">
      {order.customer_name || order.email}
    </Link>
  );
}

function OrdersQueue({
  toPack,
  toPackCount,
  cashToConfirm,
  failed,
  cutoff,
  href,
  className,
}: {
  toPack: StaffOrder[] | null;
  toPackCount: number | null;
  cashToConfirm: StaffOrder[] | null;
  failed: StaffOrder[] | null;
  cutoff: number | null;
  href: Href;
  className?: string;
}) {
  const sub =
    toPackCount === null ? undefined : cutoff === null ? `${toPackCount} to pack` : `${toPackCount} before ${clock(cutoff)}`;
  const rows = [
    ...(toPack ?? []).map((order) => (
      <Row
        key={`p-${order.id}`}
        title={<OrderLink order={order} href={href} />}
        detail={
          <>
            <span className="font-code">{order.order_number}</span> · {plural(order.item_count, "item")}
            {order.delivery ? ` · ${order.delivery.run_name || "on a run"}` : " · no run yet"}
          </>
        }
        end={<Pill tone={order.payment_status === "PAID" ? "info" : "neutral"}>{order.payment_status === "PAID" ? "Paid" : "Cash"}</Pill>}
      />
    )),
    ...(cashToConfirm ?? []).map((order) => (
      <Row
        key={`c-${order.id}`}
        title={<OrderLink order={order} href={href} />}
        detail="Cash on delivery · call to confirm"
        end={
          <Button variant="secondary" size="sm" href={href(`/orders?search=${encodeURIComponent(order.order_number)}`)}>
            Confirm
          </Button>
        }
      />
    )),
    ...(failed ?? []).map((order) => (
      <Row
        key={`f-${order.id}`}
        title={<OrderLink order={order} href={href} />}
        detail={<span className="font-code">{order.order_number}</span>}
        end={<Pill tone="danger">Payment failed</Pill>}
      />
    )),
  ];
  return (
    <Panel id="q-orders" title="Orders to pack" sub={sub} more={{ label: "All orders", href: href("/orders") }} className={className}>
      {toPack === null && cashToConfirm === null && failed === null ? (
        <Quiet>The orders could not be loaded.</Quiet>
      ) : rows.length === 0 ? (
        <Quiet>Nothing to pack, confirm or chase.</Quiet>
      ) : (
        <ul className="px-4 pb-4 pt-1 min-[760px]:px-6 min-[760px]:pb-5">{rows}</ul>
      )}
    </Panel>
  );
}

function RunningLow({ rows, restock, href }: { rows: StaffProduct[] | null; restock: boolean; href: Href }) {
  return (
    <Panel
      id="q-low"
      title="Running low"
      more={restock ? { label: "Inventory", href: href("/inventory") } : { label: "Products", href: href("/products") }}
    >
      {rows === null ? (
        <Quiet>Stock levels could not be loaded.</Quiet>
      ) : rows.length === 0 ? (
        <Quiet>Every product is above its running-low alert.</Quiet>
      ) : (
        <ul className="px-4 pb-4 pt-1 min-[760px]:px-6 min-[760px]:pb-5">
          {rows.map((product) => {
            const share = product.low_stock_threshold > 0 ? Math.min(1, product.quantity_available / product.low_stock_threshold) : 0;
            const out = product.quantity_available <= 0;
            return (
              <Row
                key={product.id}
                lead={
                  product.primary_image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a signed URL from the API, not a static asset
                    <img src={product.primary_image} alt="" className="h-12 w-12 shrink-0 rounded-input bg-wash object-cover" />
                  ) : (
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-input border border-dashed border-wash-edge text-label">
                      <ImageIcon aria-hidden className="h-5 w-5" />
                    </span>
                  )
                }
                title={
                  <Link href={href(`/products?search=${encodeURIComponent(product.sku)}`)} className="hover:underline">
                    {product.name}
                  </Link>
                }
                detail={
                  <>
                    {out ? "Sold out" : `${product.quantity_available} ${product.unit} left`} · alert at {product.low_stock_threshold}
                    <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-pill bg-tone-neutral-bg">
                      <span
                        className={cn("block h-full rounded-pill", out || share <= 0.4 ? "bg-tone-danger" : "bg-tone-warning")}
                        style={{ width: `${Math.round(share * 100)}%` }}
                      />
                    </span>
                  </>
                }
                end={
                  restock ? (
                    <IconButton
                      icon={Plus}
                      label={`Restock ${product.name}`}
                      size="md"
                      href={href("/inventory")}
                      className="rounded-pill border border-border text-label"
                    />
                  ) : undefined
                }
              />
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function WaitingOnYou({
  applications,
  classes,
  now,
  href,
  showApplications,
}: {
  applications: { rows: StaffApplication[]; count: number } | null;
  classes: StaffAcademyClass[] | null;
  now: Date;
  href: Href;
  showApplications: boolean;
}) {
  const apps = (applications?.rows ?? []).slice(0, 3);
  const soon = (classes ?? []).slice(0, 2);
  const failedBoth = applications === null && classes === null;
  return (
    <Panel
      id="q-waiting"
      title="Waiting on you"
      more={showApplications ? { label: "Applications", href: href("/applications") } : { label: "Academy", href: href("/academy") }}
    >
      {failedBoth ? (
        <Quiet>This list could not be loaded.</Quiet>
      ) : apps.length === 0 && soon.length === 0 ? (
        <Quiet>Nobody is waiting on a decision.</Quiet>
      ) : (
        <ul className="px-4 pb-4 pt-1 min-[760px]:px-6 min-[760px]:pb-5">
          {apps.map((app) => (
            <Row
              key={app.id}
              lead={
                <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-pill bg-wash text-caption font-semibold text-label">
                  {initials(app.business_name)}
                </span>
              }
              title={
                <Link href={href("/applications")} className="hover:underline">
                  {app.business_name}
                </Link>
              }
              detail={`${app.application_type === "DISTRIBUTOR" ? "Distributor" : "Wholesale"} · ${sinceDays(app.submitted_at, now)}`}
              end={<Pill tone="neutral">To review</Pill>}
            />
          ))}
          {soon.map((c) => (
            <Row
              key={c.id}
              lead={
                <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-pill bg-wash text-label">
                  <GraduationCap className="h-5 w-5" />
                </span>
              }
              title={
                <Link href={href("/academy")} className="hover:underline">
                  {c.title}
                </Link>
              }
              detail={`Class on ${new Date(c.scheduled_date).toLocaleDateString("en-GB", { day: "numeric", month: "long" })} · ${plural(c.seats_left, "seat")} left`}
              end={<Pill tone="warning">Filling</Pill>}
            />
          ))}
          {applications && applications.count > apps.length && (
            <li className="pt-2 text-caption text-body">
              and {applications.count - apps.length} more to review
            </li>
          )}
        </ul>
      )}
    </Panel>
  );
}
