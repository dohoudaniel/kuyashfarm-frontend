"use client";

/**
 * Moving a class and calling one off (A4 BIZ-2).
 *
 * Both reach everyone booked, so each form says how many people that is, and
 * the button that does it says so again. The API sends the emails and starts
 * the refunds; nothing here can be done quietly by mistake.
 */

import { useState } from "react";

import type { ClassCancelled, ClassInput, StaffAcademyClass } from "@kuyash/api/admin";
import { Field, Input, Textarea } from "@kuyash/ui/Field";
import { formatPrice } from "@kuyash/ui/utils";
import { InlineForm } from "../parts/InlineForm";
import { fromFarmInput, toFarmInput } from "./farm-time";

export function people(count: number): string {
  return count === 1 ? "1 person" : `${count} people`;
}

function booked(count: number): string {
  return count === 1 ? "1 person is booked" : `${count} people are booked`;
}

export function MoveClassForm({
  entry,
  busy,
  onSave,
  onClose,
}: {
  entry: StaffAcademyClass;
  busy: boolean;
  onSave: (changes: ClassInput) => void;
  onClose: () => void;
}) {
  const opened = toFarmInput(entry.scheduled_date);
  const [date, setDate] = useState(opened);
  const [location, setLocation] = useState(entry.location);
  const [problem, setProblem] = useState("");
  const told = entry.seats_taken;

  function submit() {
    const changes: ClassInput = {};
    if (date !== opened) {
      const instant = fromFarmInput(date);
      if (!instant) {
        setProblem("Enter the date and time.");
        return;
      }
      changes.scheduled_date = instant;
    }
    if (location.trim() !== entry.location) changes.location = location.trim();
    if (Object.keys(changes).length === 0) onClose();
    else onSave(changes);
  }

  return (
    <InlineForm
      label={`Date and place of ${entry.title}`}
      submitLabel={told > 0 ? `Save and tell ${people(told)}` : "Save"}
      busy={busy}
      onSubmit={submit}
      onCancel={onClose}
      className="mt-3 w-full border border-border"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date and time" hint="Farm time" error={problem || undefined} required>
          <Input
            type="datetime-local"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              setProblem("");
            }}
          />
        </Field>
        <Field label="Location">
          <Input value={location} maxLength={200} onChange={(event) => setLocation(event.target.value)} />
        </Field>
      </div>
      {told > 0 && (
        <p className="text-small text-body">
          {booked(told)}. They keep their places and are emailed the old and new details. Anyone who
          cannot come can cancel for a full refund until the class starts.
        </p>
      )}
    </InlineForm>
  );
}

export function CancelClassForm({
  entry,
  busy,
  onConfirm,
  onClose,
}: {
  entry: StaffAcademyClass;
  busy: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState("");
  const told = entry.seats_taken;

  return (
    <InlineForm
      label={`Cancel ${entry.title}`}
      submitLabel={told > 0 ? `Cancel class and tell ${people(told)}` : "Cancel class"}
      cancelLabel="Keep the class"
      destructive
      busy={busy}
      onSubmit={() => (reason.trim() ? onConfirm(reason.trim()) : setProblem("Say why the class is cancelled."))}
      onCancel={onClose}
      className="mt-3 w-full border border-border"
    >
      <p className="text-small text-body">
        {told > 0
          ? `${booked(told)}. They are emailed your reason and refunded in full. This cannot be undone.`
          : "Nobody is booked. The class leaves the site for good."}
      </p>
      <Field label="Reason" hint="Goes in the email to everyone booked." error={problem || undefined} required>
        <Textarea
          rows={2}
          value={reason}
          maxLength={300}
          onChange={(event) => {
            setReason(event.target.value);
            setProblem("");
          }}
          placeholder="e.g. The trainer is ill"
        />
      </Field>
    </InlineForm>
  );
}

/** "Poultry basics is cancelled: 3 people told, 1 online payment being refunded." */
export function cancelledMessage(title: string, result: ClassCancelled): string {
  const refunds = result.refunded_online;
  const money =
    refunds === 0 ? "" : `, ${refunds} online ${refunds === 1 ? "payment" : "payments"} being refunded`;
  return `${title} is cancelled: ${people(result.told)} told${money}.`;
}

/** Who paid at the farm for a class just cancelled. Paystack cannot return that money. */
export function RefundsByHand({ owed }: { owed: ClassCancelled["refund_by_hand"] }) {
  if (owed.length === 0) return null;
  return (
    <section
      aria-labelledby="by-hand-heading"
      className="rounded-card border border-border bg-white p-6 shadow-card"
    >
      <h2 id="by-hand-heading" className="text-lead font-semibold text-ink">
        Return by hand
      </h2>
      <p className="mt-1 text-small text-body">
        They paid at the farm, so contact them to return the money. The register marks these
        bookings &ldquo;Refund by hand&rdquo;.
      </p>
      <ul className="mt-3 divide-y divide-border text-small">
        {owed.map((person) => (
          <li key={person.reference} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
            <span className="font-medium text-ink">{person.full_name}</span>
            <span className="text-body">{person.phone}</span>
            <span className="font-code text-caption text-body">{person.reference}</span>
            <span className="font-semibold text-ink">{formatPrice(person.amount)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
