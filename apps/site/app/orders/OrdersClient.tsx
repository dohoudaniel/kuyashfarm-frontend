"use client";

/**
 * Orders (SH-10), in the customer area (owner, 16 December 2026; design
 * "Orders").
 *
 * What the server has, and an empty history reads as empty: the prototype
 * once filled it with fabricated orders (audit §3.6). Status tabs narrow the
 * list on the server (`?status=`, SH-3; `status-tabs.ts`).
 *
 * Each row says what was ordered, its number and how it is paid, its stage in
 * the customer's words, and the total. On a wide screen a row opens the order
 * beside the list (the design's two panes); on a phone, or with a modifier
 * key, it is an ordinary link to the order's page.
 *
 * Signed out, the page says so at once (D-29), without waiting on a session
 * check when there is no session cookie to restore.
 */

import { useContext, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Loader2, Package, ShoppingCart } from "lucide-react";

import { Tabs, tabPanelProps } from "@kuyash/ui/Tabs";
import { Button, EmptyState, PILL_CLASSES, TONE_CLASSES, cx } from "@kuyash/ui";
import { formatPrice } from "@kuyash/ui/utils";
import { hasSessionHint } from "@kuyash/api/client";
import { getOrder, listOrders } from "@kuyash/api/orders";
import type { Order, OrderSummary } from "@kuyash/api/types";
import { useAuth } from "@kuyash/auth/AuthContext";

import { InShell } from "@/components/account/AccountContext";
import { OrderView, orderStage } from "@/components/account/OrderView";
import { paymentShort } from "@/components/account/payment";

import { ORDER_TABS, type OrderTab, type OrderTabId } from "./status-tabs";

const LOAD_ERROR = "We couldn't load your orders. Please try again.";
const TABS_ID = "order-status";
/** Where the sidebar replaces the tab bar, and the list gains a panel. */
const WIDE = "(min-width: 1024px)";

interface Loaded {
  tab: OrderTabId;
  orders: OrderSummary[];
  page: number;
  hasMore: boolean;
  error: string | null;
}

const subscribeNothing = () => () => {};

function subscribeWide(onChange: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const query = window.matchMedia(WIDE);
  query.addEventListener?.("change", onChange);
  return () => query.removeEventListener?.("change", onChange);
}

function isWide(): boolean {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.(WIDE).matches);
}

function tabFor(id: OrderTabId): OrderTab {
  return ORDER_TABS.find((tab) => tab.id === id)!;
}

/** "Brown rice and 2 more", or "2 items" before the API names them. */
export function whatWasOrdered(order: OrderSummary): string {
  if (order.lead_item) {
    const others = (order.line_count ?? 1) - 1;
    return others > 0 ? `${order.lead_item} and ${others} more` : order.lead_item;
  }
  return `${order.item_count} ${order.item_count === 1 ? "item" : "items"}`;
}

export default function OrdersClient() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const inShell = useContext(InShell);
  // `true` on the server, so the first paint matches whatever the browser
  // decides; on the client it is read from the cookie at once.
  const mayHaveSession = useSyncExternalStore(subscribeNothing, hasSessionHint, () => true);
  const wide = useSyncExternalStore(subscribeWide, isWide, () => false);
  const signedIn = !authLoading && isAuthenticated;
  const signedOut = !isAuthenticated && (!authLoading || !mayHaveSession);

  const [tab, setTab] = useState<OrderTabId>("all");
  // Results are tagged with the tab they belong to, so switching tabs shows
  // the spinner without a synchronous reset inside the effect.
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [asked, setAsked] = useState(0);

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    listOrders(1, tabFor(tab).statuses)
      .then((page) => {
        if (!cancelled) setLoaded({ tab, orders: page.results, page: 1, hasMore: Boolean(page.next), error: null });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ tab, orders: [], page: 1, hasMore: false, error: LOAD_ERROR });
      });
    return () => {
      cancelled = true;
    };
  }, [signedIn, tab, asked]);

  const current = loaded?.tab === tab ? loaded : null;
  // The panel shows the picked order while it is in this list, else the first.
  const shown =
    current?.orders.find((order) => order.order_number === picked)?.order_number ?? current?.orders[0]?.order_number;

  async function showMore() {
    if (!current) return;
    setLoadingMore(true);
    try {
      const page = await listOrders(current.page + 1, tabFor(current.tab).statuses);
      setLoaded((was) =>
        was && was.tab === current.tab
          ? { ...was, orders: [...was.orders, ...page.results], page: current.page + 1, hasMore: Boolean(page.next) }
          : was,
      );
    } catch {
      setLoaded((was) => (was && was.tab === current.tab ? { ...was, error: LOAD_ERROR } : was));
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <main className={cx("min-h-screen", !inShell && "bg-cream pt-28 pb-section")}>
      <div className="flex flex-col gap-5 px-4 pt-6 pb-12 sm:px-6 lg:px-8 lg:pt-8">
        <div>
          <h1 className="font-serif text-h2 font-bold text-ink">Orders</h1>
          {!signedOut && (
            <p className="mt-2 text-base text-body">Pick an order to see where it is and what is in it.</p>
          )}
        </div>

        {signedOut ? (
          <EmptyState
            icon={Package}
            title="Sign in to see your orders."
            description="Orders you place while signed in are kept here, with their progress and receipts."
            action={{ label: "Sign in", href: "/login?next=/orders" }}
          />
        ) : !signedIn ? (
          <Spinner />
        ) : (
          <>
            <Tabs
              items={ORDER_TABS}
              value={tab}
              onChange={setTab}
              idPrefix={TABS_ID}
              label="Filter orders by status"
              className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
            />

            <div {...tabPanelProps(TABS_ID, tab)} className="outline-none">
              {!current ? (
                <Spinner />
              ) : current.error && current.orders.length === 0 ? (
                <p role="alert" className="rounded-card border border-error-border bg-tone-danger-bg p-4 text-tone-danger">
                  {current.error}
                </p>
              ) : current.orders.length === 0 ? (
                tab === "all" ? (
                  <EmptyState
                    icon={ShoppingCart}
                    title={tabFor("all").empty}
                    description="Everything you order while signed in will be listed here."
                    action={{ label: "Browse the shop", href: "/shop" }}
                  />
                ) : (
                  <EmptyState
                    icon={Package}
                    title={tabFor(tab).empty}
                    action={{ label: "View all orders", onClick: () => setTab("all") }}
                  />
                )
              ) : (
                <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
                  <div className="flex min-w-0 flex-1 flex-col gap-4">
                    <ul
                      aria-label="Your orders"
                      className="divide-y divide-border overflow-hidden rounded-card border border-border bg-white"
                    >
                      {current.orders.map((order) => (
                        <OrderRow
                          key={order.id}
                          order={order}
                          current={wide && order.order_number === shown}
                          onOpen={(event) => {
                            // A plain click on a wide screen opens it beside the
                            // list; anything else follows the link.
                            if (!isWide() || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
                            event.preventDefault();
                            setPicked(order.order_number);
                          }}
                        />
                      ))}
                    </ul>
                    {current.error && (
                      <p role="alert" className="text-small text-error">
                        {current.error}
                      </p>
                    )}
                    {current.hasMore && (
                      <div className="flex justify-center">
                        <Button variant="secondary" onClick={() => void showMore()} loading={loadingMore}>
                          Show more orders
                        </Button>
                      </div>
                    )}
                  </div>
                  {wide && shown && (
                    <div className="min-w-0 lg:sticky lg:top-24 lg:w-[26rem] lg:shrink-0 xl:w-[30rem]">
                      <OrderPanel
                        key={shown}
                        orderNumber={shown}
                        onChanged={() => setAsked((n) => n + 1)}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function Spinner() {
  return (
    <div role="status" className="flex justify-center py-16">
      <Loader2 className="h-6 w-6 animate-spin text-body motion-reduce:animate-none" aria-hidden />
      <span className="sr-only">Loading your orders</span>
    </div>
  );
}

function OrderRow({
  order,
  current,
  onOpen,
}: {
  order: OrderSummary;
  current: boolean;
  onOpen: (event: React.MouseEvent<HTMLAnchorElement>) => void;
}) {
  const stage = orderStage(order);
  const pay = paymentShort(order);
  const unfinished = pay === "payment not finished";

  return (
    <li>
      <Link
        href={`/orders/${order.order_number}`}
        onClick={onOpen}
        aria-current={current ? "true" : undefined}
        className={cx(
          "flex min-h-16 items-center gap-3 border-l-[3px] px-4 py-3.5 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-action sm:px-5",
          current ? "border-action bg-brand-bg" : "border-transparent hover:bg-canvas",
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-base font-semibold text-ink">{whatWasOrdered(order)}</span>
          <span className={cx("text-small", unfinished ? "text-tone-warning" : "text-body")}>
            <span className="font-code">{order.order_number}</span>, {pay}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3">
          <span className={cx(PILL_CLASSES, TONE_CLASSES[stage.tone])}>{stage.label}</span>
          <span className="text-small font-semibold text-ink sm:w-24 sm:text-right">{formatPrice(order.grand_total)}</span>
        </span>
      </Link>
    </li>
  );
}

/** The picked order, beside the list on a wide screen. */
function OrderPanel({ orderNumber, onChanged }: { orderNumber: string; onChanged: () => void }) {
  const [order, setOrder] = useState<Order | null | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getOrder(orderNumber).then(
      (found) => !cancelled && setOrder(found),
      () => !cancelled && setOrder(null),
    );
    return () => {
      cancelled = true;
    };
  }, [orderNumber, attempt]);

  async function reload() {
    setOrder(await getOrder(orderNumber));
    onChanged();
  }

  if (order === undefined) {
    return (
      <div role="status" className="flex min-h-48 items-center justify-center rounded-card border border-border bg-white">
        <Loader2 className="h-5 w-5 animate-spin text-body motion-reduce:animate-none" aria-hidden />
        <span className="sr-only">Loading order {orderNumber}</span>
      </div>
    );
  }
  if (order === null) {
    return (
      <div role="alert" className="rounded-card border border-border bg-white p-6">
        <p className="text-base font-semibold text-ink">We could not load {orderNumber}.</p>
        <Button variant="secondary" size="sm" className="mt-4" onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </Button>
      </div>
    );
  }
  return <OrderView order={order} reload={reload} signedIn mode="panel" />;
}
