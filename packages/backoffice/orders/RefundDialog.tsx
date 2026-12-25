"use client";

/**
 * Sending money back.
 *
 * This is the only control in the back office that moves money *out* of the
 * business, and it is built to be slightly harder to use than everything else
 * on purpose. A status dropdown that fires on `change` is right for moving an
 * order to "packed"; the same interaction for a refund would mean one mis-tap
 * on a phone in a warehouse pays a customer twice.
 *
 * So: an explicit dialog, a mandatory reason, and the amount typed rather than
 * defaulted into a field somebody can submit without reading.
 *
 * **Three things the server owns, which this deliberately does not duplicate.**
 * Whether the order can be refunded at all, how much remains refundable, and
 * whether the caller is allowed — all live in `StaffRefundView` and
 * `services.refund_order`. What is shown as remaining (`refunds.ts`) is for
 * the person reading, and may be old by the time they press; an empty amount
 * is still sent as "whatever remains". The server's refusal is shown as-is.
 */

import { useRef, useState } from "react";
import { ApiError } from "@kuyash/api/client";
import { refundOrder, type StaffOrder } from "@kuyash/api/admin";
import { randomUUID } from "@kuyash/api/uuid";
import { Button } from "@kuyash/ui/Button";
import { useModal } from "@kuyash/ui/useModal";
import { Field, Input, Textarea } from "@kuyash/ui/Field";
import { formatPrice } from "@kuyash/ui/utils";
import { newestRefund, refundSums, type RefundPayment } from "./refunds";

/** Before despatch, a full refund cancels the order. */
const AT_THE_FARM = new Set(["PENDING", "CONFIRMED", "PROCESSING", "PACKED"]);

interface Props {
  order: Pick<StaffOrder, "order_number" | "grand_total"> & {
    status?: string;
    payment_method?: string;
    payments?: readonly RefundPayment[];
  };
  onDone: (message: string) => void;
  onCancel: () => void;
}

export function RefundDialog({ order, onDone, onCancel }: Props) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  /** Null until somebody touches the box. */
  const [stockChoice, setStockChoice] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const panel = useRef<HTMLFormElement>(null);
  useModal(panel, () => {
    if (!busy) onCancel();
  });
  const [error, setError] = useState("");
  // One key for each opening: pressing again after a lost answer is the same
  // refund, and must not send the money twice (A4 PAY-14).
  const [key] = useState(() => randomUUID());
  const sums = refundSums(order);
  const typed = amount.trim();
  // The goods of an order that never left are still in the store (A4 UX-6).
  // Part of the money says nothing about goods, and the server refuses both.
  const stillHere = AT_THE_FARM.has(order.status ?? "");
  const returnStock = stockChoice ?? (stillHere && !typed);
  const wellFormed = /^\d+(\.\d{1,2})?$/.test(typed);

  async function submit(event: React.FormEvent) {
    event.preventDefault();

    if (!reason.trim()) {
      setError("Say why. It is recorded against the order.");
      return;
    }

    // Shape only. Whether the figure is *allowed* — not more than was paid,
    // not more than remains — is the server's to decide.
    if (typed && !wellFormed) {
      setError("Use a number like 3500.00, or leave it empty to refund it all.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const answer = await refundOrder(order.order_number, {
        amount: amount.trim() || undefined,
        reason: reason.trim(),
        return_stock: returnStock,
        key,
      });
      const sent = formatPrice(newestRefund(answer?.payments) ?? (typed || sums.remaining));
      onDone(
        order.payment_method === "COD"
          ? `${sent} recorded as given back in cash on ${order.order_number}.`
          : `Refund of ${sent} requested on ${order.order_number}. The customer is told when Paystack confirms it.`,
      );
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not process that refund.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-4 sm:items-center">
      <form
        ref={panel}
        onSubmit={(event) => void submit(event)}
        role="dialog"
        aria-modal="true"
        aria-labelledby="refund-heading"
        className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-card bg-white p-6 shadow-dropdown"
      >
        <h2 id="refund-heading" className="text-h4 font-semibold text-ink">
          Refund <span className="font-code">{order.order_number}</span>
        </h2>
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-small tabular-nums">
          <dt className="text-body">Paid</dt>
          <dd className="text-right text-ink">{formatPrice(order.grand_total)}</dd>
          <dt className="text-body">
            Refunded already
            {Number(sums.waiting) > 0 && ` (${formatPrice(sums.waiting)} waiting for Paystack)`}
          </dt>
          <dd className="text-right text-ink">{formatPrice(sums.refunded)}</dd>
          <dt className="font-semibold text-ink">Left to refund</dt>
          <dd className="text-right font-semibold text-ink">{formatPrice(sums.remaining)}</dd>
        </dl>
        <p className="text-small text-body">Leave the amount empty to refund all that is left.</p>

        {error && (
          <p role="alert" className="rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
            {error}
          </p>
        )}

        <Field label="Amount (₦)" id="refund-amount">
          <Input
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="e.g. 12500.00 — leave blank to refund everything still owed"
            inputMode="decimal"
          />
        </Field>

        <Field label="Reason" id="refund-reason" required>
          <Textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            maxLength={500}
            required
            placeholder="e.g. Two crates arrived damaged — customer sent photos."
          />
        </Field>

        <label className="flex min-h-11 items-start gap-3 text-small text-ink">
          <input
            type="checkbox"
            checked={returnStock}
            onChange={(event) => setStockChoice(event.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-action"
          />
          <span>
            {stillHere ? "Put the goods back in stock" : "The goods physically came back"}
            <span className="mt-0.5 block text-caption text-body">
              {stillHere
                ? "This order has not left the farm. Refunding all that is left cancels the order and puts its goods back in stock; untick this if they are spoiled or missing. Refunding part of the money changes no stock."
                : "Ticking this puts the whole order back in stock, so it works only when you refund everything that remains. For part of an order, add what came back on the inventory screen. Refunding a customer for a damaged crate is not a crate back on the shelf — leave it clear unless you have the goods."}
            </span>
          </span>
        </label>

        <div className="flex flex-wrap gap-2 pt-2">
          <Button type="submit" variant="destructive" size="sm" loading={busy}>
            {typed && !wellFormed ? "Refund" : `Refund ${formatPrice(typed || sums.remaining)}`}
          </Button>
          <Button variant="secondary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
