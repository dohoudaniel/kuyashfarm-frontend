"use client";

/**
 * Creating and editing a product.
 *
 * Laid out as the SA-7 mockup's editor (built in SA-8d): the fields people
 * change most first, the product page's details below, and a save bar that
 * counts unsaved changes, with Discard.
 *
 * Note what is **absent**: any stock field. Stock belongs to the append-only
 * ledger and is reached through Restock and Adjust on the inventory screen, so
 * every unit that ever existed has a movement explaining where it came from. A
 * quantity box here would be the first hole in that, and it is exactly the box
 * somebody would expect to find.
 *
 * The owner confirmed this for the redesign (SA-8d): the mockup's stepper is
 * not built. The current quantity is shown, read-only, because whoever is editing a
 * product usually wants to know it — and being able to see a number you cannot
 * type into says more clearly than any label that it is derived.
 */

import { useState, type ReactNode } from "react";
import Link from "next/link";

import { Button } from "@kuyash/ui/Button";
import { Field, Input, Select } from "@kuyash/ui/Field";
import { FormField } from "@kuyash/ui/FormField";
import { FormTextarea } from "@kuyash/ui/FormTextarea";
import { ApiError } from "@kuyash/api/client";
import { useAuth } from "@kuyash/auth/AuthContext";
import { holds } from "@kuyash/auth/abilities";
import { formatPrice } from "@kuyash/ui/utils";
import {
  createProduct,
  updateProduct,
  uploadProductImage,
  type ProductInput,
  type StaffCategory,
  type StaffProduct,
} from "@kuyash/api/admin";
import { AffixInput } from "../parts/AffixInput";
import { unitSuffix } from "../parts/money";
import { SaveBar } from "../parts/SaveBar";
import { Switch } from "../parts/Switch";
import { useBackofficeRouting } from "../routing";
import { PhotoPicker, type StagedPhoto } from "./PhotoPicker";
import {
  fromApiFieldErrors,
  isValid,
  validateFields,
  validateMeaningfulText,
  type FieldErrors,
} from "@kuyash/site-kit/lib/validation";

const EMPTY: ProductInput = {
  sku: "",
  name: "",
  category: "",
  unit: "",
  base_price: "",
  description: "",
  long_description: "",
  origin: "",
  size: "",
  freshness: "",
  storage: "",
  is_active: true,
};

interface Props {
  /** Absent when creating. */
  product?: StaffProduct;
  categories: StaffCategory[];
  /**
   * `note` carries what happened to the photographs, because the caller shows
   * the banner and only this component knows how many uploaded.
   *
   * It is separate from throwing on failure for a reason that matters: by the
   * time an upload can fail, **the product already exists on the server**. A
   * thrown error would leave the form open over a product that had been
   * created, and pressing the button again would try to create it a second
   * time and fail on the duplicate SKU — with the first, real product still
   * sitting there unphotographed and unmentioned.
   */
  onSaved: (product: StaffProduct, note?: string) => void;
  onCancel: () => void;
}

/**
 * **This component is mounted under a `key`** — see `ProductImagesClient`, which
 * passes the product's slug, or `"new"`. Switching what is being edited
 * therefore remounts it and everything below starts empty.
 *
 * It used to reset itself in an effect on `[product]` instead, and that had a
 * real hole in it that only appeared once this form held staged photographs:
 * the effect reset the *fields*, because those were all there was to reset.
 * Choose three photographs while editing tilapia, press Cancel, press New
 * product — the same component instance stays mounted, the effect refills the
 * fields, and the three tilapia photographs are still staged, ready to be
 * uploaded onto whatever is created next. A remount cannot have that class of
 * bug, and it does not need a line adding to it every time this form gains a
 * piece of state.
 */
export function ProductForm({ product, categories, onSaved, onCancel }: Props) {
  // Prices are an administrator's (AZ-1); the API refuses anyone else. The
  // running-low alert needs `inventory.manage` (SA-8a.8).
  const { user } = useAuth();
  const canSetPrice = holds(user, "catalog.set_price");
  const canSetAlert = !!product && holds(user, "inventory.manage");
  const { href } = useBackofficeRouting();

  /** As the server last gave it; what differs from it is what is sent. */
  const [initial, setInitial] = useState<ProductInput>(() => (product ? fromProduct(product) : EMPTY));
  const [initialAlert, setInitialAlert] = useState(product ? String(product.low_stock_threshold) : "");
  const [form, setForm] = useState<ProductInput>(initial);
  const [alert, setAlert] = useState(initialAlert);
  const [photos, setPhotos] = useState<StagedPhoto[]>([]);
  const [busy, setBusy] = useState(false);
  /** What the button says while it works — creating, then uploading which one. */
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  /** Whether a field differs from what was loaded. Only an edit has changes. */
  const changed = (field: keyof ProductInput) => !!product && form[field] !== initial[field];
  const alertChanged = canSetAlert && alert.trim() !== initialAlert;
  const changes = product
    ? (Object.keys(initial) as (keyof ProductInput)[]).filter((field) => changed(field)).length + (alertChanged ? 1 : 0)
    : 0;

  const rules = {
    name: (value: string) => validateMeaningfulText(value, { minimum: 2, field: "Name" }),
    sku: (value: string) => (value.trim() ? undefined : "Give it a SKU."),
    category: (value: string) => (value ? undefined : "Choose a category."),
    unit: (value: string) => (value.trim() ? undefined : "Per kg, per dozen, per litre…"),
    base_price: (value: string) => {
      if (!canSetPrice) return undefined;
      if (!value.trim()) return "Set a price.";
      // Money is a decimal string end to end; this only checks the shape.
      if (!/^\d+(\.\d{1,2})?$/.test(value.trim())) return "Use a number like 3500.00.";
      if (Number(value) <= 0) return "A price must be greater than zero.";
      return undefined;
    },
    low_stock_threshold: (value: string) =>
      !canSetAlert || /^\d+$/.test(value.trim()) ? undefined : "A whole number, 0 or more.",
  };

  function set(field: keyof ProductInput, value: string | boolean) {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: "" }));
  }

  function discard() {
    setForm(initial);
    setAlert(initialAlert);
    setFieldErrors({});
    setError("");
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");

    const problems = validateFields(rules, { ...form, low_stock_threshold: alert } as unknown as Record<string, string>);
    if (!isValid(problems)) {
      setFieldErrors(problems);
      document.getElementById(Object.keys(problems)[0]!)?.focus();
      return;
    }

    setBusy(true);

    // ── 1. The product ───────────────────────────────────────────────────
    // On its own, because everything after this point happens to a product
    // that exists, and must not be able to send us back here.
    let saved: StaffProduct;
    setStage(product ? "Saving…" : "Creating…");
    try {
      if (product) {
        // Only what was changed here: sending the rest would undo what
        // somebody else changed since this page opened (A4 BIZ-8). Staff
        // cannot change a price, nor the alert without managing stock, so
        // neither is sent for them.
        const payload: ProductInput = Object.fromEntries(
          Object.entries(form).filter(([field]) => changed(field as keyof ProductInput)),
        );
        if (!canSetPrice) delete payload.base_price;
        if (alertChanged) payload.low_stock_threshold = Number(alert.trim());
        saved = await updateProduct(product.slug, payload);
        setInitial(fromProduct(saved));
        setForm(fromProduct(saved));
        setInitialAlert(String(saved.low_stock_threshold));
        setAlert(String(saved.low_stock_threshold));
      } else {
        saved = await createProduct(form);
      }
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.message);
        setFieldErrors(fromApiFieldErrors(caught.fieldErrors));
      } else {
        setError("Could not save that product.");
      }
      setBusy(false);
      setStage("");
      return;
    }

    // ── 2. The photographs ───────────────────────────────────────────────
    const note = photos.length ? await uploadStaged(saved) : undefined;

    setBusy(false);
    setStage("");
    onSaved(saved, note);
  }

  /**
   * Upload the staged photographs against the product that now exists.
   *
   * **Sequential, never `Promise.all`.** Each upload asks the server what is
   * already there to decide whether it is the first — and therefore the
   * primary, card image. Fired together, they all read an empty gallery, and
   * which one ends up on the card becomes a race between four HTTP requests.
   * Sequential also means the order shown in the picker is the order stored.
   *
   * **A failure here never rethrows.** The product has already been created.
   * Reporting this as a failed save would be a lie, and would invite a second
   * press of a button that can now only fail on a duplicate SKU — while the
   * real product sits in the catalogue with no photograph and nothing said
   * about it. So it returns a sentence instead, and the caller shows it and
   * opens the product's editor, where the remaining files can be retried.
   */
  async function uploadStaged(saved: StaffProduct): Promise<string> {
    let uploaded = 0;

    for (const [index, photo] of photos.entries()) {
      setStage(`Uploading ${index + 1} of ${photos.length}…`);
      try {
        await uploadProductImage(saved.slug, photo.file, { altText: saved.name });
        uploaded += 1;
      } catch (caught) {
        const why = caught instanceof ApiError ? caught.message : "the upload failed";
        return uploaded === 0
          ? `${saved.name} was created, but no photograph could be uploaded — ${why}. Add them in its photos.`
          : `${saved.name} was created with ${uploaded} of ${photos.length} photographs — ${why}. Add the rest in its photos.`;
      }
    }

    return `${saved.name} created with ${uploaded} photograph${uploaded === 1 ? "" : "s"}.`;
  }

  const unit = form.unit?.trim() ?? "";

  return (
    <form onSubmit={onSubmit} aria-label={product ? `Edit ${product.name}` : "New product"}>
      <div className="space-y-6 p-4 min-[760px]:p-6">
        {!product && <h2 className="text-lead font-semibold text-ink">New product</h2>}

        {error && (
          <p role="alert" className="rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
            {error}
          </p>
        )}

        {/* Creating only. While editing, the photos above this form are the
            real gallery: it can replace, re-primary and delete images that
            already exist, none of which a staging list can do. */}
        {!product && <PhotoPicker photos={photos} onChange={setPhotos} disabled={busy} />}

        <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
          <Field label={<Changed text="Name" on={changed("name")} />} id="name" error={fieldErrors.name} required>
            <Input name="name" value={form.name ?? ""} onChange={(e) => set("name", e.target.value)} />
          </Field>

          <Field
            label={<Changed text="Category" on={changed("category")} />}
            id="category"
            error={fieldErrors.category}
            required
          >
            <Select name="category" value={form.category ?? ""} onChange={(e) => set("category", e.target.value)}>
              <option value="">Choose a category</option>
              {categories.map((entry) => (
                <option key={entry.slug} value={entry.slug}>
                  {entry.name}
                </option>
              ))}
            </Select>
          </Field>

          {canSetPrice ? (
            <Field
              label={<Changed text="Price" on={changed("base_price")} />}
              id="base_price"
              error={fieldErrors.base_price}
              hint={
                changed("base_price") && initial.base_price ? `Was ${formatPrice(initial.base_price)}.` : undefined
              }
              required
            >
              <AffixInput
                name="base_price"
                inputMode="decimal"
                prefix="₦"
                suffix={unit ? unitSuffix(unit) : undefined}
                value={form.base_price ?? ""}
                onChange={(e) => set("base_price", e.target.value)}
                placeholder="3500.00"
              />
            </Field>
          ) : (
            <ReadOnly label="Price" note="Only an administrator can change prices.">
              {form.base_price ? formatPrice(form.base_price) : "Not set"}
            </ReadOnly>
          )}

          <Field
            label={<Changed text="What one unit is" on={changed("unit")} />}
            id="unit"
            error={fieldErrors.unit}
            required
          >
            <Input
              name="unit"
              value={form.unit ?? ""}
              onChange={(e) => set("unit", e.target.value)}
              placeholder="per kg, crate of 30, bunch"
            />
          </Field>

          {/* Shown, not editable (owner, SA-8d). Stock is the ledger's:
              Restock and Adjust on the inventory screen are the only ways in,
              so that every unit has a movement explaining it. */}
          {product && (
            <ReadOnly
              label="In stock"
              note={
                <>
                  {/* The list shows what is free to sell; say why the two differ. */}
                  {product.quantity_available !== product.quantity_on_hand &&
                    `${product.quantity_available} free to sell, the rest held for orders. `}
                  <Link href={href("/inventory")} className="font-semibold text-label underline-offset-4 hover:underline">
                    Restock or adjust on the inventory screen
                  </Link>
                </>
              }
            >
              <span className="tabular-nums">{product.quantity_on_hand}</span>
              <span className="ml-1.5 text-small text-body">on hand</span>
            </ReadOnly>
          )}

          {product &&
            (canSetAlert ? (
              <Field
                label={<Changed text="Running-low alert" on={alertChanged} />}
                id="low_stock_threshold"
                error={fieldErrors.low_stock_threshold}
                hint="Listed as running low at this many or fewer."
              >
                <Input
                  name="low_stock_threshold"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  value={alert}
                  onChange={(e) => {
                    setAlert(e.target.value);
                    setFieldErrors((current) => ({ ...current, low_stock_threshold: "" }));
                  }}
                  className="tabular-nums"
                />
              </Field>
            ) : (
              <ReadOnly label="Running-low alert" note="Changed by someone who manages stock.">
                <span className="tabular-nums">{product.low_stock_threshold}</span>
              </ReadOnly>
            ))}

          <Switch
            className="sm:col-span-2"
            label="Show on the shop"
            description="Hidden products stay in past orders and reports."
            checked={form.is_active ?? true}
            onChange={(on) => set("is_active", on)}
          />
        </div>

        {/* The product page's own words. Buyer facts (SH-1) are optional: the
            page shows only the ones filled in, so leave one empty rather than
            guess. */}
        <fieldset className="grid min-w-0 grid-cols-1 gap-x-5 gap-y-4 border-t border-border pt-5 sm:grid-cols-2">
          <legend className="float-left mb-1 w-full text-base font-semibold text-ink sm:col-span-2">
            On the product page
          </legend>
          <FormField label="SKU" name="sku" value={form.sku ?? ""}
            onChange={(e) => set("sku", e.target.value)} error={fieldErrors.sku} required
            placeholder="e.g. VEG-019" />
          <FormField label="Short description" name="description" value={form.description ?? ""}
            onChange={(e) => set("description", e.target.value)}
            placeholder="One line for the product card" />
          <div className="sm:col-span-2">
            <FormTextarea label="Full description" name="long_description"
              value={form.long_description ?? ""} rows={4} maxLength={2000}
              onChange={(e) => set("long_description", e.target.value)} />
          </div>
          <FormField label="Where it comes from (optional)" name="origin" value={form.origin ?? ""}
            onChange={(e) => set("origin", e.target.value)}
            placeholder="e.g. Our ponds, Uke Karu" />
          <FormField label="Size or weight (optional)" name="size" value={form.size ?? ""}
            onChange={(e) => set("size", e.target.value)}
            placeholder="e.g. 1.2 to 1.5 kg each" />
          <FormField label="Freshness (optional)" name="freshness" value={form.freshness ?? ""}
            onChange={(e) => set("freshness", e.target.value)}
            placeholder="e.g. Harvested the day before delivery" />
          <FormField label="Storage (optional)" name="storage" value={form.storage ?? ""}
            onChange={(e) => set("storage", e.target.value)}
            placeholder="e.g. Refrigerate; use within 3 days" />
        </fieldset>

        {!product && (
          <p className="text-caption text-body">
            The product starts with no stock. Add some on the inventory screen once it has arrived, so every
            unit has a ledger entry explaining where it came from.
          </p>
        )}
      </div>

      <SaveBar
        changes={changes}
        idle={product ? "No unsaved changes" : undefined}
        label={product ? "Unsaved changes" : "Create the product"}
        // Above the phone tab bar, at the bottom of the window on a desk.
        className="sticky bottom-18 z-10 min-[760px]:bottom-0"
      >
        {product ? (
          <Button variant="quiet" size="sm" disabled={busy || changes === 0} onClick={discard}>
            Discard
          </Button>
        ) : (
          <Button variant="quiet" size="sm" disabled={busy} onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="sm" loading={busy}>
          {/* The stage, not just a spinner. Creating a product with four
              photographs on a slow connection is a long wait, and a button
              that says only "Create product" for twenty seconds is one
              somebody presses again. */}
          {busy && stage ? stage : product ? "Save product" : "Create product"}
        </Button>
      </SaveBar>
    </form>
  );
}

function fromProduct(product: StaffProduct): ProductInput {
  return {
    sku: product.sku,
    name: product.name,
    category: product.category,
    unit: product.unit,
    base_price: product.base_price,
    description: product.description,
    long_description: product.long_description,
    origin: product.origin,
    size: product.size,
    freshness: product.freshness,
    storage: product.storage,
    is_active: product.is_active,
  };
}

/** A label with the mockup's "Changed" mark once its field differs from what was loaded. */
function Changed({ text, on }: { text: string; on: boolean }) {
  return (
    <>
      {text}
      {on && <span className="ml-2 text-caption font-semibold text-tone-warning">Changed</span>}
    </>
  );
}

/** A figure shown where a field would be, for what this person cannot change here. */
function ReadOnly({ label, note, children }: { label: string; note: ReactNode; children: ReactNode }) {
  return (
    <div>
      <span className="mb-2 block text-small font-medium text-ink">{label}</span>
      <p className="flex min-h-11 items-center rounded-input bg-canvas px-4 py-2.5 text-base text-ink">{children}</p>
      <p className="mt-1 text-caption text-body">{note}</p>
    </div>
  );
}
