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
 * `services.refund_order`. A balance computed here would be a second opinion
 * about money, and the wrong one the moment a partial refund lands from
 * anywhere else. The server's refusal is shown as-is.
 */

import { useState } from "react";
import { ApiError } from "@kuyash/api/client";
import { refundOrder, type StaffOrder } from "@kuyash/api/admin";
import { randomUUID } from "@kuyash/api/uuid";
import { Button } from "@kuyash/ui/Button";
import { Field, Input, Textarea } from "@kuyash/ui/Field";
import { Price } from "@kuyash/ui/Price";
import { formatPrice } from "@kuyash/ui/utils";

interface Props {
  /** A list row or the order's page: only its number and total are used. */
  order: Pick<StaffOrder, "order_number" | "grand_total">;
  onDone: (message: string) => void;
  onCancel: () => void;
}

export function RefundDialog({ order, onDone, onCancel }: Props) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [returnStock, setReturnStock] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // One key for each opening: pressing again after a lost answer is the same
  // refund, and must not send the money twice (A4 PAY-14).
  const [key] = useState(() => randomUUID());

  async function submit(event: React.FormEvent) {
    event.preventDefault();

    if (!reason.trim()) {
      setError("Say why. It is recorded against the order.");
      return;
    }

    // Shape only. Whether the figure is *allowed* — not more than was paid,
    // not more than remains — is the server's to decide.
    if (amount.trim() && !/^\d+(\.\d{1,2})?$/.test(amount.trim())) {
      setError("Use a number like 3500.00, or leave it empty to refund it all.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      await refundOrder(order.order_number, {
        amount: amount.trim() || undefined,
        reason: reason.trim(),
        return_stock: returnStock,
        key,
      });
      onDone(
        `Refunded ${amount.trim() ? formatPrice(amount.trim()) : formatPrice(order.grand_total)} on ${order.order_number}.`,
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
        onSubmit={(event) => void submit(event)}
        role="dialog"
        aria-modal="true"
        aria-labelledby="refund-heading"
        className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-card bg-white p-6 shadow-dropdown"
      >
        <h2 id="refund-heading" className="text-h4 font-semibold text-ink">
          Refund <span className="font-code">{order.order_number}</span>
        </h2>
        <p className="text-small text-body">
          This order totalled <Price amount={order.grand_total} size="sm" />. Leave the amount empty
          to refund the full remaining balance.
        </p>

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
            onChange={(event) => setReturnStock(event.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-action"
          />
          <span>
            The goods physically came back
            <span className="mt-0.5 block text-caption text-body">
              Ticking this puts the whole order back in stock, so it works only when you refund
              everything that remains. For part of an order, add what came back in Inventory. Refunding a customer for a
              damaged crate is not a crate back on the shelf — leave it clear unless you have the
              goods.
            </span>
          </span>
        </label>

        <div className="flex flex-wrap gap-2 pt-2">
          <Button type="submit" variant="destructive" size="sm" loading={busy}>
            Refund
          </Button>
          <Button variant="secondary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
