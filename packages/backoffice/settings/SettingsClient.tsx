"use client";

/**
 * The store's own levers: settings, delivery fees, tax.
 *
 * Categories moved to their own screen (`/admin/categories`, Phase 6 CMS-2):
 * they are content, which staff edit, and this screen is administrator-only.
 *
 * Every one of these was a Django Admin form, and Django Admin is off in
 * production — so the free-shipping threshold, the support phone number and
 * the delivery fee for every state were business decisions that needed a
 * developer.
 *
 * Two things the copy has to say out loud, because both are invisible:
 *
 *  * **The threshold is read by everything**, including the support chat. The
 *    two once disagreed at ₦80,000 and ₦200,000 because each had its own
 *    hardcoded copy; changing it here changes it everywhere at once.
 *  * **A shipping rule for a state that does not exist never applies.** The
 *    lookup is by exact name, so the customer is quietly charged the
 *    nationwide rate. The server refuses an unknown state — this says why
 *    before somebody types one.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import {
  createShippingRule,
  createTaxRule,
  deleteShippingRule,
  getSettings,
  listShippingRules,
  listTaxRules,
  updateSettings,
  updateTaxRule,
  type ShippingRule,
  type SiteSettings,
  type TaxRule,
} from "@kuyash/api/admin";
import { listStates, type State } from "@kuyash/api/applications";
import { DataScreen } from "../parts/DataScreen";
import { FormSection } from "../parts/FormSection";
import { Button, buttonClasses } from "@kuyash/ui/Button";
import { IconButton } from "@kuyash/ui/IconButton";
import { ConfirmDialog } from "@kuyash/ui/ConfirmDialog";
import { Field, Input } from "@kuyash/ui/Field";
import { FormField } from "@kuyash/ui/FormField";
import { FormSelect } from "@kuyash/ui/FormSelect";
import { formatPrice } from "@kuyash/ui/utils";
import { useAuth } from "@kuyash/auth/AuthContext";
import { holds } from "@kuyash/auth/abilities";

/** A whole number from a text box, or null when the box is empty. */
function wholeOrNull(text: string): number | null {
  const trimmed = text.trim();
  return trimmed === "" ? null : Number(trimmed);
}

/** A white panel with a heading and one line of help. */
function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-card bg-white p-6 shadow-card">
      <h2 className="mb-1 text-lead font-semibold text-ink">
        {title}
      </h2>
      <p className="mb-4 text-small text-body">{description}</p>
      {children}
    </section>
  );
}

/**
 * The date a current tax rate ends, asked for in place (it used to be the
 * browser's prompt). Cancel or Escape closes it and sends nothing.
 */
function EndRateForm({
  rule,
  busy,
  onEnd,
  onClose,
}: {
  rule: TaxRule;
  busy: boolean;
  onEnd: (date: string) => void;
  onClose: () => void;
}) {
  const [date, setDate] = useState("");

  return (
    <form
      aria-label={`End ${rule.name}`}
      onSubmit={(event) => {
        event.preventDefault();
        if (!date) return;
        onEnd(date);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
      className="mt-2 flex w-full flex-wrap items-end gap-3 rounded-card border border-border bg-canvas p-4"
    >
      <Field label="End date" id={`tax-end-${rule.id}`}>
        {/* Focus moves into the field when the form opens. */}
        <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} autoFocus />
      </Field>
      <Button type="submit" size="sm" disabled={busy}>
        End rate
      </Button>
      <Button variant="secondary" size="sm" onClick={onClose}>
        Cancel
      </Button>
    </form>
  );
}

export default function SettingsClient() {
  const { user } = useAuth();
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [rules, setRules] = useState<ShippingRule[]>([]);
  const [taxRules, setTaxRules] = useState<TaxRule[]>([]);
  const [states, setStates] = useState<State[]>([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [newRule, setNewRule] = useState({ name: "", state: "", flat_rate: "" });
  const [newTax, setNewTax] = useState({ name: "", rate: "", effective_from: "" });
  /** The tax rate whose end-date form is open, and the buttons that open them. */
  const [ending, setEnding] = useState<string | null>(null);
  /** The delivery-fee rule the delete dialog is asking about. */
  const [deleting, setDeleting] = useState<ShippingRule | null>(null);
  const endButtons = useRef<Record<string, HTMLButtonElement | null>>({});

  function closeEnding(id: string) {
    setEnding(null);
    endButtons.current[id]?.focus();
  }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [fetched, fetchedRules, fetchedTax] = await Promise.all([
        getSettings(),
        listShippingRules(),
        listTaxRules(),
      ]);
      setSettings(fetched);
      setRules(fetchedRules);
      setTaxRules(fetchedTax);
      setError("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load the settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    // Best-effort: the state select falls back to a text box if this fails.
    listStates().then(setStates).catch(() => undefined);
  }, [load]);

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setMessage("");
    try {
      await action();
      setMessage(success);
      void load();
    } catch (caught) {
      // The server's refusals here are specific and worth showing verbatim —
      // such as "we don't recognise that state".
      setError(caught instanceof ApiError ? caught.message : "That did not work.");
    } finally {
      setBusy(false);
    }
  }

  function field(key: keyof SiteSettings, value: string | boolean | number | null) {
    setSettings((current) => (current ? { ...current, [key]: value } : current));
  }

  // The menu hides this screen from staff; this covers a typed-in URL. The
  // API refuses staff writes here regardless (AZ-1).
  if (user && !holds(user, "settings.edit")) {
    return (
      <DataScreen
        title="Store settings"
        description="Prices, tax, shipping and store settings are changed by an administrator."
        loading={false}
        error=""
        message=""
      >
        <p className="rounded-card bg-white p-6 text-small text-body shadow-card">
          Only an administrator can change these settings.
        </p>
      </DataScreen>
    );
  }

  return (
    <DataScreen
      title="Store settings"
      description="Business levers. Everything here takes effect the moment it is saved."
      loading={loading}
      error={error}
      message={message}
    >
      <div className="space-y-6">
        {settings && (
          <Section
            title="The shop"
            description="The free-delivery threshold is read by checkout, the quote endpoint and the support chat. They once quoted different figures because each had its own copy."
          >

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Free delivery over (₦)"
                name="free_shipping_threshold"
                value={settings.free_shipping_threshold}
                onChange={(e) => field("free_shipping_threshold", e.target.value)}
              />
              <FormField
                label="Support phone"
                name="support_phone"
                type="tel"
                value={settings.support_phone}
                onChange={(e) => field("support_phone", e.target.value)}
                placeholder="e.g. 08039876543"
              />
              <FormField
                label="Support email"
                name="support_email"
                type="email"
                value={settings.support_email}
                onChange={(e) => field("support_email", e.target.value)}
              />
              <FormField
                label="Address"
                name="address"
                value={settings.address}
                onChange={(e) => field("address", e.target.value)}
                placeholder="Where customers can find the farm"
              />
              <FormField
                label="Opening hours"
                name="opening_hours"
                value={settings.opening_hours}
                onChange={(e) => field("opening_hours", e.target.value)}
                placeholder="e.g. Mon - Fri: 8:00 AM - 6:00 PM"
              />
              <FormField
                label="Delivery days"
                name="delivery_days"
                value={settings.delivery_days}
                onChange={(e) => field("delivery_days", e.target.value)}
                placeholder="e.g. Tuesdays and Fridays, 9am to 5pm"
              />
              <FormField
                label="WhatsApp number"
                name="whatsapp_number"
                type="tel"
                value={settings.whatsapp_number}
                onChange={(e) => field("whatsapp_number", e.target.value)}
                placeholder="e.g. +2349028991521"
              />
              <FormField
                label="Map link"
                name="map_url"
                value={settings.map_url}
                onChange={(e) => field("map_url", e.target.value)}
                placeholder="https://maps.google.com/…"
              />
              <FormField
                label="Cart holds stock for (minutes)"
                name="reservation_minutes"
                type="number"
                value={String(settings.reservation_minutes)}
                onChange={(e) => field("reservation_minutes", Number(e.target.value))}
              />
              <FormField
                label="Registration (RC) number"
                name="registration_number"
                value={settings.registration_number}
                onChange={(e) => field("registration_number", e.target.value)}
                placeholder="e.g. RC 1234567"
              />
              <FormField
                label="Reconciliation report to"
                name="reconciliation_report_to"
                type="email"
                value={settings.reconciliation_report_to}
                onChange={(e) => field("reconciliation_report_to", e.target.value)}
                placeholder="the person who checks payments"
              />
            </div>

            {/* Farm facts (HN-1): every page reads these, and a fact left
                empty is shown nowhere, so a blank box saves as "not set". */}
            <FormSection
              title="Farm facts"
              description="Shown on the home page, About, the sign-in page and the academy. Leave a box empty and it is not shown anywhere."
              className="mt-6 border border-border p-4 shadow-none"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  label="Farm size (hectares)"
                  name="farm_size_hectares"
                  value={settings.farm_size_hectares ?? ""}
                  onChange={(e) => field("farm_size_hectares", e.target.value.trim() || null)}
                />
                <FormField
                  label="Area in use (hectares)"
                  name="area_in_use_hectares"
                  value={settings.area_in_use_hectares ?? ""}
                  onChange={(e) => field("area_in_use_hectares", e.target.value.trim() || null)}
                />
                <FormField
                  label="Team size"
                  name="team_size"
                  value={settings.team_size === null ? "" : String(settings.team_size)}
                  onChange={(e) => field("team_size", wholeOrNull(e.target.value))}
                />
                <FormField
                  label="Screen houses"
                  name="screen_houses"
                  value={settings.screen_houses === null ? "" : String(settings.screen_houses)}
                  onChange={(e) => field("screen_houses", wholeOrNull(e.target.value))}
                />
                <FormField
                  label="People trained by the academy"
                  name="people_trained"
                  value={settings.people_trained === null ? "" : String(settings.people_trained)}
                  onChange={(e) => field("people_trained", wholeOrNull(e.target.value))}
                />
                <FormField
                  label="Academy certification"
                  name="certification"
                  value={settings.certification}
                  onChange={(e) => field("certification", e.target.value)}
                  placeholder="e.g. NABTEB"
                />
              </div>
            </FormSection>

            <p className="mt-2 text-caption text-body">
              Too short and a customer loses their cart while finding their card. Too long and
              abandoned checkouts hold stock nobody else can buy.
            </p>
            <p className="mt-2 text-caption text-body">
              The registration number is shown in the footer and the terms; left empty, nothing is
              shown. The reconciliation report compares each day&rsquo;s Paystack payments with the
              shop&rsquo;s records and is emailed to that address every morning, even when nothing
              is wrong; left empty, nobody receives it.
            </p>

            <div className="mt-4 flex flex-wrap gap-4">
              <label className="flex min-h-11 items-center gap-2 text-small text-ink">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-action"
                  checked={settings.cod_enabled}
                  onChange={(e) => field("cod_enabled", e.target.checked)}
                />
                Offer cash on delivery
              </label>
              <label className="flex min-h-11 items-center gap-2 text-small text-ink">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-action"
                  checked={settings.guest_checkout_enabled}
                  onChange={(e) => field("guest_checkout_enabled", e.target.checked)}
                />
                Allow checkout without an account
              </label>
            </div>

            {settings.cod_enabled && (
              // Found in local testing on 7 December 2026: delivered cash
              // orders stay unpaid and keep their stock reserved, because
              // recording the cash (COD settlement) does not exist yet.
              <div
                role="note"
                aria-label="Cash on delivery"
                className="mt-3 rounded-input bg-tone-warning-bg px-4 py-3 text-small text-tone-warning"
              >
                <strong>Cash collection is not built yet.</strong> A delivered cash order is never
                marked paid, so its stock stays reserved and cannot be sold again. Leave this off
                until recording cash payments is in place.
              </div>
            )}

            <Button
              size="sm"
              className="mt-4"
              loading={busy}
              onClick={() =>
                void run(
                  () =>
                    updateSettings({
                      free_shipping_threshold: settings.free_shipping_threshold,
                      support_phone: settings.support_phone,
                      support_email: settings.support_email,
                      address: settings.address,
                      opening_hours: settings.opening_hours,
                      delivery_days: settings.delivery_days,
                      whatsapp_number: settings.whatsapp_number,
                      map_url: settings.map_url,
                      farm_size_hectares: settings.farm_size_hectares,
                      area_in_use_hectares: settings.area_in_use_hectares,
                      team_size: settings.team_size,
                      screen_houses: settings.screen_houses,
                      people_trained: settings.people_trained,
                      certification: settings.certification,
                      reservation_minutes: settings.reservation_minutes,
                      cod_enabled: settings.cod_enabled,
                      guest_checkout_enabled: settings.guest_checkout_enabled,
                      registration_number: settings.registration_number,
                      reconciliation_report_to: settings.reconciliation_report_to,
                    }),
                  "Saved. This is live everywhere now.",
                )
              }
            >
              Save settings
            </Button>
          </Section>
        )}

        <Section
          title="Delivery fees"
          description="A rule with no state is the nationwide fallback. A rule naming a state only applies if that state matches exactly — which is why it is chosen from a list rather than typed."
        >
          <ul className="mb-4 divide-y divide-border">
            {rules.map((rule) => (
              <li key={rule.id} className="flex items-center justify-between gap-3 py-2 text-small">
                <span>
                  <strong className="font-semibold text-ink">{rule.name}</strong>{" "}
                  <span className="text-body">
                    {rule.state || "nationwide"} · {formatPrice(rule.flat_rate)}
                  </span>
                </span>
                <IconButton
                  icon={Trash2}
                  label={`Delete ${rule.name}`}
                  tone="danger"
                  onClick={() => setDeleting(rule)}
                />
              </li>
            ))}
            {rules.length === 0 && (
              <li className="py-2 text-small text-body">
                No rules yet — every order uses the nationwide default.
              </li>
            )}
          </ul>

          <div className="flex flex-wrap items-end gap-3">
            <FormField
              label="Name"
              name="rule_name"
              value={newRule.name}
              onChange={(e) => setNewRule({ ...newRule, name: e.target.value })}
              placeholder="e.g. Lagos same-day"
            />
            {states.length > 0 ? (
              <FormSelect
                label="State"
                name="rule_state"
                value={newRule.state}
                onChange={(e) => setNewRule({ ...newRule, state: e.target.value })}
                options={[
                  { value: "", label: "Nationwide" },
                  ...states.map((entry) => ({ value: entry.name, label: entry.name })),
                ]}
              />
            ) : (
              <FormField
                label="State"
                name="rule_state"
                value={newRule.state}
                onChange={(e) => setNewRule({ ...newRule, state: e.target.value })}
              />
            )}
            <FormField
              label="Fee (₦)"
              name="rule_rate"
              value={newRule.flat_rate}
              onChange={(e) => setNewRule({ ...newRule, flat_rate: e.target.value })}
              placeholder="e.g. 2000.00"
            />
            <Button
              size="sm"
              disabled={busy || !newRule.name || !newRule.flat_rate}
              onClick={() =>
                void run(async () => {
                  await createShippingRule(newRule);
                  setNewRule({ name: "", state: "", flat_rate: "" });
                }, "Rule added.")
              }
            >
              <Plus className="h-4 w-4" aria-hidden /> Add rule
            </Button>
          </div>
        </Section>

        <Section
          title="Tax"
          description="Rates are dated, because an order placed last year was taxed at last year’s rate and its total has to keep reconciling. To retire a rate, give it an end date — deleting it leaves historic orders with a figure nothing explains."
        >
          <ul className="mb-4 divide-y divide-border">
            {taxRules.map((rule) => (
              <li key={rule.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-small">
                <span>
                  <strong className="font-semibold text-ink">{rule.name}</strong>{" "}
                  <span className="text-body">
                    {/* Stored as a fraction; shown as the percentage people
                        talk in, so nobody enters 7.5 meaning 750%. */}
                    {(Number(rule.rate) * 100).toFixed(2)}% · from{" "}
                    {new Date(rule.effective_from).toLocaleDateString("en-NG")}
                    {rule.effective_to
                      ? ` to ${new Date(rule.effective_to).toLocaleDateString("en-NG")}`
                      : " · current"}
                  </span>
                </span>
                {!rule.effective_to && (
                  <button
                    type="button"
                    ref={(node) => {
                      endButtons.current[rule.id] = node;
                    }}
                    aria-expanded={ending === rule.id}
                    onClick={() => setEnding((open) => (open === rule.id ? null : rule.id))}
                    className={buttonClasses({ variant: "secondary", size: "sm" })}
                  >
                    End it
                  </button>
                )}
                {ending === rule.id && (
                  <EndRateForm
                    rule={rule}
                    busy={busy}
                    onClose={() => closeEnding(rule.id)}
                    onEnd={(ends) => {
                      setEnding(null);
                      void run(
                        () => updateTaxRule(rule.id, { effective_to: ends }),
                        "Rate end-dated. Historic orders keep the figure they were taxed at.",
                      );
                    }}
                  />
                )}
              </li>
            ))}
            {taxRules.length === 0 && (
              <li className="py-2 text-small text-body">No tax rate configured.</li>
            )}
          </ul>

          <div className="flex flex-wrap items-end gap-3">
            <FormField
              label="Name"
              name="tax_name"
              value={newTax.name}
              onChange={(e) => setNewTax({ ...newTax, name: e.target.value })}
              placeholder="e.g. VAT"
            />
            <FormField
              label="Rate (%)"
              name="tax_rate"
              value={newTax.rate}
              onChange={(e) => setNewTax({ ...newTax, rate: e.target.value })}
              placeholder="e.g. 7.5"
            />
            <FormField
              label="Applies from"
              name="tax_from"
              type="text"
              value={newTax.effective_from}
              onChange={(e) => setNewTax({ ...newTax, effective_from: e.target.value })}
              placeholder="YYYY-MM-DD, e.g. 2026-01-01"
            />
            <Button
              size="sm"
              disabled={busy || !newTax.name || !newTax.rate || !newTax.effective_from}
              onClick={() =>
                void run(async () => {
                  await createTaxRule({
                    name: newTax.name,
                    // Typed as a percentage, stored as a fraction. The server
                    // refuses anything above 1, so 7.5 would be rejected — but
                    // converting here means nobody has to know that.
                    rate: String(Number(newTax.rate) / 100),
                    effective_from: newTax.effective_from,
                  });
                  setNewTax({ name: "", rate: "", effective_from: "" });
                }, "Tax rate added.")
              }
            >
              <Plus className="h-4 w-4" aria-hidden /> Add rate
            </Button>
          </div>
        </Section>
      </div>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this delivery fee?"
        description={
          deleting &&
          `Delete ${deleting.name} (${deleting.state || "nationwide"}, ${formatPrice(deleting.flat_rate)})? Orders already placed keep the fee they were charged.`
        }
        confirmLabel="Delete rule"
        destructive
        busy={busy}
        onConfirm={() => {
          const target = deleting;
          if (!target) return;
          void run(() => deleteShippingRule(target.id), "Rule removed.").finally(() => setDeleting(null));
        }}
        onCancel={() => setDeleting(null)}
      />
    </DataScreen>
  );
}
