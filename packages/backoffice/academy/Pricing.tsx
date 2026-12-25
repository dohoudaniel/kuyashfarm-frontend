"use client";

/**
 * A class or programme that waits for its price (A4 SEC-8).
 *
 * Owner, 25 December 2026: staff make one without a price, and it stays
 * hidden until an administrator sets it. Waiting is not free: a class at zero
 * confirms bookings at once, so zero counts only when somebody types it.
 */

import { useState } from "react";

import { useAuth } from "@kuyash/auth/AuthContext";
import { holds } from "@kuyash/auth/abilities";
import { Field, Input } from "@kuyash/ui/Field";
import { formatPrice } from "@kuyash/ui/utils";
import { InlineForm } from "../parts/InlineForm";

/** May the person signed in set prices? The API decides again. */
export function useSetsPrices(): boolean {
  return holds(useAuth().user, "catalog.set_price");
}

export function priceText(entry: { price: string; price_pending?: boolean }): string {
  return entry.price_pending ? "No price yet" : formatPrice(entry.price);
}

/** What stands where the price field is, for somebody who may not set one. */
export function PriceComesLater() {
  return (
    <p className="self-center text-small text-body">
      An administrator sets the price. It stays hidden from the site until then.
    </p>
  );
}

export function SetPriceForm({
  title,
  busy,
  onSave,
  onClose,
}: {
  title: string;
  busy: boolean;
  onSave: (price: string) => void;
  onClose: () => void;
}) {
  const [price, setPrice] = useState("");
  const [problem, setProblem] = useState("");

  return (
    <InlineForm
      label={`Price of ${title}`}
      submitLabel="Save price"
      busy={busy}
      onSubmit={() =>
        /^\d+(\.\d{1,2})?$/.test(price.trim())
          ? onSave(price.trim())
          : setProblem("Use a number like 25000.00, or 0 if it is free.")
      }
      onCancel={onClose}
      className="mt-3 w-full border border-border"
    >
      <Field label="Price (₦, 0 for free)" error={problem || undefined} required>
        <Input
          inputMode="decimal"
          value={price}
          onChange={(event) => {
            setPrice(event.target.value);
            setProblem("");
          }}
        />
      </Field>
    </InlineForm>
  );
}
