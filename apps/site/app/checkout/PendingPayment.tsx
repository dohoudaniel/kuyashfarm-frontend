"use client";

/**
 * An order placed but not paid, shown where the empty basket would be.
 *
 * A customer who presses Back on Paystack lands on `/checkout` with the basket
 * already turned into an order. This says so, and offers to pay for it (A4
 * FE-6). Paying again is safe: the API reopens the same Paystack page, or
 * reports that the first payment went through.
 */

import { useState } from "react";
import { Clock } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import { guestEmailFor } from "@kuyash/api/guest-order";
import { startPayment } from "@kuyash/api/orders";
import { Button } from "@kuyash/ui";

export function PendingPayment({ orderNumber }: { orderNumber: string }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function pay() {
    setBusy(true);
    setProblem("");
    try {
      const payment = await startPayment(orderNumber, guestEmailFor(orderNumber));
      window.location.href = payment
        ? payment.authorization_url
        : `/checkout/confirm?reference=${encodeURIComponent(orderNumber)}`;
    } catch (caught) {
      setProblem(
        caught instanceof ApiError ? caught.message : "We could not open the payment. Please try again.",
      );
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col items-start gap-3.5 rounded-card border border-border bg-white p-6 sm:p-10">
      <span className="flex h-14 w-14 items-center justify-center rounded-pill bg-tone-warning-bg text-tone-warning">
        <Clock className="h-7 w-7" aria-hidden />
      </span>
      <h1 className="font-serif text-h3 font-bold text-ink">Your order is waiting for payment</h1>
      <p className="max-w-prose text-base text-ink">
        Order <span className="font-code">{orderNumber}</span> is placed and your stock is held for a while. It is
        not paid yet.
      </p>
      {problem && (
        <p role="alert" className="w-full rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
          {problem}
        </p>
      )}
      <div className="mt-1.5 flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap">
        <Button onClick={() => void pay()} loading={busy}>
          Pay now
        </Button>
        <Button href={`/orders/${orderNumber}`} variant="secondary">
          See your order
        </Button>
      </div>
    </section>
  );
}
