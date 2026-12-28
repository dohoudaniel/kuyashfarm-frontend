"use client";

/**
 * One order, in the back office (spec 23 SA-7, approved; built in SA-8c).
 *
 * Where an order is moved along: confirmed, packed, shipped by courier or on our own van, paid
 * for in cash, refunded or cancelled. Each button is the next move the order
 * can make; the server still decides, and a refusal is its 400, shown as-is.
 *
 * Nothing is estimated (decision 2): the steps show when things happened, or
 * the cut-off a step is due by, never when a delivery will arrive. An order
 * can be put on a run from here while it is on none; once it is on a run the
 * run is shown, not changed, because the API cannot move a stop (owner,
 * SA-8c).
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft, Copy, ImageIcon, MessageCircle, Phone, Truck } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import {
  addStop,
  getSettings,
  getStaffOrder,
  listRuns,
  recordCash,
  resendConfirmation,
  setOrderStatus,
  type DeliveryRun,
  type StaffOrderDetail,
} from "@kuyash/api/admin";
import { holds } from "@kuyash/auth/abilities";
import { useAuth } from "@kuyash/auth/AuthContext";
import { telHref, whatsappHref } from "@kuyash/site-kit/lib/contact";
import { Button } from "@kuyash/ui/Button";
import { ConfirmDialog } from "@kuyash/ui/ConfirmDialog";
import { Field, Select } from "@kuyash/ui/Field";
import { IconButton } from "@kuyash/ui/IconButton";
import { Price } from "@kuyash/ui/Price";
import { statusLabel } from "@kuyash/ui/status";
import { cn, formatPrice, initials } from "@kuyash/ui/utils";

import { clock, clockOf, isoDay, minutesOf, minutesOfDate, runTitle } from "../overview/farmDay";
import { priceEach } from "../parts/money";
import { TonePill } from "../parts/TonePill";
import { useBackofficeRouting } from "../routing";
import { RefundDialog } from "./RefundDialog";
import { RefusedDeliveryDialog } from "./RefusedDeliveryDialog";
import { ShipmentDialog } from "./ShipmentDialog";
import { REFUNDABLE, STEPS, cancellable, methodLabel, nextStep, owesCash, stageOf, stepOf } from "./stages";

/** Orders the API lets onto a run (`PLANNABLE_STATUSES`, SA-8a.2). */
const PLANNABLE = new Set(["CONFIRMED", "PROCESSING", "PACKED"]);

/** No confirmation to send: not confirmed yet, or called off. */
const UNCONFIRMED = new Set(["PENDING", "CANCELLED", "REFUNDED"]);

/** "9:50am today", "9:50am yesterday", "9:50am on 8 Dec". */
function when(iso: string): string {
  const at = new Date(iso);
  const time = clockOf(at);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (isoDay(at) === isoDay(today)) return `${time} today`;
  if (isoDay(at) === isoDay(yesterday)) return `${time} yesterday`;
  return `${time} on ${at.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
}

function timeOf(iso: string): string {
  return clockOf(new Date(iso));
}

/** What a move means, in the history. */
const MOVED: Record<string, string> = {
  CONFIRMED: "Confirmed",
  PROCESSING: "Packing started",
  PACKED: "Packed",
  SHIPPED: "On the road",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
};

function Panel({ id, title, sub, more, children }: { id: string; title: string; sub?: string; more?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0 rounded-card border border-border bg-white shadow-card">
      <div className="flex min-h-[60px] items-center justify-between gap-3 pl-4 pr-2 pt-2 min-[760px]:pl-6 min-[760px]:pr-4 min-[760px]:pt-3">
        <h2 id={id} className="text-base font-semibold text-ink">
          {title}
          {sub && <span className="text-small font-normal text-body"> · {sub}</span>}
        </h2>
        {more}
      </div>
      <div className="px-4 pb-5 pt-1 min-[760px]:px-6">{children}</div>
    </section>
  );
}

export default function OrderDetailClient({ orderNumber }: { orderNumber: string }) {
  const routing = useBackofficeRouting();
  const { user } = useAuth();
  const canUpdate = holds(user, "orders.update");
  const canRefund = holds(user, "orders.refund");
  const canPlan = holds(user, "delivery.plan");
  const seesCustomers = holds(user, "customers.view");

  const [order, setOrder] = useState<StaffOrderDetail | null>(null);
  const [cutoff, setCutoff] = useState<number | null>(null);
  const [runs, setRuns] = useState<DeliveryRun[] | null>(null);
  const [runChoice, setRunChoice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState(false);
  const [message, setMessage] = useState("");
  const [dialog, setDialog] = useState<"cash" | "cancel" | "refund" | "refused" | "ship" | "van" | null>(null);

  const load = useCallback(async () => {
    try {
      setOrder(await getStaffOrder(orderNumber));
      setError("");
    } catch (caught) {
      setMissing(caught instanceof ApiError && caught.status === 404);
      setError(caught instanceof ApiError ? caught.message : "Could not load this order.");
    } finally {
      setLoading(false);
    }
  }, [orderNumber]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    if (!holds(user, "settings.view")) return;
    let current = true;
    getSettings()
      .then((settings) => current && setCutoff(minutesOf(settings.packing_cutoff)))
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [user]);

  const needsRuns = Boolean(order && !order.delivery && canPlan && PLANNABLE.has(order.status ?? ""));
  useEffect(() => {
    if (!needsRuns || runs !== null) return;
    let current = true;
    listRuns("PLANNED")
      .then((planned) => current && setRuns(planned))
      .catch(() => current && setRuns([]));
    return () => {
      current = false;
    };
  }, [needsRuns, runs]);

  async function act(work: () => Promise<unknown>, done: string) {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await work();
      setMessage(done);
      await load();
    } catch (caught) {
      // The server owns every rule here, so its refusal is the explanation.
      setError(caught instanceof ApiError ? caught.message : "That did not go through.");
    } finally {
      setBusy(false);
      setDialog(null);
    }
  }

  if (loading && !order) {
    return (
      <p role="status" className="py-16 text-center text-small text-body">
        Loading the order…
      </p>
    );
  }

  if (!order) {
    return (
      <div className="space-y-4">
        <BackLink href={routing.href("/orders")} />
        <h1 className="text-h3 font-semibold text-ink">
          {missing ? "We couldn't find that order" : "This order could not be loaded"}
        </h1>
        {missing ? (
          <p className="text-small text-body">
            There is no order {orderNumber}. Check the number, or search for it on the Orders screen.
          </p>
        ) : (
          <p role="alert" className="rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
            {error}
          </p>
        )}
      </div>
    );
  }

  const listLike = {
    status: order.status ?? "PENDING",
    payment_method: order.payment_method ?? "PAYSTACK",
    payment_status: order.payment_status ?? "UNPAID",
    // As the list derives it (SA-8a.5): unpaid by Paystack, latest attempt failed.
    payment_failed:
      order.payment_method === "PAYSTACK" &&
      order.payment_status === "UNPAID" &&
      [...order.payments].sort((a, b) => b.created_at.localeCompare(a.created_at))[0]?.status === "FAILED",
  };
  const stage = stageOf(listLike);
  const next = nextStep(listLike);
  const address = order.shipping_address ?? {};
  const name = order.customer?.full_name || address.recipient_name || order.email;
  const cashOwed = owesCash(listLike);
  const cashOnDelivery = order.payment_method === "COD";
  const step = stepOf(listLike.status);
  const eventAt = (status: string) => order.status_events.find((event) => event.to_status === status)?.created_at;

  const stepNotes: (string | null)[] = [
    timeOf(order.placed_at),
    eventAt("CONFIRMED") ? timeOf(eventAt("CONFIRMED")!) : step === 1 ? (cashOnDelivery ? "Waiting on you" : "Waiting for payment") : null,
    eventAt("PACKED")
      ? timeOf(eventAt("PACKED")!)
      : step === 2 && cutoff !== null
        ? `By ${clock(cutoff)}`
        : null,
    eventAt("SHIPPED")
      ? timeOf(eventAt("SHIPPED")!)
      : order.delivery
        ? `${order.delivery.run_name || "On a run"}${minutesOf(order.delivery.departs_at) !== null ? ` · ${clock(minutesOf(order.delivery.departs_at)!)}` : ""}`
        : null,
    order.delivery?.delivered_at ? timeOf(order.delivery.delivered_at) : eventAt("DELIVERED") ? timeOf(eventAt("DELIVERED")!) : null,
  ];

  const actions = (
    <>
      {canUpdate && cancellable(listLike) && (
        <Button variant="danger-outline" size="sm" disabled={busy} onClick={() => setDialog("cancel")}>
          Cancel order
        </Button>
      )}
      {canRefund && REFUNDABLE.has(listLike.payment_status) && (
        <Button variant="danger-outline" size="sm" disabled={busy} onClick={() => setDialog("refund")}>
          Refund…
        </Button>
      )}
      {canUpdate && cashOwed && listLike.status === "SHIPPED" && (
        <Button variant="danger-outline" size="sm" disabled={busy} onClick={() => setDialog("refused")}>
          Refused at the door…
        </Button>
      )}
      {canUpdate && cashOwed && (
        <Button variant="secondary" size="sm" disabled={busy} onClick={() => setDialog("cash")}>
          Record cash…
        </Button>
      )}
      {canUpdate && listLike.status === "PACKED" && (
        <>
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => setDialog("ship")}>
            Ship by courier…
          </Button>
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => setDialog("van")}>
            <Truck aria-hidden className="h-4 w-4" /> Send on our van…
          </Button>
        </>
      )}
      {canUpdate && next && (
        <Button
          size="sm"
          loading={busy}
          onClick={() =>
            void act(
              () => setOrderStatus(order.order_number, next.status),
              // In the badge's words: PROCESSING shows as "To pack" (P8-F-12).
              next.status === "PROCESSING"
                ? `${order.order_number} is being packed.`
                : `${order.order_number} is now ${statusLabel(next.status).toLowerCase()}.`,
            )
          }
        >
          {next.label}
        </Button>
      )}
    </>
  );

  return (
    <div className="space-y-6">
      <BackLink href={routing.href("/orders")} />

      <header className="flex flex-col gap-4 min-[1180px]:flex-row min-[1180px]:items-end min-[1180px]:justify-between">
        <div className="min-w-0">
          <h1 className="text-h3 font-semibold text-ink">{name}&rsquo;s order</h1>
          <p className="mt-2 text-base leading-relaxed text-body">
            <TonePill tone={stage.tone} className="mr-2 align-[2px]">
              {stage.label}
            </TonePill>
            <span className="font-code text-ink">{order.order_number}</span> · placed {when(order.placed_at)} ·{" "}
            {cashOnDelivery
              ? "cash on delivery"
              : `${methodLabel(listLike.payment_method)}, ${statusLabel(listLike.payment_status).toLowerCase()}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </header>

      {error && (
        <p role="alert" className="rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="rounded-input bg-tone-success-bg px-4 py-3 text-small text-tone-success">
          {message}
        </p>
      )}

      <section aria-label="Progress" className="rounded-card border border-border bg-white px-4 py-4 shadow-card min-[760px]:px-6">
        {step === null ? (
          <p className="text-small text-body">
            This order was {statusLabel(listLike.status).toLowerCase()}
            {eventAt(listLike.status) ? ` at ${when(eventAt(listLike.status)!)}` : ""}. It will not move again.
          </p>
        ) : (
          <ol className="grid grid-cols-5 gap-2">
            {STEPS.map((label, index) => {
              const done = index < step || index === 0 || step === 5;
              const current = index === step && step < 5;
              return (
                <li
                  key={label}
                  aria-current={current ? "step" : undefined}
                  className="flex min-w-0 flex-col items-center gap-1 text-center text-caption font-semibold min-[760px]:text-small"
                >
                  <span
                    className={cn(
                      "grid h-8 w-8 place-items-center rounded-pill border-2 text-caption",
                      done
                        ? "border-action bg-action text-white"
                        : current
                          ? "border-action bg-white text-action"
                          : "border-border bg-white text-body",
                    )}
                  >
                    {done ? <Check aria-hidden className="h-4 w-4" /> : index + 1}
                  </span>
                  <span className={done || current ? "text-ink" : "text-body"}>{label}</span>
                  {stepNotes[index] && (
                    <small className="hidden truncate text-caption font-normal text-body min-[760px]:block">{stepNotes[index]}</small>
                  )}
                  <span className="sr-only">{done ? ", done" : current ? ", now" : ", to come"}</span>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <div className="grid items-start gap-5 min-[1180px]:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Panel id="o-items" title="Items" sub={`${order.items.length} ${order.items.length === 1 ? "product" : "products"}`}>
            <ul>
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 border-t border-border py-3 first:border-t-0">
                  {item.image_snapshot ? (
                    // eslint-disable-next-line @next/next/no-img-element -- the photo as it was when ordered, from the API
                    <img src={item.image_snapshot} alt="" className="h-12 w-12 shrink-0 rounded-input bg-wash object-cover" />
                  ) : (
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-input border border-dashed border-wash-edge text-label">
                      <ImageIcon aria-hidden className="h-5 w-5" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-small font-semibold text-ink">{item.product_name_snapshot}</span>
                    <span className="block truncate text-caption text-body">
                      {priceEach(item.unit_price, item.unit_snapshot)}
                    </span>
                  </span>
                  <span className="text-small tabular-nums text-body">× {item.quantity}</span>
                  <span className="w-24 text-right text-small font-semibold">
                    <Price amount={item.line_total} size="sm" />
                  </span>
                </li>
              ))}
            </ul>
            <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 border-t border-border pt-3 text-small">
              <dt className="text-body">Products</dt>
              <dd className="text-right tabular-nums">{formatPrice(order.subtotal)}</dd>
              <dt className="text-body">Delivery{address.city ? ` to ${address.city}` : ""}</dt>
              <dd className="text-right tabular-nums">{formatPrice(order.shipping_total)}</dd>
              {Number(order.discount_total ?? 0) > 0 && (
                <>
                  <dt className="text-body">Discount</dt>
                  <dd className="text-right tabular-nums">−{formatPrice(order.discount_total!)}</dd>
                </>
              )}
              {Number(order.tax_total) > 0 && (
                <>
                  <dt className="text-body">Tax</dt>
                  <dd className="text-right tabular-nums">{formatPrice(order.tax_total)}</dd>
                </>
              )}
              <dt className="border-t border-border pt-2 font-semibold text-ink">
                {cashOnDelivery && listLike.payment_status === "UNPAID" && !["CANCELLED", "REFUNDED"].includes(listLike.status)
                  ? "To collect in cash"
                  : "Total"}
              </dt>
              <dd className="border-t border-border pt-2 text-right font-semibold tabular-nums text-ink">
                {formatPrice(order.grand_total)}
              </dd>
            </dl>
            {order.customer_notes?.trim() && (
              <div className="mt-4 rounded-input bg-wash px-4 py-3 text-small text-ink">
                <b className="font-semibold">Note from {name.split(" ")[0]}</b>
                <p className="mt-1 whitespace-pre-line text-body">{order.customer_notes}</p>
              </div>
            )}
          </Panel>

          <Panel id="o-history" title="History">
            <History order={order} />
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel
            id="o-customer"
            title="Customer"
            more={
              seesCustomers && order.customer ? (
                <Link
                  href={routing.href(`/users?search=${encodeURIComponent(order.email)}`)}
                  className="inline-flex min-h-11 items-center rounded-pill px-2 text-small font-semibold text-label hover:bg-wash"
                >
                  Profile
                </Link>
              ) : undefined
            }
          >
            <div className="flex items-center gap-3">
              <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-pill bg-wheat text-base font-bold text-dark2">
                {initials(name)}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-base font-semibold text-ink">{name}</span>
                <span className="block text-caption text-body">
                  {order.customer
                    ? `Customer since ${new Date(order.customer.customer_since).toLocaleDateString("en-GB", { month: "long", year: "numeric" })} · ${order.customer.earlier_orders} earlier ${order.customer.earlier_orders === 1 ? "order" : "orders"}`
                    : seesCustomers
                      ? "Ordered as a guest"
                      : ""}
                </span>
              </span>
            </div>
            <Contact address={address} email={order.email} name={name} />
            {canUpdate && !UNCONFIRMED.has(listLike.status) && (
              <Button
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() =>
                  void act(
                    () => resendConfirmation(order.order_number),
                    `The confirmation is on its way to ${order.email}.`,
                  )
                }
              >
                Send the confirmation again
              </Button>
            )}
          </Panel>

          <Panel id="o-delivery" title="Delivery">
            <DeliveryPanel
              order={order}
              canPlan={canPlan}
              runs={runs}
              runChoice={runChoice}
              setRunChoice={setRunChoice}
              busy={busy}
              cutoff={cutoff}
              onAdd={() =>
                void act(() => addStop(runChoice, order.order_number), `${order.order_number} is on the run.`)
              }
            />
          </Panel>
        </div>
      </div>

      <ConfirmDialog
        open={dialog === "cash"}
        title="Record cash received?"
        description={`Record ${formatPrice(order.grand_total)} in cash for ${order.order_number}? The order becomes paid and its stock is taken. Only do this once the cash is in hand.`}
        confirmLabel={`Record ${formatPrice(order.grand_total)}`}
        busy={busy}
        onConfirm={() =>
          void act(
            () => recordCash(order.order_number, order.grand_total),
            `${order.order_number} is paid: ${formatPrice(order.grand_total)} cash recorded.`,
          )
        }
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === "cancel"}
        title="Cancel this order?"
        description={`${order.order_number} will be cancelled and its stock released. The customer is told. This cannot be undone.`}
        confirmLabel="Cancel order"
        cancelLabel="Keep it"
        destructive
        busy={busy}
        onConfirm={() => void act(() => setOrderStatus(order.order_number, "CANCELLED"), `${order.order_number} is cancelled.`)}
        onCancel={() => setDialog(null)}
      />
      {(dialog === "ship" || dialog === "van") && (
        <ShipmentDialog
          order={order}
          ownVan={dialog === "van"}
          onCancel={() => setDialog(null)}
          onDone={(text) => {
            setDialog(null);
            setMessage(text);
            void load();
          }}
        />
      )}
      {dialog === "refused" && (
        <RefusedDeliveryDialog
          orderNumber={order.order_number}
          onCancel={() => setDialog(null)}
          onDone={(text) => {
            setDialog(null);
            setMessage(text);
            void load();
          }}
        />
      )}
      {dialog === "refund" && (
        <RefundDialog
          order={order}
          onCancel={() => setDialog(null)}
          onDone={(text) => {
            setDialog(null);
            setMessage(text);
            void load();
          }}
        />
      )}
    </div>
  );
}

function BackLink({ href }: { href: string }) {
  return (
    <Link href={href} className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-pill px-2 text-small font-semibold text-label hover:bg-wash">
      <ChevronLeft aria-hidden className="h-4 w-4" />
      <span>Orders</span>
    </Link>
  );
}

function Contact({ address, email, name }: { address: NonNullable<StaffOrderDetail["shipping_address"]>; email: string; name: string }) {
  const [copied, setCopied] = useState(false);
  const first = name.split(" ")[0];
  const line = [address.street, address.city, address.state].filter(Boolean).join(", ");
  const whatsapp = whatsappHref(address.phone);
  const tel = telHref(address.phone);
  return (
    <ul className="mt-4 divide-y divide-border border-t border-border text-small">
      {address.phone && tel && (
        <li className="flex items-center gap-2 py-2">
          <span className="min-w-0 flex-1 truncate text-ink">{address.phone}</span>
          <IconButton icon={Phone} label={`Call ${first}`} href={tel} className="rounded-pill border border-border" />
          {whatsapp && (
            <IconButton icon={MessageCircle} label={`Message ${first} on WhatsApp`} href={whatsapp} newTab className="rounded-pill border border-border" />
          )}
        </li>
      )}
      {line && (
        <li className="flex items-center gap-2 py-2">
          <span className="min-w-0 flex-1 text-ink">{line}</span>
          <IconButton
            icon={copied ? Check : Copy}
            label={copied ? "Address copied" : "Copy address"}
            onClick={() => {
              void navigator.clipboard?.writeText(line).then(() => setCopied(true));
            }}
            className="rounded-pill border border-border"
          />
        </li>
      )}
      <li className="py-2">
        <a href={`mailto:${email}`} className="inline-flex min-h-11 items-center text-ink hover:underline">
          {email}
        </a>
      </li>
    </ul>
  );
}

function DeliveryPanel({
  order,
  canPlan,
  runs,
  runChoice,
  setRunChoice,
  busy,
  cutoff,
  onAdd,
}: {
  order: StaffOrderDetail;
  canPlan: boolean;
  runs: DeliveryRun[] | null;
  runChoice: string;
  setRunChoice: (value: string) => void;
  busy: boolean;
  cutoff: number | null;
  onAdd: () => void;
}) {
  const delivery = order.delivery;
  const shipment = order.shipments[0];

  if (delivery) {
    const leaves = minutesOf(delivery.departs_at);
    const scheduled = new Date(delivery.scheduled_for).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
    const sameDay = isoDay(new Date()) === delivery.scheduled_for;
    return (
      <div className="space-y-3 text-small">
        <p className="font-semibold text-ink">
          {runTitle({ name: delivery.run_name, departs_at: delivery.departs_at })}
          <span className="font-normal text-body"> · stop {delivery.sequence + 1}</span>
        </p>
        <p className="text-body">
          {sameDay ? "Today" : scheduled}
          {leaves !== null ? `, leaves ${clock(leaves)}` : ", no departure time set"} ·{" "}
          {delivery.driver_name ?? <span className="font-semibold text-tone-danger">no driver yet</span>}
        </p>
        {delivery.status === "DELIVERED" && delivery.delivered_at && (
          <p className="text-tone-success">Delivered at {timeOf(delivery.delivered_at)}.</p>
        )}
        {delivery.status === "FAILED" && <p className="text-tone-danger">The stop failed. It needs a new run.</p>}
        {sameDay && leaves !== null && cutoff !== null && leaves < cutoff && (
          <p className="text-tone-warning">The run leaves before the {clock(cutoff)} packing cut-off.</p>
        )}
        <p className="text-caption text-body">
          Moving an order to another run is not possible yet.
        </p>
        {sameDay && <NowLine leaves={leaves} cutoff={cutoff} />}
      </div>
    );
  }

  if (shipment?.driver_name) {
    return (
      <div className="space-y-1 text-small">
        <p className="font-semibold text-ink">On our own van: {shipment.driver_name}</p>
        <a href={telHref(shipment.driver_phone) ?? undefined} className="inline-flex min-h-11 items-center text-action hover:underline">
          {shipment.driver_phone}
        </a>
      </div>
    );
  }

  if (shipment) {
    return (
      <div className="space-y-1 text-small">
        <p className="font-semibold text-ink">By courier: {shipment.carrier}</p>
        <p className="text-body">
          Tracking{" "}
          {shipment.tracking_url ? (
            <a href={shipment.tracking_url} target="_blank" rel="noopener noreferrer" className="font-code text-action hover:underline">
              {shipment.tracking_number}
            </a>
          ) : (
            <span className="font-code">{shipment.tracking_number}</span>
          )}
        </p>
      </div>
    );
  }

  const status = order.status ?? "PENDING";
  if (!PLANNABLE.has(status)) {
    return (
      <p className="text-small text-body">
        {status === "PENDING" ? "Confirm the order before it can go on a run." : "Not on a run."}
      </p>
    );
  }
  if (!canPlan) return <p className="text-small text-body">Not on a run yet.</p>;
  if (runs?.length === 0) {
    return (
      <p className="text-small text-body">
        {status === "PACKED"
          ? "Send it on our van or with a courier, from the top of this page."
          : "Once it is packed, send it on our van or with a courier."}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <Field label="Run" id="order-run">
        <Select value={runChoice} onChange={(event) => setRunChoice(event.target.value)} className="text-small">
          <option value="">{runs === null ? "Loading runs…" : "Choose a run"}</option>
          {(runs ?? []).map((run) => {
            const leaves = minutesOf(run.departs_at);
            return (
              <option key={run.id} value={run.id}>
                {runTitle(run)} · {new Date(run.scheduled_for).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                {leaves !== null ? ` · ${clock(leaves)}` : ""}
                {run.driver_name ? ` · ${run.driver_name}` : " · no driver"}
              </option>
            );
          })}
        </Select>
      </Field>
      <Button size="sm" variant="secondary" disabled={!runChoice || busy} onClick={onAdd}>
        <Truck aria-hidden className="h-4 w-4" /> Put on this run
      </Button>
    </div>
  );
}

/** Today from 6am to 6pm with now, the cut-off and when the run leaves. */
function NowLine({ leaves, cutoff }: { leaves: number | null; cutoff: number | null }) {
  const now = minutesOfDate(new Date());
  const at = (minutes: number) => `${Math.min(100, Math.max(0, ((minutes - 360) / 720) * 100))}%`;
  const summary = [
    leaves !== null && `The run leaves at ${clock(leaves)}`,
    cutoff !== null && `the packing cut-off is ${clock(cutoff)}`,
    `it is ${clock(now)}`,
  ]
    .filter(Boolean)
    .join("; ");
  return (
    <div role="img" aria-label={`${summary}.`} className="pt-2">
      <div className="relative h-8 rounded-input bg-canvas">
        {leaves !== null && (
          <span
            className="absolute inset-y-1 w-1.5 -translate-x-1/2 rounded-pill bg-tone-info"
            style={{ left: at(leaves) }}
          />
        )}
        {cutoff !== null && (
          <span className="absolute -inset-y-1 w-0 border-l-2 border-dashed border-tone-warning" style={{ left: at(cutoff) }} />
        )}
        <span className="absolute -inset-y-1 w-0 border-l-2 border-ink" style={{ left: at(now) }} />
      </div>
      <div aria-hidden className="mt-1 flex justify-between text-caption text-body">
        <span>6am</span>
        <span>Now {clock(now)}</span>
        {cutoff !== null && <span className="text-tone-warning">Cut-off {clock(cutoff)}</span>}
        <span>6pm</span>
      </div>
    </div>
  );
}

function History({ order }: { order: StaffOrderDetail }) {
  type Entry = { at: string; title: string; detail: string; tone: "ok" | "bad" | "plain" };
  const entries: Entry[] = [
    { at: order.placed_at, title: "Order placed", detail: `On the website · ${when(order.placed_at)}`, tone: "ok" as const },
    ...order.status_events
      .filter((event) => event.from_status)
      .map((event): Entry => ({
        at: event.created_at,
        title: MOVED[event.to_status] ?? statusLabel(event.to_status),
        detail: [event.note, when(event.created_at)].filter(Boolean).join(" · "),
        tone: event.to_status === "CANCELLED" ? "bad" : "ok",
      })),
    ...order.payments.map((payment): Entry => ({
      at: payment.created_at,
      title: `${payment.provider === "COD" ? "Cash" : "Payment"} ${statusLabel(payment.status ?? "").toLowerCase()}: ${formatPrice(payment.amount)}`,
      detail: [payment.provider_reference, when(payment.created_at)].filter(Boolean).join(" · "),
      tone: payment.status === "FAILED" ? "bad" : payment.status === "PAID" ? "ok" : "plain",
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  return (
    <ol className="space-y-3">
      {entries.map((entry, index) => (
        <li key={`${entry.at}-${index}`} className="flex gap-3 text-small">
          <span
            aria-hidden
            className={cn(
              "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-pill",
              entry.tone === "ok" ? "bg-tone-success" : entry.tone === "bad" ? "bg-tone-danger" : "bg-tone-neutral",
            )}
          />
          <span className="min-w-0">
            <b className="block font-semibold text-ink">{entry.title}</b>
            <small className="block text-caption text-body">{entry.detail}</small>
          </span>
        </li>
      ))}
    </ol>
  );
}
