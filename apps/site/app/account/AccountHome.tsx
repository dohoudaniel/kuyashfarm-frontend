"use client";

/**
 * Home in the customer area (owner, 16 December 2026; design "Home (where a
 * customer lands after signing in)"). Signing in lands here, not on the
 * public home page.
 *
 * Every part is the customer's own data, each loaded on its own so a slow or
 * failed request empties one card, not the page. Nothing is invented: an
 * empty part says so and offers the next step.
 */

import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Clock, Loader2, Plus } from "lucide-react";

import { Button, PILL_CLASSES, TONE_CLASSES, cx } from "@kuyash/ui";
import { formatPrice } from "@kuyash/ui/utils";
import { hasSessionHint } from "@kuyash/api/client";
import { listOrders, reorder } from "@kuyash/api/orders";
import { myRegistrations, type Registration } from "@kuyash/api/academy";
import { listWishlist, type WishlistItem } from "@kuyash/api/wishlist";
import { listAddresses } from "@kuyash/api/auth";
import type { Address, OrderSummary } from "@kuyash/api/types";
import { useAuth } from "@kuyash/auth/AuthContext";
import { useCartStore } from "@kuyash/site-kit/store/useCartStore";

import { useAccountArea } from "@/components/account/AccountContext";
import { ON_THE_WAY, customerStage, stepsDone } from "@/components/account/stages";
import { useCartDrawer } from "@/lib/store/useCartDrawer";

const subscribeNothing = () => () => {};

/** Loaded, still loading (undefined), or failed (null). */
type Load<T> = T | undefined | null;

function useLoad<T>(enabled: boolean, fetcher: () => Promise<T>): Load<T> {
  const [value, setValue] = useState<Load<T>>(undefined);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetcher().then(
      (result) => !cancelled && setValue(result),
      () => !cancelled && setValue(null),
    );
    return () => {
      cancelled = true;
    };
    // The fetchers are module functions wrapped once; `enabled` is the trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
  return value;
}

function partOfDay(): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Lagos" }).format(new Date()),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function day(iso: string): string {
  return new Date(iso).toLocaleDateString("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  });
}

const CARD = "rounded-card border border-border bg-white p-6";
const NUMBER_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

export function AccountHome() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const mayHaveSession = useSyncExternalStore(subscribeNothing, hasSessionHint, () => true);
  const signedIn = isAuthenticated;
  const signedOut = !isAuthenticated && (!isLoading || !mayHaveSession);
  // The server cannot know the visitor's hour; it says hello without one.
  const greeting = useSyncExternalStore(subscribeNothing, partOfDay, () => "Welcome back");

  const onTheWay = useLoad(signedIn, () => listOrders(1, ON_THE_WAY).then((page) => page.results));
  const delivered = useLoad(signedIn, () => listOrders(1, ["DELIVERED"]).then((page) => page.results[0] ?? null));
  const classes = useLoad(signedIn, myRegistrations);
  const saved = useLoad(signedIn, listWishlist);
  const addresses = useLoad(signedIn, () => listAddresses().then((page) => page.results));
  const { waiting } = useAccountArea();

  if (signedOut) {
    return (
      <main className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="font-serif text-h2 font-bold text-ink">Sign in to see your account</h1>
        <p className="mt-3 text-base text-body">Your orders, saved products and classes are here once you sign in.</p>
        <Button href="/login?next=%2Faccount" className="mt-6">
          Sign in
        </Button>
      </main>
    );
  }

  const firstName = (user?.full_name ?? "").trim().split(/\s+/)[0] ?? "";
  const nextClass = upcoming(classes);

  return (
    <main className="mx-auto flex w-full max-w-280 flex-col gap-7 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-h2 font-bold text-ink">
            {firstName ? `${greeting}, ${firstName}` : greeting}
          </h1>
          <p className="mt-2 text-base text-body">{summaryLine(onTheWay, nextClass)}</p>
        </div>
        <Button href="/shop" className="max-sm:w-full">
          Browse the shop
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Button>
      </section>

      {waiting && waiting.length > 0 && <WaitingForPayment orders={waiting} />}

      <QuickActions lastDelivered={delivered} accountType={user?.account_type} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <OnTheWay orders={onTheWay} />
        <div className="flex min-w-0 flex-col gap-6">
          <NextClass registrations={classes} next={nextClass} />
          <DeliveringTo addresses={addresses} />
        </div>
      </div>

      <SavedForLater items={saved} />
    </main>
  );
}

function upcoming(registrations: Load<Registration[]>): Registration | null {
  if (!registrations) return null;
  const now = Date.now();
  return (
    registrations
      .filter((r) => (r.status === "CONFIRMED" || r.status === "PENDING_PAYMENT") && Date.parse(r.scheduled_date) >= now)
      .sort((a, b) => Date.parse(a.scheduled_date) - Date.parse(b.scheduled_date))[0] ?? null
  );
}

function summaryLine(onTheWay: Load<OrderSummary[]>, next: Registration | null): string {
  const parts: string[] = [];
  if (onTheWay && onTheWay.length > 0) {
    const n = onTheWay.length;
    // Confirmed and packed orders are not on the road yet, so the line says
    // both.
    parts.push(
      n === 1
        ? "One order is being prepared or on its way."
        : `${NUMBER_WORDS[n] ?? n} orders are being prepared or on their way.`,
    );
  }
  if (next) {
    parts.push(
      `Your next class is on ${new Date(next.scheduled_date).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" })}.`,
    );
  }
  return parts.length ? parts.join(" ") : "Here is everything in your account.";
}

function WaitingForPayment({ orders }: { orders: OrderSummary[] }) {
  const count = orders.length;
  const heading = `${NUMBER_WORDS[count] ?? count} ${count === 1 ? "order is" : "orders are"} waiting for payment`;
  const numbers = orders.map((order) => order.order_number);
  const listed =
    numbers.length <= 2 ? numbers.join(" and ") : `${numbers.slice(0, -1).join(", ")} and ${numbers[numbers.length - 1]}`;
  return (
    <section
      aria-labelledby="waiting-heading"
      className="flex flex-wrap items-center gap-4 rounded-card bg-tone-warning-bg px-5 py-4.5"
    >
      <Clock className="h-6 w-6 shrink-0 text-tone-warning" aria-hidden />
      <div className="min-w-60 flex-1">
        <h2 id="waiting-heading" className="text-base font-bold text-ink">
          {heading}
        </h2>
        <p className="mt-1 text-small text-body">
          Your online payment for <span className="font-code">{listed}</span> did not finish, so nothing was taken.
          Pay to confirm {count === 1 ? "it" : "them"}.
        </p>
      </div>
      <Button href={count === 1 ? `/orders/${numbers[0]}` : "/orders"} size="sm" className="max-sm:w-full">
        Finish paying
      </Button>
    </section>
  );
}

function QuickActions({ lastDelivered, accountType }: { lastDelivered: Load<OrderSummary | null>; accountType?: string }) {
  const loadCart = useCartStore((state) => state.load);
  const openCart = useCartDrawer((state) => state.open);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function orderAgain(order: OrderSummary) {
    setBusy(true);
    setProblem("");
    try {
      await reorder(order.order_number);
      await loadCart();
      openCart();
    } catch {
      setProblem("We couldn't add that order to your cart. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const tile =
    "flex min-h-20 flex-col justify-center gap-1 rounded-card border p-4.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action";

  return (
    <section aria-label="Quick actions">
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {lastDelivered && (
          <li>
            <button
              type="button"
              onClick={() => void orderAgain(lastDelivered)}
              disabled={busy}
              className={cx(tile, "w-full border-border bg-white hover:border-brand-border disabled:opacity-60")}
            >
              <span className="flex items-center gap-2 text-small font-semibold text-ink">
                Order again
                {busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />}
              </span>
              <span className="text-caption text-body">
                <span className="font-code">{lastDelivered.order_number}</span>, {formatPrice(lastDelivered.grand_total)}
              </span>
            </button>
          </li>
        )}
        <li>
          <Link href="/shop" className={cx(tile, "h-full border-border bg-white hover:border-brand-border")}>
            <span className="text-small font-semibold text-ink">Browse categories</span>
            <span className="text-caption text-body">Vegetables, fruit, poultry, fish</span>
          </Link>
        </li>
        <li>
          <Link href="/academy" className={cx(tile, "h-full border-border bg-white hover:border-brand-border")}>
            <span className="text-small font-semibold text-ink">Book a class</span>
            <span className="text-caption text-body">Hands-on days at the farm</span>
          </Link>
        </li>
        {(!accountType || accountType === "RETAIL") && (
          <li>
            <Link href="/become-wholesaler" className={cx(tile, "h-full border-brand-border bg-brand-bg hover:border-action")}>
              <span className="text-small font-semibold text-ink">Get wholesale prices</span>
              <span className="text-caption text-body">Buying for a shop or kitchen</span>
            </Link>
          </li>
        )}
      </ul>
      {problem && (
        <p role="alert" className="mt-3 text-small text-tone-danger">
          {problem}
        </p>
      )}
    </section>
  );
}

function OnTheWay({ orders }: { orders: Load<OrderSummary[]> }) {
  return (
    <section aria-labelledby="on-the-way-heading" className={cx(CARD, "min-w-0")}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="on-the-way-heading" className="font-serif text-h4 font-bold text-ink">
          On the way
        </h2>
        <Link href="/orders" className="inline-flex min-h-11 min-w-11 items-center text-small font-semibold text-label hover:underline">
          All orders
        </Link>
      </div>
      {orders === undefined && <Loading />}
      {orders === null && <p className="mt-4 text-small text-body">We could not load your orders. Open Orders to try again.</p>}
      {orders && orders.length === 0 && (
        <p className="mt-4 text-small text-body">Nothing on the way right now. Your next order shows here.</p>
      )}
      {orders && orders.length > 0 && (
        <ul className="mt-2">
          {orders.slice(0, 4).map((order) => {
            const stage = customerStage(order.status);
            const done = stepsDone(order.status);
            const cash = order.payment_method === "COD" && order.payment_status === "UNPAID";
            return (
              <li key={order.order_number} className="border-b border-border last:border-b-0">
                <Link
                  href={`/orders/${order.order_number}`}
                  className="flex flex-col gap-3 rounded-input py-4 focus-visible:outline-2 focus-visible:outline-action"
                >
                  <span className="flex flex-wrap items-center gap-3">
                    <span className="font-code text-small font-semibold text-ink">{order.order_number}</span>
                    <span className={cx(PILL_CLASSES, TONE_CLASSES[stage.tone])}>{stage.label}</span>
                    <span className="flex-1" />
                    <span className="text-base font-bold text-ink">{formatPrice(order.grand_total)}</span>
                  </span>
                  <span aria-hidden className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((step) => (
                      <span key={step} className={cx("h-1.5 rounded-pill", step <= done ? "bg-primary" : "bg-border")} />
                    ))}
                  </span>
                  <span className="text-caption text-body">
                    {stage.note}
                    {cash && ` Pay ${formatPrice(order.grand_total)} in cash when it arrives.`}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function NextClass({ registrations, next }: { registrations: Load<Registration[]>; next: Registration | null }) {
  return (
    <section aria-labelledby="next-class-heading" className="rounded-card bg-primary-dark p-6 text-white">
      <h2 id="next-class-heading" className="text-small font-semibold text-on-dark-label">
        Your next class
      </h2>
      {registrations === undefined && <Loading onDark />}
      {registrations === null && <p className="mt-2 text-small text-on-dark-body">We could not load your classes.</p>}
      {registrations && next && (
        <>
          <p className="mt-2 font-serif text-h4 font-bold text-wheat">{next.class_title}</p>
          <p className="mt-2 text-small text-on-dark-body">
            {day(next.scheduled_date)}.{" "}
            {next.status === "PENDING_PAYMENT" ? "Awaiting payment" : "Confirmed"}, place{" "}
            <span className="font-code">{next.reference}</span>.
          </p>
          <Button href="/academy/dashboard" onDark size="sm" className="mt-4">
            View booking
          </Button>
        </>
      )}
      {registrations && !next && (
        <>
          <p className="mt-2 text-small text-on-dark-body">No class booked. Hands-on days at the farm: poultry, fish, crops and processing.</p>
          <Button href="/academy" onDark size="sm" className="mt-4">
            Find a class
          </Button>
        </>
      )}
    </section>
  );
}

function DeliveringTo({ addresses }: { addresses: Load<Address[]> }) {
  const chosen = addresses ? (addresses.find((a) => a.is_default) ?? addresses[0]) : undefined;
  return (
    <section aria-labelledby="delivering-heading" className={CARD}>
      <h2 id="delivering-heading" className="text-base font-semibold text-ink">
        Delivering to
      </h2>
      {addresses === undefined && <Loading />}
      {addresses === null && <p className="mt-2 text-small text-body">We could not load your addresses.</p>}
      {chosen && (
        <>
          <p className="mt-2 text-small text-body">
            {chosen.label && <span className="font-semibold text-ink">{chosen.label}: </span>}
            {[chosen.street, chosen.city, chosen.state].filter(Boolean).join(", ")}
          </p>
          <Link href="/profile#addresses" className="mt-3 inline-flex min-h-11 items-center text-small font-semibold text-label hover:underline">
            Change address
          </Link>
        </>
      )}
      {addresses && addresses.length === 0 && (
        <>
          <p className="mt-2 text-small text-body">No delivery address yet. Add one and checkout fills it in.</p>
          <Link href="/profile#addresses" className="mt-3 inline-flex min-h-11 items-center text-small font-semibold text-label hover:underline">
            Add an address
          </Link>
        </>
      )}
    </section>
  );
}

function SavedForLater({ items }: { items: Load<WishlistItem[]> }) {
  const add = useCartStore((state) => state.add);
  const [added, setAdded] = useState("");
  const shown = items ? items.filter((item) => item.product.stock_status !== "OUT_OF_STOCK").slice(0, 3) : [];

  return (
    <section aria-labelledby="saved-heading" className={CARD}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="saved-heading" className="font-serif text-h4 font-bold text-ink">
          Saved for later
        </h2>
        {items && items.length > 0 && (
          <Link href="/saved" className="text-small font-semibold text-label hover:underline">
            See all {items.length}
          </Link>
        )}
      </div>
      {items === undefined && <Loading />}
      {items === null && <p className="mt-4 text-small text-body">We could not load your saved products.</p>}
      {items && items.length === 0 && (
        <p className="mt-4 text-small text-body">
          Nothing saved yet. Tap the heart on a product in the{" "}
          <Link href="/shop" className="font-semibold text-label hover:underline">
            shop
          </Link>{" "}
          to keep it here.
        </p>
      )}
      {shown.length > 0 && (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
          {shown.map(({ product }) => (
            <li key={product.slug} className="flex items-center gap-3.5 rounded-input border border-border p-3">
              <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-input bg-brand-bg">
                {product.primary_image && (
                  <Image src={product.primary_image} alt="" fill sizes="64px" className="object-cover" />
                )}
              </span>
              <Link
                href={`/shop/${product.category_slug}/${product.slug}`}
                className="min-w-0 flex-1 rounded-input focus-visible:outline-2 focus-visible:outline-action"
              >
                <span className="block truncate text-small font-semibold text-ink">{product.name}</span>
                <span className="block text-caption text-body">
                  {formatPrice(product.unit_price)} {product.unit}
                </span>
              </Link>
              <button
                type="button"
                aria-label={`Add ${product.name} to cart`}
                onClick={() => {
                  void add(product.slug, 1).then((ok) => ok && setAdded(`${product.name} added to your cart.`));
                }}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-pill border border-action text-label transition-colors hover:bg-action hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
              >
                <Plus className="h-5 w-5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p aria-live="polite" className="mt-3 min-h-5 text-small text-tone-success">
        {added}
      </p>
    </section>
  );
}

function Loading({ onDark = false }: { onDark?: boolean }) {
  return (
    <p className={cx("mt-4 flex items-center gap-2 text-small", onDark ? "text-on-dark-body" : "text-body")}>
      <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
      Loading
    </p>
  );
}
