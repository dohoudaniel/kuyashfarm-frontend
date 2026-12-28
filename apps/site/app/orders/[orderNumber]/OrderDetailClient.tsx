"use client";

/**
 * One order's page: loading it, a guest's email lookup, and what to say when
 * it cannot be shown. The order itself is `OrderView` (customer area, owner,
 * 16 December 2026), shared with the panel beside the order list.
 *
 * Signed in it sits in the account shell; a guest who checked out sees it
 * under the public header, with room for it.
 */

import { useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";

import { Breadcrumb, Button, Field, Input, cx } from "@kuyash/ui";
import { ApiError } from "@kuyash/api/client";
import { getGuestOrder, getOrder } from "@kuyash/api/orders";
import { guestEmailFor, rememberGuestOrder } from "@kuyash/api/guest-order";
import { useAuth } from "@kuyash/auth/AuthContext";
import type { Order } from "@kuyash/api/types";

import { InShell } from "@/components/account/AccountContext";
import { OrderView } from "@/components/account/OrderView";
import { whyNoOrder } from "@/components/orders/unavailable";

export default function OrderDetailClient({
  orderNumber,
  placed = false,
  detailsKept = false,
}: {
  orderNumber: string;
  /** Opened from checkout just after the order was placed (P8-C-3). */
  placed?: boolean;
  /** Opened from checkout when the order did not take the corrected details (A4 FE-12). */
  detailsKept?: boolean;
}) {
  const { isLoading: authLoading, isAuthenticated } = useAuth();
  const inShell = useContext(InShell);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ReturnType<typeof whyNoOrder> | null>(null);
  // A guest who opens the link from their email in a new tab: no session and
  // no remembered email. They are asked for the email instead of being told to
  // sign in to an account they do not have.
  const [needsEmail, setNeedsEmail] = useState(false);
  const [lookupEmail, setLookupEmail] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [lookingUp, setLookingUp] = useState(false);

  const load = useCallback(async () => {
    try {
      // A guest who just checked out has no session. The API will still show
      // them the order if they supply the email it was placed with, which we
      // held on to at checkout — otherwise they get a 403 for their own
      // receipt, seconds after paying for it.
      const asGuest = guestEmailFor(orderNumber);
      setOrder(asGuest ? await getGuestOrder(orderNumber, asGuest) : await getOrder(orderNumber));
      setError(null);
      setNeedsEmail(false);
    } catch (err) {
      const forbidden = err instanceof ApiError && err.status === 403;
      if (forbidden && !isAuthenticated) {
        setNeedsEmail(true);
        setError(null);
      } else {
        setError(whyNoOrder(err, orderNumber));
      }
    } finally {
      setLoading(false);
    }
  }, [orderNumber, isAuthenticated]);

  async function handleLookup(event: React.FormEvent) {
    event.preventDefault();
    const email = lookupEmail.trim().toLowerCase();
    if (!email) return;
    setLookingUp(true);
    setLookupError("");
    try {
      setOrder(await getGuestOrder(orderNumber, email));
      // For this tab, so "Pay online now" works from here too.
      rememberGuestOrder(orderNumber, email);
      setNeedsEmail(false);
    } catch (err) {
      setLookupError(
        err instanceof ApiError && (err.status === 403 || err.status === 404)
          ? `There is no order ${orderNumber} placed with that email. Check the address the confirmation was sent to.`
          : "We couldn't look that order up. Please try again.",
      );
    } finally {
      setLookingUp(false);
    }
  }

  useEffect(() => {
    // Wait for the session check. A fresh page load is anonymous until the
    // session is restored, and anonymously the API answers 403 for a
    // signed-in customer's own order.
    if (authLoading) return;
    void load();
  }, [authLoading, load]);

  const frame = cx("min-h-screen", !inShell && "bg-cream pt-28 pb-section");

  if (loading) {
    return (
      <main className={cx(frame, "flex items-center justify-center")}>
        <div role="status">
          <Loader2 className="h-6 w-6 animate-spin text-body motion-reduce:animate-none" aria-hidden />
          <span className="sr-only">Loading order {orderNumber}</span>
        </div>
      </main>
    );
  }

  if (needsEmail && !order) {
    return (
      <main className={frame}>
        <div className="mx-auto max-w-md px-4 pt-8">
          <h1 className="mb-2 font-serif text-h3 font-bold text-ink">Order {orderNumber}</h1>
          <p className="mb-6 text-base text-body">
            To see this order, enter the email address you ordered with. Have an account?{" "}
            <Link
              href={`/login?next=/orders/${orderNumber}`}
              className="font-semibold text-label underline-offset-4 hover:underline"
            >
              Sign in
            </Link>{" "}
            instead.
          </p>
          <form onSubmit={(event) => void handleLookup(event)} className="space-y-4">
            <Field label="The email you ordered with" id="order-email" error={lookupError || undefined}>
              <Input
                type="email"
                required
                autoComplete="email"
                value={lookupEmail}
                onChange={(event) => setLookupEmail(event.target.value)}
              />
            </Field>
            <Button type="submit" loading={lookingUp}>
              Show my order
            </Button>
          </form>
        </div>
      </main>
    );
  }

  if (error || !order) {
    return (
      <main className={frame}>
        <div className="mx-auto max-w-2xl px-4 pt-8 text-center">
          <h1 className="mb-4 font-serif text-h3 font-bold text-ink">
            {error?.missing ? "We couldn't find that order" : `Order ${orderNumber}`}
          </h1>
          <p role="alert" className="mb-6 text-base text-body">
            {error?.text}
          </p>
          <Button href="/orders">Back to your orders</Button>
        </div>
      </main>
    );
  }

  return (
    <main className={frame}>
      <div className="mx-auto max-w-3xl px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8">
        {/* A guest has no order list to go back to. */}
        {isAuthenticated && (
          <Breadcrumb className="mb-4" items={[{ label: "Orders", href: "/orders" }, { label: order.order_number }]} />
        )}
        <OrderView order={order} reload={load} signedIn={isAuthenticated} mode="page" placed={placed} detailsKept={detailsKept} />
      </div>
    </main>
  );
}
