"use client";

/**
 * The orders list (spec 23 SA-7, approved; built in SA-8c).
 *
 * Tabs are stages, each with the count the API gives; the filters narrow
 * every tab at once. A row opens the order's own page, where it is moved
 * along, refunded, shipped or paid for in cash. The list itself only offers
 * the two moves people make many at a time: mark packed, and put on a run.
 * There is no bulk endpoint, so a bulk move is one request per order, and
 * the result says which went through and why any did not (owner, SA-8c).
 *
 * The server owns the state machine. A refused move is its 400, shown as-is.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Banknote, Check, ChevronLeft, ChevronRight, CreditCard, MapPin, Search, Truck, X } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import {
  addStop,
  getOrderCounts,
  getSettings,
  listRuns,
  listStaffOrders,
  setOrderStatus,
  type DeliveryRun,
  type OrderCounts,
  type StaffOrder,
} from "@kuyash/api/admin";
import { holds } from "@kuyash/auth/abilities";
import { useAuth } from "@kuyash/auth/AuthContext";
import { Button } from "@kuyash/ui/Button";
import { Input, Select } from "@kuyash/ui/Field";
import { IconButton } from "@kuyash/ui/IconButton";
import { Price } from "@kuyash/ui/Price";
import { cn } from "@kuyash/ui/utils";

import { clock, clockOf, isoDay, minutesOf, runTitle } from "../overview/farmDay";
import { TonePill } from "../parts/TonePill";
import { useBackofficeRouting } from "../routing";
import { ORDER_TABS, methodLabel, pathToPacked, stageOf, tabCount, type OrderTab } from "./stages";
import { useSearchLoad } from "../parts/useSearchLoad";

const PAGE_SIZE = 20;

/** The payment filter. "Cash due" is the server's own filter, not a method. */
const PAYMENTS = [
  { value: "", label: "Any payment" },
  { value: "PAYSTACK", label: "Paystack" },
  { value: "COD", label: "Cash" },
  { value: "CASH_DUE", label: "Cash still owed" },
];

const DAYS = [
  { value: "", label: "Any day" },
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
];

function dayOf(choice: string): string | undefined {
  if (!choice) return undefined;
  const date = new Date();
  if (choice === "yesterday") date.setDate(date.getDate() - 1);
  return isoDay(date);
}

/** "9:12am" today, "Yesterday", else "8 Dec". */
function placed(iso: string): string {
  const at = new Date(iso);
  const today = isoDay(new Date());
  const yesterday = dayOf("yesterday");
  if (isoDay(at) === today) return clockOf(at);
  if (isoDay(at) === yesterday) return "Yesterday";
  return at.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** The account type as a tag, for anything but an ordinary shopper. */
function accountTag(type: string | null): string | null {
  if (!type || type === "RETAIL" || type === "CUSTOMER") return null;
  return type.charAt(0) + type.slice(1).toLowerCase();
}

/** Where the order is, delivery-wise: the run, when it arrived, or nothing yet. */
function deliveryText(order: StaffOrder): string {
  const delivery = order.delivery;
  if (!delivery) return "No run yet";
  if (delivery.status === "DELIVERED" && delivery.delivered_at) {
    return `Delivered ${clockOf(new Date(delivery.delivered_at))}`;
  }
  return delivery.run_name || "On a run";
}

function MethodIcon({ method }: { method: string }) {
  const Icon = method === "COD" ? Banknote : CreditCard;
  return <Icon aria-hidden className="h-4 w-4 shrink-0 text-body" />;
}

interface BulkResult {
  done: string[];
  refused: { order: string; reason: string }[];
}

export default function OrdersClient() {
  const routing = useBackofficeRouting();
  const { user } = useAuth();
  const canUpdate = holds(user, "orders.update");
  const canPlan = holds(user, "delivery.plan");

  // The top bar's search links here with `?search=`, the overview with `?tab=`.
  const params = useSearchParams();
  const initialTab = ORDER_TABS.find((tab) => tab.key === params?.get("tab")) ?? ORDER_TABS[ORDER_TABS.length - 1]!;

  const [tab, setTab] = useState<OrderTab>(initialTab);
  const [search, setSearch] = useState(params?.get("search") ?? "");
  const [day, setDay] = useState("");
  const [city, setCity] = useState("");
  const [payment, setPayment] = useState("");
  const [page, setPage] = useState(1);

  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [count, setCount] = useState(0);
  const [counts, setCounts] = useState<{ all: OrderCounts | null; cash: OrderCounts | null }>({ all: null, cash: null });
  // The header's "N to pack" is the whole queue, whatever the filters (P8-F-12).
  const [queue, setQueue] = useState<{ all: OrderCounts | null; cash: OrderCounts | null }>({ all: null, cash: null });
  const [today, setToday] = useState<{ placed: number | null; cutoff: number | null }>({ placed: null, cutoff: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [runs, setRuns] = useState<DeliveryRun[] | null>(null);
  const [runChoice, setRunChoice] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<BulkResult | null>(null);

  // The filters every tab shares; the tab adds its own on top.
  const shared = useMemo(
    () => ({
      search: search.trim() || undefined,
      placedOn: dayOf(day),
      city: city.trim() || undefined,
      paymentMethod: payment === "CASH_DUE" ? undefined : payment || undefined,
      cashDue: payment === "CASH_DUE" || undefined,
    }),
    [search, day, city, payment],
  );

  /** Only the newest request's answer counts (A4 FE-30). */
  const newest = useRef(0);
  const load = useCallback(async () => {
    const mine = (newest.current += 1);
    setLoading(true);
    const filter = { ...shared, ...tab.filter };
    // A tab's own method wins over the payment filter ("To confirm" is cash).
    if (tab.filter.paymentMethod) filter.paymentMethod = tab.filter.paymentMethod;
    const filtered = Object.values(shared).some((value) => value !== undefined);
    const [list, all, cash, queueAll, queueCash] = await Promise.all([
      listStaffOrders({ ...filter, ordering: "-placed_at", page, pageSize: PAGE_SIZE }).then(
        (value) => ({ ok: true as const, value }),
        (caught: unknown) => ({ ok: false as const, caught }),
      ),
      getOrderCounts(shared).catch(() => null),
      getOrderCounts({ ...shared, paymentMethod: "COD" }).catch(() => null),
      // Unfiltered, the tab counts are the queue already: no second call.
      filtered ? getOrderCounts({}).catch(() => null) : null,
      filtered ? getOrderCounts({ paymentMethod: "COD" }).catch(() => null) : null,
    ]);
    if (mine !== newest.current) return;
    if (list.ok) {
      setOrders(list.value.results);
      setCount(list.value.count);
      setError("");
    } else {
      // A failed request must not read as a quiet day.
      setError(list.caught instanceof ApiError ? list.caught.message : "Could not load orders.");
      setOrders([]);
      setCount(0);
    }
    setCounts({ all, cash });
    setQueue(filtered ? { all: queueAll, cash: queueCash } : { all, cash });
    setLoading(false);
  }, [shared, tab, page]);

  // At once when the screen opens; a search waits for typing to stop.
  useSearchLoad(load);

  // The sentence under the heading: today's orders and the cut-off.
  useEffect(() => {
    let current = true;
    void Promise.all([
      getOrderCounts({ placedOn: isoDay(new Date()) }).catch(() => null),
      holds(user, "settings.view") ? getSettings().catch(() => null) : Promise.resolve(null),
    ]).then(([placedToday, settings]) => {
      if (!current) return;
      setToday({ placed: placedToday?.total ?? null, cutoff: minutesOf(settings?.packing_cutoff) });
    });
    return () => {
      current = false;
    };
  }, [user]);

  // Runs to move orders onto, fetched once something is ticked.
  useEffect(() => {
    if (selected.size === 0 || runs !== null || !canPlan) return;
    let current = true;
    listRuns("PLANNED")
      .then((planned) => current && setRuns(planned))
      .catch(() => current && setRuns([]));
    return () => {
      current = false;
    };
  }, [selected.size, runs, canPlan]);

  function changeFilter(apply: () => void) {
    apply();
    setPage(1);
    setSelected(new Set());
  }

  function toggle(number: string) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(number)) next.delete(number);
      else next.add(number);
      return next;
    });
  }

  const allTicked = orders.length > 0 && orders.every((order) => selected.has(order.order_number));

  async function bulk(work: (order: StaffOrder) => Promise<unknown>) {
    setBusy(true);
    setResult(null);
    const outcome: BulkResult = { done: [], refused: [] };
    for (const order of orders.filter((row) => selected.has(row.order_number))) {
      try {
        await work(order);
        outcome.done.push(order.order_number);
      } catch (caught) {
        outcome.refused.push({
          order: order.order_number,
          reason: caught instanceof ApiError ? caught.message : "It did not go through.",
        });
      }
    }
    setResult(outcome);
    setSelected(new Set(outcome.refused.map((entry) => entry.order)));
    setBusy(false);
    void load();
  }

  async function markPacked(order: StaffOrder) {
    const steps = pathToPacked(order.status);
    if (steps.length === 0) {
      throw new ApiError(order.status === "PACKED" ? "It is already packed." : "Only an order to pack can be marked packed.", 400);
    }
    for (const status of steps) await setOrderStatus(order.order_number, status);
  }

  const toPack = tabCount(ORDER_TABS[1]!, queue.all, queue.cash);
  const toConfirm = tabCount(ORDER_TABS[0]!, queue.all, queue.cash);
  const firstShown = count === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastShown = Math.min(page * PAGE_SIZE, count);

  return (
    <div className="space-y-6 pb-24">
      <header>
        <h1 className="text-h3 font-semibold text-ink">Orders</h1>
        {today.placed !== null && toPack !== null && (
          <p className="mt-2 max-w-[62ch] text-base text-body">
            <b className="font-semibold text-ink">
              {today.placed} {today.placed === 1 ? "order" : "orders"}
            </b>{" "}
            today. {toPack} to pack
            {toConfirm ? ` and ${toConfirm} to confirm` : ""}
            {today.cutoff !== null ? ` before the ${clock(today.cutoff)} cut-off` : ""}.
          </p>
        )}
      </header>

      {result && (
        <div
          role={result.refused.length ? "alert" : "status"}
          className={cn(
            "rounded-input px-4 py-3 text-small",
            result.refused.length ? "bg-tone-warning-bg text-tone-warning" : "bg-tone-success-bg text-tone-success",
          )}
        >
          {result.done.length > 0 && (
            <p>
              Done for {result.done.length} {result.done.length === 1 ? "order" : "orders"}: {result.done.join(", ")}.
            </p>
          )}
          {result.refused.length > 0 && (
            <>
              <p className="font-semibold">
                {result.refused.length} {result.refused.length === 1 ? "order was" : "orders were"} refused, and
                {result.refused.length === 1 ? " is" : " are"} still ticked:
              </p>
              <ul className="mt-1 list-disc pl-5">
                {result.refused.map((entry) => (
                  <li key={entry.order}>
                    <span className="font-code">{entry.order}</span>: {entry.reason}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      <section aria-label="Orders" className="min-w-0 rounded-card border border-border bg-white shadow-card">
        <nav aria-label="Order status" className="flex gap-1 overflow-x-auto border-b border-border px-3 min-[760px]:px-4">
          {ORDER_TABS.map((entry) => {
            const n = tabCount(entry, counts.all, counts.cash);
            const current = entry.key === tab.key;
            return (
              <button
                key={entry.key}
                type="button"
                aria-pressed={current}
                onClick={() => changeFilter(() => setTab(entry))}
                className={cn(
                  "-mb-px inline-flex min-h-12 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 text-small font-semibold",
                  current ? "border-action text-ink" : "border-transparent text-body hover:text-ink",
                )}
              >
                {entry.label}
                {n !== null && entry.key !== "delivered" && (
                  <span
                    className={cn(
                      "rounded-pill px-2 text-caption tabular-nums",
                      entry.key === "failed" && n > 0 ? "bg-tone-danger-bg text-tone-danger" : "bg-canvas text-body",
                    )}
                  >
                    {n}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex flex-wrap items-center gap-2 p-3 min-[760px]:px-4">
          <div className="w-full min-[760px]:w-80">
            <Input
              type="search"
              icon={Search}
              value={search}
              onChange={(event) => changeFilter(() => setSearch(event.target.value))}
              placeholder="Order number, name or email"
              aria-label="Search orders"
              className="text-small"
            />
          </div>
          <div className="min-w-36">
            <Select
              value={day}
              onChange={(event) => changeFilter(() => setDay(event.target.value))}
              aria-label="Placed on"
              className="text-small"
            >
              {DAYS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-40">
            <Input
              icon={MapPin}
              value={city}
              onChange={(event) => changeFilter(() => setCity(event.target.value))}
              placeholder="Any city"
              aria-label="City"
              className="text-small"
            />
          </div>
          <div className="min-w-40">
            <Select
              value={payment}
              onChange={(event) => changeFilter(() => setPayment(event.target.value))}
              aria-label="Filter by payment"
              className="text-small"
            >
              {PAYMENTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {error ? (
          <p role="alert" className="mx-4 mb-4 rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
            {error}
          </p>
        ) : !loading && orders.length === 0 ? (
          <p className="px-4 pb-8 pt-4 text-center text-small text-body">No orders match that.</p>
        ) : (
          <>
            <div className="hidden overflow-x-auto min-[760px]:block">
              <table aria-label="Orders" className="w-full text-small">
                <thead>
                  <tr className="border-y border-border bg-canvas text-left text-caption font-semibold text-label">
                    <th scope="col" className="w-11 pl-4">
                      {canUpdate && (
                        <label className="grid h-11 w-11 place-items-center">
                          <input
                            type="checkbox"
                            checked={allTicked}
                            onChange={() =>
                              setSelected(allTicked ? new Set() : new Set(orders.map((order) => order.order_number)))
                            }
                            className="h-4 w-4 accent-action"
                          />
                          <span className="sr-only">Select every order on this page</span>
                        </label>
                      )}
                    </th>
                    <th scope="col" className="px-3 py-2.5">Order</th>
                    <th scope="col" className="px-3 py-2.5">Customer</th>
                    <th scope="col" className="px-3 py-2.5">Delivery</th>
                    <th scope="col" className="px-3 py-2.5 text-right">Items</th>
                    <th scope="col" className="px-3 py-2.5 text-right">Total</th>
                    <th scope="col" className="px-3 py-2.5">Payment</th>
                    <th scope="col" className="px-3 py-2.5 pr-4">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => {
                    const stage = stageOf(order);
                    const tag = accountTag(order.account_type);
                    const ticked = selected.has(order.order_number);
                    return (
                      <tr key={order.id} className={cn("border-b border-border last:border-b-0", ticked ? "bg-wash" : "hover:bg-canvas")}>
                        <td className="pl-4">
                          {canUpdate && (
                            <label className="grid h-11 w-11 place-items-center">
                              <input
                                type="checkbox"
                                checked={ticked}
                                onChange={() => toggle(order.order_number)}
                                className="h-4 w-4 accent-action"
                              />
                              <span className="sr-only">Select {order.order_number}</span>
                            </label>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <Link
                            href={routing.href(`/orders/${encodeURIComponent(order.order_number)}`)}
                            className="font-code font-semibold text-action hover:underline"
                          >
                            {order.order_number}
                          </Link>
                          <span className="block text-caption text-body">{placed(order.placed_at)}</span>
                        </td>
                        <td className="px-3 py-2">
                          <span className="font-semibold text-ink">{order.customer_name || order.email}</span>
                          {tag && (
                            <span className="ml-2 rounded-pill bg-wheat/40 px-2 py-0.5 text-caption font-semibold text-ink">{tag}</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-body">
                          <span className="inline-flex items-center gap-1.5">
                            <Truck aria-hidden className="h-4 w-4 shrink-0" />
                            {deliveryText(order)}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{order.item_count}</td>
                        <td className="px-3 py-2 text-right font-semibold">
                          <Price amount={order.grand_total} size="sm" />
                        </td>
                        <td className="px-3 py-2 text-body">
                          <span className="inline-flex items-center gap-1.5">
                            <MethodIcon method={order.payment_method} />
                            {methodLabel(order.payment_method)}
                          </span>
                        </td>
                        <td className="px-3 py-2 pr-4">
                          <TonePill tone={stage.tone}>{stage.label}</TonePill>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul aria-label="Orders" className="divide-y divide-border min-[760px]:hidden">
              {orders.map((order) => {
                const stage = stageOf(order);
                const tag = accountTag(order.account_type);
                return (
                  <li key={order.id}>
                    <Link
                      href={routing.href(`/orders/${encodeURIComponent(order.order_number)}`)}
                      className="flex items-center gap-3 px-4 py-3 hover:bg-canvas"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-small font-semibold text-ink">
                          {order.customer_name || order.email}
                          {tag && <span className="ml-2 text-caption font-semibold text-label">{tag}</span>}
                        </span>
                        <span className="block truncate text-caption text-body">
                          <span className="font-code">{order.order_number.split("-").pop()}</span> · {deliveryText(order)} ·{" "}
                          {order.item_count} {order.item_count === 1 ? "item" : "items"}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1 text-small font-semibold">
                        <Price amount={order.grand_total} size="sm" />
                        <TonePill tone={stage.tone}>{stage.label}</TonePill>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-2 text-small text-body">
          <span aria-live="polite">
            {loading ? "Loading…" : count === 0 ? "No orders" : `Showing ${firstShown} to ${lastShown} of ${count}`}
          </span>
          <div className="flex gap-1">
            <IconButton
              icon={ChevronLeft}
              label="Previous page"
              disabled={page <= 1 || loading}
              onClick={() => setPage((value) => value - 1)}
              className="rounded-pill border border-border"
            />
            <IconButton
              icon={ChevronRight}
              label="Next page"
              disabled={lastShown >= count || loading}
              onClick={() => setPage((value) => value + 1)}
              className="rounded-pill border border-border"
            />
          </div>
        </div>
      </section>

      {selected.size > 0 && (
        <div
          role="region"
          aria-label={`${selected.size} ${selected.size === 1 ? "order" : "orders"} selected`}
          className="fixed inset-x-4 bottom-20 z-30 mx-auto flex max-w-max flex-wrap items-center gap-3 rounded-card bg-ink px-4 py-2 text-small text-white shadow-dropdown min-[760px]:bottom-6"
        >
          <span className="font-semibold">{selected.size} selected</span>
          <span aria-hidden className="h-6 w-px bg-white/20" />
          <Button size="sm" onDark disabled={busy} onClick={() => void bulk(markPacked)}>
            <Check aria-hidden className="h-4 w-4" /> Mark packed
          </Button>
          {canPlan && (
            <span className="flex items-center gap-2">
              <label htmlFor="bulk-run" className="sr-only">
                Run to move them to
              </label>
              <select
                id="bulk-run"
                value={runChoice}
                onChange={(event) => setRunChoice(event.target.value)}
                className="h-11 rounded-input border border-control-on-dark bg-ink px-3 text-small text-white"
              >
                <option value="">{runs === null ? "Loading runs…" : runs.length ? "Choose a run" : "No planned runs"}</option>
                {(runs ?? []).map((run) => (
                  <option key={run.id} value={run.id}>
                    {runTitle(run)} · {new Date(run.scheduled_for).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                    {run.driver_name ? ` · ${run.driver_name}` : " · no driver"}
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                variant="secondary"
                onDark
                disabled={busy || !runChoice}
                onClick={() => void bulk((order) => addStop(runChoice, order.order_number))}
              >
                <Truck aria-hidden className="h-4 w-4" /> Move to the run
              </Button>
            </span>
          )}
          <IconButton
            icon={X}
            label="Clear selection"
            onClick={() => setSelected(new Set())}
            className="rounded-pill text-white hover:bg-white/10 hover:text-white"
          />
        </div>
      )}
    </div>
  );
}
