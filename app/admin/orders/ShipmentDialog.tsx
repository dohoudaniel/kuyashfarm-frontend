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

import { useState } from "react";
import { Loader2 } from "lucide-react";

import { ApiError } from "@/lib/api/client";
import { recordShipment, setOrderStatus, type StaffOrder } from "@/lib/api/admin";

interface Props {
  order: StaffOrder;
  onDone: (message: string) => void;
  onCancel: () => void;
}

const FIELD =
  "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-transparent focus:ring-2 focus:ring-green-500";

export function ShipmentDialog({ order, onDone, onCancel }: Props) {
  const [carrier, setCarrier] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [estimated, setEstimated] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={(event) => void submit(event)}
        noValidate
        role="dialog"
        aria-modal="true"
        aria-labelledby="shipment-heading"
        className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl"
      >
        <h2 id="shipment-heading" className="text-lg font-bold text-gray-900">
          Ship {order.order_number}
        </h2>
        <p className="text-sm text-gray-600">
          For a courier. The customer is emailed the carrier and tracking number when the order is
          marked shipped.
        </p>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </p>
        )}

        <div>
          <label htmlFor="shipment-carrier" className="mb-2 block text-sm font-medium text-gray-700">
            Carrier <span className="text-red-600">*</span>
          </label>
          <input id="shipment-carrier" value={carrier} onChange={(e) => setCarrier(e.target.value)}
            maxLength={100} required placeholder="e.g. GIG Logistics" className={FIELD} />
        </div>
        <div>
          <label htmlFor="shipment-tracking" className="mb-2 block text-sm font-medium text-gray-700">
            Tracking number <span className="text-red-600">*</span>
          </label>
          <input id="shipment-tracking" value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)}
            maxLength={100} required placeholder="As printed on the waybill" className={FIELD} />
        </div>
        <div>
          <label htmlFor="shipment-url" className="mb-2 block text-sm font-medium text-gray-700">
            Tracking link (optional)
          </label>
          <input id="shipment-url" type="url" value={trackingUrl} onChange={(e) => setTrackingUrl(e.target.value)}
            placeholder="https://…" className={FIELD} />
        </div>
        <div>
          <label htmlFor="shipment-eta" className="mb-2 block text-sm font-medium text-gray-700">
            Expected delivery (optional)
          </label>
          <input id="shipment-eta" type="date" value={estimated} onChange={(e) => setEstimated(e.target.value)}
            className={FIELD} />
        </div>

        <div className="flex gap-2 pt-2">
          <button type="submit" disabled={busy}
            className="flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-secondary disabled:opacity-60">
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            Record and mark shipped
          </button>
          <button type="button" onClick={onCancel}
            className="rounded-full px-5 py-2.5 text-sm font-medium text-gray-600 hover:text-gray-900">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
