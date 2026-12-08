"use client";

/**
 * Order history (SH-10).
 *
 * The prototype injected three fabricated orders whenever a customer had none
 * — complete with a working UPS tracking link — so a brand-new customer's
 * first visit showed deliveries they never received (audit §3.6). This shows
 * what the server has, and an empty history reads as empty.
 *
 * Status tabs narrow the list on the server (`?status=`, SH-3); which statuses
 * each tab covers is in `status-tabs.ts`.
 *
 * Signed out, the page says so at once (D-29). It used to wait on a loading
 * flag that only an order request cleared, and a signed-out visitor never
 * makes one. Without the readable session cookie there is no session to wait
 * for either, so the session check is not waited on at all.
 */

import { useEffect, useState, useSyncExternalStore } from "react";
import { Loader2, Package, ShoppingCart } from "lucide-react";

import { Tabs, tabPanelProps } from "@/components/account/Tabs";
import { Button, Card, EmptyState, Price, SectionHeader, StatusPill } from "@/components/ui";
import { hasSessionHint } from "@/lib/api/client";
import { listOrders } from "@/lib/api/orders";
import type { OrderSummary } from "@/lib/api/types";
import { useAuth } from "@/lib/context/AuthContext";

import { ORDER_TABS, type OrderTab, type OrderTabId } from "./status-tabs";

const LOAD_ERROR = "We couldn't load your orders. Please try again.";
const TABS_ID = "order-status";

interface Loaded {
  tab: OrderTabId;
  orders: OrderSummary[];
  page: number;
  hasMore: boolean;
  error: string | null;
}

const subscribeNothing = () => () => {};

function tabFor(id: OrderTabId): OrderTab {
  return ORDER_TABS.find((tab) => tab.id === id)!;
}

export default function OrdersClient() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  // `true` on the server, so the first paint matches whatever the browser
  // decides; on the client it is read from the cookie at once.
  const mayHaveSession = useSyncExternalStore(subscribeNothing, hasSessionHint, () => true);
  const signedIn = !authLoading && isAuthenticated;
  const signedOut = !isAuthenticated && (!authLoading || !mayHaveSession);

  const [tab, setTab] = useState<OrderTabId>("all");
  // Results are tagged with the tab they belong to, so switching tabs shows
  // the spinner without a synchronous reset inside the effect.
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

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
  }, [signedIn, tab]);

  const current = loaded?.tab === tab ? loaded : null;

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
    <main className="min-h-screen bg-cream pb-section pt-28">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <SectionHeader as="h1" eyebrow="Your account" title="Order history" className="mb-8" />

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
              className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0"
            />

            <div {...tabPanelProps(TABS_ID, tab)}>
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
                    action={{ label: "Browse the shop", href: "/categories" }}
                  />
                ) : (
                  <EmptyState
                    icon={Package}
                    title={tabFor(tab).empty}
                    action={{ label: "View all orders", onClick: () => setTab("all") }}
                  />
                )
              ) : (
                <>
                  <ul className="space-y-4">
                    {current.orders.map((order) => (
                      <OrderRow key={order.id} order={order} />
                    ))}
                  </ul>
                  {current.error && (
                    <p role="alert" className="mt-4 text-small text-error">
                      {current.error}
                    </p>
                  )}
                  {current.hasMore && (
                    <div className="mt-8 flex justify-center">
                      <Button variant="secondary" onClick={() => void showMore()} loading={loadingMore}>
                        Show more orders
                      </Button>
                    </div>
                  )}
                </>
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
      <Loader2 className="h-6 w-6 animate-spin text-body" aria-hidden />
      <span className="sr-only">Loading your orders</span>
    </div>
  );
}

function OrderRow({ order }: { order: OrderSummary }) {
  return (
    <Card as="li" href={`/orders/${order.order_number}`} className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-code text-base font-semibold text-ink">{order.order_number}</p>
          <p className="mt-1 text-small text-body">
            {new Date(order.placed_at).toLocaleDateString("en-NG", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}{" "}
            · {order.item_count} {order.item_count === 1 ? "item" : "items"}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <StatusPill kind="order" status={order.status} />
          <Price amount={order.grand_total} size="lg" />
        </div>
      </div>
    </Card>
  );
}
