"use client";

/**
 * Saving a delivery address.
 *
 * The addresses tab could list and delete but never create, so the list was
 * permanently empty and its own empty state said "you can add one at
 * checkout" — which checkout did not do either. A tab that can only delete
 * things that cannot exist.
 *
 * Validation mirrors the checkout address exactly, including the state select
 * backed by `/states/`: shipping is looked up by exact state name, so a typo
 * quietly produces the wrong delivery fee. An address saved with a bad state
 * would carry that error into every future order placed with it.
 */

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import { FormField } from "@kuyash/ui/FormField";
import { FormSelect } from "@kuyash/ui/FormSelect";
import { ApiError } from "@kuyash/api/client";
import { createAddress } from "@kuyash/api/auth";
import { listStates, type State } from "@kuyash/api/applications";
import type { Address } from "@kuyash/api/types";
import {
  fromApiFieldErrors,
  isValid,
  validateCity,
  validateFields,
  validatePersonName,
  validatePhone,
  validatePostalCode,
  validateStreetAddress,
  type FieldErrors,
} from "@kuyash/site-kit/lib/validation";

const EMPTY = {
  label: "",
  recipient_name: "",
  street: "",
  city: "",
  state: "",
  postal_code: "",
  country: "NG",
  phone: "",
};

export function AddressForm({ onSaved }: { onSaved: (address: Address) => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [states, setStates] = useState<State[]>([]);
  const [isDefault, setIsDefault] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (open && states.length === 0) {
      listStates().then(setStates).catch(() => undefined);
    }
  }, [open, states.length]);

  const rules = {
    label: (value: string) => (value.trim() ? undefined : "Give it a name, like Home or Shop."),
    recipient_name: validatePersonName,
    street: validateStreetAddress,
    city: validateCity,
    state: (value: string) => (value.trim() ? undefined : "Choose a state."),
    postal_code: validatePostalCode,
    phone: validatePhone,
  };

  function set(field: keyof typeof EMPTY, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: "" }));
  }

  function blur(field: keyof typeof rules) {
    const message = rules[field](form[field]);
    setFieldErrors((current) => ({ ...current, [field]: message ?? "" }));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");

    const problems = validateFields(rules, form);
    if (!isValid(problems)) {
      setFieldErrors(problems);
      document.getElementById(Object.keys(problems)[0]!)?.focus();
      return;
    }

    setBusy(true);
    try {
      const saved = await createAddress({ ...form, is_default: isDefault });
      onSaved(saved);
      setForm(EMPTY);
      setIsDefault(false);
      setOpen(false);
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.message);
        setFieldErrors(fromApiFieldErrors(caught.fieldErrors));
      } else {
        setError("Could not save that address.");
      }
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-full bg-action min-h-11 px-5 py-2.5 text-small font-semibold text-white hover:bg-action-hover"
      >
        Add an address
      </button>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-border p-4">
      {error && (
        <p role="alert" className="rounded-input bg-tone-danger-bg px-3 py-2 text-small text-tone-danger">
          {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Name for this address" name="label" value={form.label}
          onChange={(e) => set("label", e.target.value)} onBlur={() => blur("label")}
          error={fieldErrors.label} required placeholder="e.g. Home, Office, Mum's place" />

        <FormField label="Recipient" name="recipient_name" value={form.recipient_name}
          onChange={(e) => set("recipient_name", e.target.value)}
          onBlur={() => blur("recipient_name")} error={fieldErrors.recipient_name}
          required autoComplete="name" placeholder="e.g. Adaeze Okonkwo" />

        <FormField label="Street address" name="street" value={form.street}
          onChange={(e) => set("street", e.target.value)} onBlur={() => blur("street")}
          error={fieldErrors.street} required className="sm:col-span-2"
          autoComplete="street-address" placeholder="e.g. 12 Awolowo Road, Ikoyi" />

        <FormField label="City" name="city" value={form.city}
          onChange={(e) => set("city", e.target.value)} onBlur={() => blur("city")}
          error={fieldErrors.city} required autoComplete="address-level2"
          placeholder="e.g. Ikeja" />

        {/* A select, not free text: shipping is matched on the exact state
            name, so a saved typo would misprice every order made with it. */}
        {states.length > 0 ? (
          <FormSelect label="State" name="state" value={form.state}
            onChange={(e) => set("state", e.target.value)}
            options={[
              { value: "", label: "Choose a state" },
              ...states.map((entry) => ({ value: entry.name, label: entry.name })),
            ]}
            error={fieldErrors.state} required />
        ) : (
          <FormField label="State" name="state" value={form.state}
            onChange={(e) => set("state", e.target.value)} error={fieldErrors.state} required
            placeholder="e.g. Lagos" />
        )}

        <FormField label="Postal code (optional)" name="postal_code" value={form.postal_code}
          onChange={(e) => set("postal_code", e.target.value)} onBlur={() => blur("postal_code")}
          error={fieldErrors.postal_code} autoComplete="postal-code"
          placeholder="e.g. 100001 (optional)" />

        <FormField label="Phone" name="phone" type="tel" value={form.phone}
          onChange={(e) => set("phone", e.target.value)} onBlur={() => blur("phone")}
          error={fieldErrors.phone} required autoComplete="tel" placeholder="e.g. 08039876543" />
      </div>

      <label className="flex items-center gap-2 text-small text-body">
        <input
          type="checkbox"
          checked={isDefault}
          onChange={(event) => setIsDefault(event.target.checked)}
        />
        Use this one by default at checkout
      </label>

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy}
          className="flex items-center gap-2 rounded-full bg-action min-h-11 px-5 py-2.5 text-small font-semibold text-white hover:bg-action-hover disabled:opacity-60"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Save address
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-full min-h-11 px-5 py-2.5 text-small font-medium text-body hover:text-ink"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
