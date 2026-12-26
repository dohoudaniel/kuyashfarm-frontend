"use client";

/**
 * Bulk pricing for one product.
 *
 * The endpoints for this existed and nothing reached them, so break-points
 * could be seeded but never changed — a wholesaler's price was effectively
 * fixed at whatever the migration said. That matters more here than it would
 * in most shops: bulk pricing *is* the wholesale proposition, and the whole
 * application-and-approval flow exists to put customers onto it.
 *
 * **Nothing here computes a price.** `catalog.services.price_for` is the one
 * place that decides what a given caller pays, and it reads these rows. A
 * preview rendered in this panel would be a second implementation of the
 * pricing rules, and the first thing to drift.
 *
 * Two server constraints are surfaced rather than discovered:
 *
 * - **A tier starts at 2.** A "bulk" price for one unit is just a different
 *   base price, and the database has a check constraint refusing it.
 * - **One row per quantity per audience.** `(product, min_quantity,
 *   applies_to)` is unique, so a second tier at the same break-point is a 400.
 *   Saying so up front is kinder than letting somebody type it twice.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import { useAuth } from "@kuyash/auth/AuthContext";
import { holds } from "@kuyash/auth/abilities";
import { createTier, deleteTier, listTiers, updateTier, type BulkTier } from "@kuyash/api/admin";
import { formatPrice } from "@kuyash/ui/utils";
import { Button } from "@kuyash/ui/Button";
import { IconButton } from "@kuyash/ui/IconButton";
import { ConfirmDialog } from "@kuyash/ui/ConfirmDialog";
import { Field, Input, Select } from "@kuyash/ui/Field";

/** `PricingAudience`, copied from `catalog.models`. */
const AUDIENCES = [
  { value: "BOTH", label: "Wholesale and distributor" },
  { value: "WHOLESALE", label: "Wholesale only" },
  { value: "DISTRIBUTOR", label: "Distributor only" },
];

function audienceLabel(value: string): string {
  return AUDIENCES.find((entry) => entry.value === value)?.label ?? value;
}

export function BulkTiers({ slug, unit }: { slug: string; unit: string }) {
  const [tiers, setTiers] = useState<BulkTier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  /** The tier the delete dialog is asking about. */
  const [removing, setRemoving] = useState<BulkTier | null>(null);

  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState("");
  const [audience, setAudience] = useState("BOTH");
  /** The tier in the form, when it is there to be changed (A4 FE-28). */
  const [editing, setEditing] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);

  function edit(tier: BulkTier) {
    setEditing(tier.id);
    setQuantity(String(tier.min_quantity));
    setPrice(tier.price_per_unit);
    setAudience(tier.applies_to);
    form.current?.querySelector("input")?.focus();
  }

  function close() {
    setEditing(null);
    setQuantity("");
    setPrice("");
  }

  // Bulk prices are an administrator's (AZ-1). Staff see them, read-only.
  const { user } = useAuth();
  const canEdit = holds(user, "catalog.set_price");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setTiers(await listTiers(slug));
      setError("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load bulk pricing.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");

    const min = Number(quantity);
    if (!Number.isInteger(min) || min < 2) {
      setError("A bulk tier starts at 2 or more. Below that, change the product's base price.");
      return;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(price.trim())) {
      setError("Use a price like 3200.00.");
      return;
    }

    setBusy(true);
    try {
      const input = {
        min_quantity: min,
        // A decimal string, not a Number — see the money note in lib/api/admin.
        price_per_unit: price.trim(),
        applies_to: audience,
      };
      await (editing ? updateTier(slug, editing, input) : createTier(slug, input));
      close();
      void load();
    } catch (caught) {
      // A duplicate break-point is the likely refusal, and the server says so
      // better than a guess here would.
      setError(caught instanceof ApiError ? caught.message : "Could not save that tier.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(tier: BulkTier) {
    setBusy(true);
    setError("");
    try {
      await deleteTier(slug, tier.id);
      if (tier.id === editing) close();
      void load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not remove that tier.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-8 border-t border-border pt-6">
      <h3 className="text-base font-semibold text-ink">Bulk pricing</h3>
      <p className="mt-1 text-small text-body">
        What approved wholesale and distributor accounts pay at quantity. Retail customers are never
        affected by these.
      </p>

      {error && (
        <p role="alert" className="mt-3 rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
          {error}
        </p>
      )}

      {loading ? (
        <Loader2 aria-label="Loading" className="mt-4 h-5 w-5 animate-spin text-body" />
      ) : tiers.length === 0 ? (
        <p className="mt-4 rounded-input border border-dashed border-control py-6 text-center text-small text-body">
          No bulk pricing. Wholesale accounts pay the base price for this product.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-border rounded-input border border-border">
          {tiers.map((tier) => (
            <li key={tier.id} className="flex items-center justify-between gap-3 px-4 py-1.5">
              <span className="text-small text-ink">
                <strong className="font-semibold">{tier.min_quantity}+</strong> {unit || "units"} —{" "}
                {formatPrice(tier.price_per_unit)} each
                <span className="block text-caption text-body">
                  {audienceLabel(tier.applies_to)}
                </span>
              </span>
              {canEdit && (
                <span className="flex shrink-0">
                  <IconButton
                    icon={Pencil}
                    label={`Edit the ${tier.min_quantity}+ tier`}
                    disabled={busy}
                    onClick={() => edit(tier)}
                  />
                  <IconButton
                    icon={Trash2}
                    label={`Remove the ${tier.min_quantity}+ tier`}
                    tone="danger"
                    disabled={busy}
                    onClick={() => setRemoving(tier)}
                  />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {canEdit ? (
        <form ref={form} onSubmit={(event) => void save(event)} className="mt-4 flex flex-wrap items-end gap-2">
          <Field label="From quantity" id="tier-quantity" className="w-28">
            <Input
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              inputMode="numeric"
              placeholder="e.g. 10"
            />
          </Field>
          <Field label="Price each (₦)" id="tier-price" className="w-36">
            <Input
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              inputMode="decimal"
              placeholder="e.g. 3200.00"
            />
          </Field>
          <Field label="Applies to" id="tier-audience">
            <Select value={audience} onChange={(event) => setAudience(event.target.value)} options={AUDIENCES} />
          </Field>
          <Button type="submit" variant="secondary" size="sm" disabled={busy}>
            {editing ? (
              "Save tier"
            ) : (
              <>
                <Plus aria-hidden className="h-4 w-4" /> Add tier
              </>
            )}
          </Button>
          {editing && (
            <Button variant="quiet" size="sm" onClick={close}>
              Cancel
            </Button>
          )}
        </form>
      ) : (
        <p className="mt-4 text-small text-body">Only an administrator can change bulk prices.</p>
      )}

      <ConfirmDialog
        open={removing !== null}
        title="Remove this tier?"
        description={
          removing &&
          `Remove the ${removing.min_quantity}+ tier at ${formatPrice(removing.price_per_unit)} each (${audienceLabel(removing.applies_to).toLowerCase()})?`
        }
        confirmLabel="Remove tier"
        destructive
        busy={busy}
        onConfirm={() => {
          const target = removing;
          if (!target) return;
          void remove(target).finally(() => setRemoving(null));
        }}
        onCancel={() => setRemoving(null)}
      />
    </section>
  );
}
