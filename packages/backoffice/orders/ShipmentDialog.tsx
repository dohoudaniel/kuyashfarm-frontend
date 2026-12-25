"use client";

/**
 * Recording a courier despatch.
 *
 * The API refuses to move an order to SHIPPED until a shipment with a carrier
 * and a tracking number exists, so that a customer is never told their order
 * is on its way with no way to find it. Before this dialog there was no
 * screen that recorded one, and a courier order could not be marked shipped
 * at all. Orders on the farm's own vans go through Delivery instead.
 *
 * Two calls, in order: record the shipment, then move the order to SHIPPED
 * (which emails the customer). If the second is refused, the first has
 * already happened, and the message says exactly that rather than reporting
 * a failure that leaves staff wondering whether to record it twice.
 */

import { useRef, useState } from "react";
import { ApiError } from "@kuyash/api/client";
import { recordShipment, setOrderStatus, type StaffOrder } from "@kuyash/api/admin";
import { Button } from "@kuyash/ui/Button";
import { Field, Input } from "@kuyash/ui/Field";
import { useModal } from "@kuyash/ui/useModal";

interface Props {
  /** A list row or the order's page: only its number and total are used. */
  order: Pick<StaffOrder, "order_number" | "grand_total">;
  onDone: (message: string) => void;
  onCancel: () => void;
}

export function ShipmentDialog({ order, onDone, onCancel }: Props) {
  const [carrier, setCarrier] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [estimated, setEstimated] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const panel = useRef<HTMLFormElement>(null);
  useModal(panel, () => {
    if (!busy) onCancel();
  });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!carrier.trim() || !trackingNumber.trim()) {
      setError("A shipment needs a carrier and a tracking number.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      await recordShipment(order.order_number, {
        carrier: carrier.trim(),
        tracking_number: trackingNumber.trim(),
        tracking_url: trackingUrl.trim(),
        estimated_delivery: estimated || null,
      });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not record that shipment.");
      setBusy(false);
      return;
    }

    try {
      await setOrderStatus(order.order_number, "SHIPPED");
      onDone(`${order.order_number} is shipped. The customer has been emailed the tracking details.`);
    } catch (caught) {
      const reason = caught instanceof ApiError ? caught.message : "The status change failed.";
      setError(
        `The shipment was recorded, but the order was not marked shipped: ${reason} ` +
          "Change its status from the list once that is resolved; do not record the shipment again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-4 sm:items-center">
      <form
        ref={panel}
        onSubmit={(event) => void submit(event)}
        noValidate
        role="dialog"
        aria-modal="true"
        aria-labelledby="shipment-heading"
        className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-card bg-white p-6 shadow-dropdown"
      >
        <h2 id="shipment-heading" className="text-h4 font-semibold text-ink">
          Ship <span className="font-code">{order.order_number}</span>
        </h2>
        <p className="text-small text-body">
          For a courier. The customer is emailed the carrier and tracking number when the order is
          marked shipped.
        </p>

        {error && (
          <p role="alert" className="rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
            {error}
          </p>
        )}

        <Field label="Carrier" id="shipment-carrier" required>
          <Input value={carrier} onChange={(e) => setCarrier(e.target.value)}
            maxLength={100} required placeholder="e.g. GIG Logistics" />
        </Field>
        <Field label="Tracking number" id="shipment-tracking" required>
          <Input value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)}
            maxLength={100} required placeholder="As printed on the waybill" />
        </Field>
        <Field label="Tracking link (optional)" id="shipment-url">
          <Input type="url" value={trackingUrl} onChange={(e) => setTrackingUrl(e.target.value)}
            placeholder="https://…" />
        </Field>
        <Field label="Expected delivery (optional)" id="shipment-eta">
          <Input type="date" value={estimated} onChange={(e) => setEstimated(e.target.value)} />
        </Field>

        <div className="flex flex-wrap gap-2 pt-2">
          <Button type="submit" size="sm" loading={busy}>
            Record and mark shipped
          </Button>
          <Button variant="secondary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
