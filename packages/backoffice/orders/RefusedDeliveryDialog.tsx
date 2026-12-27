"use client";

/**
 * A cash order the customer would not take at the door (A4 BIZ-5).
 *
 * It has left the farm, so it cannot be cancelled, and nothing was paid, so
 * there is nothing to refund. Somebody has to say what became of the goods:
 * neither answer is chosen for them, because one puts produce back on sale
 * and the other writes it off. The server decides whether the order can be
 * refused at all, and its answer is shown as-is.
 */

import { useRef, useState } from "react";

import { recordRefusedDelivery } from "@kuyash/api/admin";
import { ApiError } from "@kuyash/api/client";
import { Button } from "@kuyash/ui/Button";
import { Field, Textarea } from "@kuyash/ui/Field";
import { useModal } from "@kuyash/ui/useModal";

const GOODS = [
  { returned: true, title: "The goods can be sold again", body: "They go back on sale." },
  { returned: false, title: "The goods cannot be sold", body: "They leave the stock count as a loss." },
];

interface Props {
  orderNumber: string;
  onDone: (message: string) => void;
  onCancel: () => void;
}

export function RefusedDeliveryDialog({ orderNumber, onDone, onCancel }: Props) {
  const [reason, setReason] = useState("");
  const [returned, setReturned] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const panel = useRef<HTMLFormElement>(null);
  useModal(panel, () => {
    if (!busy) onCancel();
  });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!reason.trim()) {
      setError("Say why. It is recorded against the order.");
      return;
    }
    if (returned === null) {
      setError("Say whether the goods can be sold again.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await recordRefusedDelivery(orderNumber, { reason: reason.trim(), goods_returned: returned });
      onDone(`${orderNumber} was refused at the door and is cancelled.`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not record that. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-4 sm:items-center">
      <form
        ref={panel}
        noValidate
        onSubmit={(event) => void submit(event)}
        role="dialog"
        aria-modal="true"
        aria-labelledby="refused-heading"
        className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-card bg-white p-6 shadow-dropdown"
      >
        <h2 id="refused-heading" className="text-h4 font-semibold text-ink">
          Refused at the door
        </h2>
        <p className="text-small text-body">
          <span className="font-code text-ink">{orderNumber}</span> is cancelled and the customer is told. This cannot
          be undone.
        </p>

        {error && (
          <p role="alert" className="rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
            {error}
          </p>
        )}

        <Field label="Why" id="refused-reason" required hint="For staff only. The customer does not see it.">
          <Textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            maxLength={300}
            placeholder="e.g. Customer said they no longer wanted it."
          />
        </Field>

        <fieldset className="space-y-1">
          <legend className="text-small font-semibold text-ink">What became of the goods?</legend>
          {GOODS.map((choice) => (
            <label key={choice.title} className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-small text-ink">
              <input
                type="radio"
                name="goods_returned"
                checked={returned === choice.returned}
                onChange={() => setReturned(choice.returned)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-action"
              />
              <span>
                {choice.title}
                <span className="mt-0.5 block text-caption text-body">{choice.body}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <div className="flex flex-wrap gap-2 pt-2">
          <Button type="submit" variant="destructive" size="sm" loading={busy}>
            Record and cancel the order
          </Button>
          <Button variant="secondary" size="sm" disabled={busy} onClick={onCancel}>
            Go back
          </Button>
        </div>
      </form>
    </div>
  );
}
