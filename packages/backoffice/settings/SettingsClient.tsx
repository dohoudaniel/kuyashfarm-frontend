"use client";

/**
 * Settings (spec 23 SA-7 mockup, built in SA-8d): the store's own levers.
 *
 * Sections with a contents list beside them. Every field of the store's
 * settings saves together, and a bar counts what is not saved yet, with
 * Discard. Delivery fees and tax rates are records of their own, so each
 * keeps its own add and end buttons. The owner kept every field the screen
 * had before the redesign, grouped into the mockup's sections, and delivery
 * days stay one line of text (SA-8d).
 *
 * Categories have their own screen (`/categories`, Phase 6 CMS-2): they are
 * content, which staff edit, and this screen is administrator-only.
 *
 * Every one of these was a Django Admin form, and Django Admin is off in
 * production — so the free-delivery threshold, the support phone number and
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

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Layers, Phone, Pencil, Plus, ReceiptText, Sprout, Trash2, Truck, UserCog, Percent } from "lucide-react";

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
  updateShippingRule,
  type ShippingRule,
  type SiteSettings,
  type TaxRule,
} from "@kuyash/api/admin";
import { listStates, type State } from "@kuyash/api/applications";
import { Button, buttonClasses } from "@kuyash/ui/Button";
import { IconButton } from "@kuyash/ui/IconButton";
import { ConfirmDialog } from "@kuyash/ui/ConfirmDialog";
import { Field, Input } from "@kuyash/ui/Field";
import { FormField } from "@kuyash/ui/FormField";
import { FormSelect } from "@kuyash/ui/FormSelect";
import { formatPrice } from "@kuyash/ui/utils";
import { useAuth } from "@kuyash/auth/AuthContext";
import { holds } from "@kuyash/auth/abilities";
import { farmFacts } from "@kuyash/site-kit/lib/facts";

import { AffixInput } from "../parts/AffixInput";
import { SaveBar } from "../parts/SaveBar";
import { Switch } from "../parts/Switch";
import { useBackofficeRouting } from "../routing";

/** The settings this screen saves together, in the order they are sent. */
const EDITABLE = [
  "delivery_days",
  "packing_cutoff",
  "free_shipping_threshold",
  "cod_enabled",
  "cod_max_order",
  "guest_checkout_enabled",
  "reservation_minutes",
  "support_phone",
  "support_email",
  "whatsapp_number",
  "address",
  "opening_hours",
  "map_url",
  "farm_size_hectares",
  "area_in_use_hectares",
  "team_size",
  "screen_houses",
  "people_trained",
  "certification",
  "registration_number",
  "reconciliation_report_to",
] as const;

type Editable = (typeof EDITABLE)[number];
type Draft = Pick<SiteSettings, Editable>;

/** The fields as the form holds them: the cut-off as "14:00", the input's own format. */
function draftOf(settings: SiteSettings): Draft {
  const draft = Object.fromEntries(EDITABLE.map((key) => [key, settings[key]])) as Draft;
  draft.packing_cutoff = settings.packing_cutoff ? settings.packing_cutoff.slice(0, 5) : null;
  return draft;
}

/** A whole number from a text box, or null when the box is empty. */
function wholeOrNull(text: string): number | null {
  const trimmed = text.trim();
  return trimmed === "" ? null : Number(trimmed);
}

const SECTIONS = [
  { id: "shop", title: "Shop and delivery", icon: Truck },
  { id: "contact", title: "Contact", icon: Phone },
  { id: "facts", title: "Farm facts", icon: Sprout },
  { id: "tax", title: "Tax", icon: Percent },
  { id: "records", title: "Records", icon: ReceiptText },
];

/** A section: its title and why on the left, its panels on the right (wide screens). */
function Section({
  id,
  title,
  why,
  children,
}: {
  id: string;
  title: string;
  why: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="grid scroll-mt-24 gap-4 border-b border-border pb-8 last:border-b-0 xl:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] xl:gap-8"
    >
      <div>
        <h2 id={`${id}-title`} className="text-lead font-semibold text-ink">
          {title}
        </h2>
        <p className="mt-1 max-w-[40ch] text-small text-body">{why}</p>
      </div>
      <div className="min-w-0 space-y-4">{children}</div>
    </section>
  );
}

function Panel({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="rounded-card border border-border bg-white p-4 shadow-card min-[760px]:p-6">
      {title && <h3 className="mb-3 text-base font-semibold text-ink">{title}</h3>}
      {children}
    </div>
  );
}

/** A label with the mockup's "Changed" mark once its field differs from what was saved. */
function Changed({ text, on }: { text: string; on: boolean }) {
  return (
    <>
      {text}
      {on && <span className="ml-2 text-caption font-semibold text-tone-warning">Changed</span>}
    </>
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

const NO_RULE = { name: "", state: "", flat_rate: "", free_threshold_override: "" };

export default function SettingsClient() {
  const { user } = useAuth();
  const { href } = useBackofficeRouting();
  /** What the server holds, and what the form shows. Their difference is the unsaved changes. */
  const [saved, setSaved] = useState<Draft | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [rules, setRules] = useState<ShippingRule[]>([]);
  const [taxRules, setTaxRules] = useState<TaxRule[]>([]);
  const [states, setStates] = useState<State[]>([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [newRule, setNewRule] = useState(NO_RULE);
  /** The rule in the form below the list, when it is there to be changed (A4 FE-28). */
  const [editingRule, setEditingRule] = useState<string | null>(null);
  const ruleForm = useRef<HTMLDivElement>(null);
  const [newTax, setNewTax] = useState({ name: "", rate: "", effective_from: "" });
  /** The tax rate whose end-date form is open, and the buttons that open them. */
  const [ending, setEnding] = useState<string | null>(null);
  /** The delivery-fee rule the delete dialog is asking about. */
  const [deleting, setDeleting] = useState<ShippingRule | null>(null);
  const endButtons = useRef<Record<string, HTMLButtonElement | null>>({});

  function editRule(rule: ShippingRule) {
    setEditingRule(rule.id);
    setNewRule({
      name: rule.name,
      state: rule.state,
      flat_rate: rule.flat_rate,
      free_threshold_override: rule.free_threshold_override ?? "",
    });
    ruleForm.current?.querySelector("input")?.focus();
  }

  function closeRule() {
    setEditingRule(null);
    setNewRule(NO_RULE);
  }

  function closeEnding(id: string) {
    setEnding(null);
    endButtons.current[id]?.focus();
  }

  /** Delivery fees and tax rates, reloaded after each change to them; the form is left alone. */
  const loadRecords = useCallback(async () => {
    const [fetchedRules, fetchedTax] = await Promise.all([listShippingRules(), listTaxRules()]);
    setRules(fetchedRules);
    setTaxRules(fetchedTax);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [fetched] = await Promise.all([getSettings(), loadRecords()]);
      setSaved(draftOf(fetched));
      setDraft(draftOf(fetched));
      setError("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load the settings.");
    } finally {
      setLoading(false);
    }
  }, [loadRecords]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    // Best-effort: the state select falls back to a text box if this fails.
    listStates().then(setStates).catch(() => undefined);
    return () => clearTimeout(timer);
  }, [load]);

  /** A delivery fee or tax rate: its own call, then the lists again. */
  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setMessage("");
    try {
      await action();
      setError("");
      setMessage(success);
      await loadRecords().catch(() => undefined);
    } catch (caught) {
      // The server's refusals here are specific and worth showing verbatim —
      // such as "we don't recognise that state".
      setError(caught instanceof ApiError ? caught.message : "That did not work.");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!draft) return;
    setBusy(true);
    setMessage("");
    try {
      // Only what was changed here, so an old page undoes nobody's newer
      // change (A4 BIZ-8).
      const input: Partial<SiteSettings> = Object.fromEntries(
        EDITABLE.filter((key) => changed(key)).map((key) => [key, draft[key]]),
      );
      if ("packing_cutoff" in input) input.packing_cutoff ||= null;
      const result = await updateSettings(input);
      setSaved(draftOf(result));
      setDraft(draftOf(result));
      setError("");
      setMessage("Saved. This is live everywhere now.");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not save the settings.");
    } finally {
      setBusy(false);
    }
  }

  function field<K extends Editable>(key: K, value: Draft[K]) {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
  }

  const changed = (key: Editable) => !!draft && !!saved && draft[key] !== saved[key];
  const changes = EDITABLE.filter((key) => changed(key)).length;

  // The menu hides this screen from staff; this covers a typed-in URL. The
  // API refuses staff writes here regardless (AZ-1).
  if (user && !holds(user, "settings.edit")) {
    return (
      <div className="space-y-6">
        <h1 className="text-h3 font-semibold text-ink">Settings</h1>
        <p className="rounded-card bg-white p-6 text-small text-body shadow-card">
          Only an administrator can change these settings.
        </p>
      </div>
    );
  }

  const facts = draft ? farmFacts(draft) : null;
  const shown = facts
    ? [facts.farmSize, facts.areaInUse, facts.teamSize, facts.screenHouses, facts.peopleTrained].filter(
        (fact) => fact !== null,
      )
    : [];

  return (
    <div className="space-y-6 pb-8">
      <header>
        <h1 className="text-h3 font-semibold text-ink">Settings</h1>
        <p className="mt-2 max-w-[62ch] text-base text-body">
          What the shop, the footer and the home page say about the farm. Only administrators can change these.
        </p>
      </header>

      {(error || message) && (
        <p
          role={error ? "alert" : "status"}
          className={
            error
              ? "rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger"
              : "rounded-input bg-tone-success-bg px-4 py-3 text-small text-tone-success"
          }
        >
          {error || message}
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav
          aria-label="Settings sections"
          className="flex gap-1 overflow-x-auto max-lg:-mx-1 max-lg:pb-1 lg:sticky lg:top-24 lg:flex-col"
        >
          {SECTIONS.map(({ id, title, icon: Icon }) => (
            <a
              key={id}
              href={`#${id}`}
              className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-input px-3 text-small font-medium text-body hover:bg-white hover:text-ink"
            >
              <Icon aria-hidden className="h-4 w-4" />
              {title}
            </a>
          ))}
          <hr className="my-2 border-border max-lg:hidden" />
          <Link
            href={href("/staff")}
            className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-input px-3 text-small font-medium text-body hover:bg-white hover:text-ink"
          >
            <UserCog aria-hidden className="h-4 w-4" />
            Staff and invitations
          </Link>
          <Link
            href={href("/distribution")}
            className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-input px-3 text-small font-medium text-body hover:bg-white hover:text-ink"
          >
            <Layers aria-hidden className="h-4 w-4" />
            Tiers and states
          </Link>
        </nav>

        <div className="min-w-0 space-y-8">
          {loading && !draft && (
            <p role="status" className="text-small text-body">
              Loading the settings…
            </p>
          )}

          {draft && saved && (
            <>
              <Section id="shop" title="Shop and delivery" why="When orders can arrive, what delivery costs, and when packing stops for the day.">
                <Panel>
                  <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                    <Field
                      className="sm:col-span-2"
                      label={<Changed text="Delivery days" on={changed("delivery_days")} />}
                      id="delivery_days"
                      hint="Shown on product pages, in the cart and at checkout, as you write it. Empty: nothing is shown."
                    >
                      <Input
                        name="delivery_days"
                        value={draft.delivery_days}
                        onChange={(e) => field("delivery_days", e.target.value)}
                        placeholder="e.g. Tuesdays and Fridays, 9am to 5pm"
                      />
                    </Field>
                    <Field
                      label={<Changed text="Packing cut-off" on={changed("packing_cutoff")} />}
                      id="packing_cutoff"
                      hint="The dashed line on the overview's day line. Empty: no cut-off is shown."
                    >
                      <Input
                        name="packing_cutoff"
                        type="time"
                        value={draft.packing_cutoff ?? ""}
                        onChange={(e) => field("packing_cutoff", e.target.value || null)}
                      />
                    </Field>
                    <Field
                      label={<Changed text="Free delivery from" on={changed("free_shipping_threshold")} />}
                      id="free_shipping_threshold"
                      hint={
                        changed("free_shipping_threshold")
                          ? `Was ${formatPrice(saved.free_shipping_threshold)}.`
                          : "Checkout, delivery quotes and the support chat read this figure, unless a delivery fee rule below sets its own."
                      }
                    >
                      <AffixInput
                        name="free_shipping_threshold"
                        inputMode="decimal"
                        prefix="₦"
                        value={draft.free_shipping_threshold}
                        onChange={(e) => field("free_shipping_threshold", e.target.value)}
                      />
                    </Field>
                    <Field
                      label={<Changed text="Cart holds stock for" on={changed("reservation_minutes")} />}
                      id="reservation_minutes"
                      hint="Too short and a customer loses their cart while finding their card. Too long and abandoned checkouts hold stock nobody else can buy."
                    >
                      <AffixInput
                        name="reservation_minutes"
                        type="number"
                        min={1}
                        suffix="minutes"
                        value={String(draft.reservation_minutes)}
                        onChange={(e) => field("reservation_minutes", Number(e.target.value))}
                      />
                    </Field>
                    <Field
                      label={<Changed text="Largest cash order" on={changed("cod_max_order")} />}
                      id="cod_max_order"
                      hint="Delivery and tax included. Above this, only online payment is offered."
                    >
                      <AffixInput
                        name="cod_max_order"
                        inputMode="decimal"
                        prefix="₦"
                        value={draft.cod_max_order ?? ""}
                        onChange={(e) => field("cod_max_order", e.target.value)}
                      />
                    </Field>
                    <div className="space-y-3 sm:col-span-2">
                      <Switch
                        label="Cash on delivery"
                        description="Signed-in customers with a confirmed email can pay the driver, with at most two unpaid cash orders at a time. Cash orders are confirmed at once."
                        checked={draft.cod_enabled}
                        onChange={(on) => field("cod_enabled", on)}
                      />
                      <Switch
                        label="Checkout without an account"
                        description="Guests can order with an email address and no password."
                        checked={draft.guest_checkout_enabled}
                        onChange={(on) => field("guest_checkout_enabled", on)}
                      />
                    </div>
                  </div>
                </Panel>

                <Panel title="Delivery fees">
                  <p className="mb-3 text-small text-body">
                    A rule with no state is the nationwide fallback. A rule naming a state only applies if that state
                    matches exactly, which is why it is chosen from a list rather than typed. A rule&apos;s own
                    free-delivery figure replaces the shop&apos;s for orders it applies to.
                  </p>
                  <ul aria-label="Delivery rules" className="mb-4 divide-y divide-border">
                    {rules.map((rule) => (
                      <li key={rule.id} className="flex items-center justify-between gap-3 py-2 text-small">
                        <span>
                          <strong className="font-semibold text-ink">{rule.name}</strong>{" "}
                          <span className="text-body">
                            {rule.state || "nationwide"} · {formatPrice(rule.flat_rate)}
                            {rule.free_threshold_override !== null &&
                              ` · free from ${formatPrice(rule.free_threshold_override)}`}
                          </span>
                        </span>
                        <span className="flex shrink-0">
                          <IconButton icon={Pencil} label={`Edit ${rule.name}`} onClick={() => editRule(rule)} />
                          <IconButton
                            icon={Trash2}
                            label={`Delete ${rule.name}`}
                            tone="danger"
                            onClick={() => setDeleting(rule)}
                          />
                        </span>
                      </li>
                    ))}
                    {rules.length === 0 && (
                      <li className="py-2 text-small text-body">No rules yet. Every order uses the nationwide default.</li>
                    )}
                  </ul>

                  <div ref={ruleForm} className="grid items-end gap-3 sm:grid-cols-2">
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
                    <FormField
                      label="Its own free-delivery figure (₦)"
                      name="rule_free_threshold"
                      value={newRule.free_threshold_override}
                      onChange={(e) => setNewRule({ ...newRule, free_threshold_override: e.target.value })}
                      placeholder="Empty: the shop's figure"
                    />
                    <div className="flex gap-2 sm:col-span-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy || !newRule.name || !newRule.flat_rate}
                        onClick={() =>
                          void run(async () => {
                            const input = {
                              ...newRule,
                              free_threshold_override: newRule.free_threshold_override.trim() || null,
                            };
                            await (editingRule ? updateShippingRule(editingRule, input) : createShippingRule(input));
                            closeRule();
                          }, editingRule ? "Rule saved." : "Rule added.")
                        }
                      >
                        {editingRule ? (
                          "Save rule"
                        ) : (
                          <>
                            <Plus className="h-4 w-4" aria-hidden /> Add rule
                          </>
                        )}
                      </Button>
                      {editingRule && (
                        <Button size="sm" variant="quiet" onClick={closeRule}>
                          Cancel
                        </Button>
                      )}
                    </div>
                  </div>
                </Panel>
              </Section>

              <Section id="contact" title="Contact" why="Shown in the footer and on the contact page.">
                <Panel>
                  <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                    <Field label={<Changed text="Support phone" on={changed("support_phone")} />} id="support_phone">
                      <Input
                        name="support_phone"
                        type="tel"
                        value={draft.support_phone}
                        onChange={(e) => field("support_phone", e.target.value)}
                        placeholder="e.g. 08039876543"
                      />
                    </Field>
                    <Field label={<Changed text="Support email" on={changed("support_email")} />} id="support_email">
                      <Input
                        name="support_email"
                        type="email"
                        value={draft.support_email}
                        onChange={(e) => field("support_email", e.target.value)}
                      />
                    </Field>
                    <Field
                      label={<Changed text="WhatsApp number" on={changed("whatsapp_number")} />}
                      id="whatsapp_number"
                    >
                      <Input
                        name="whatsapp_number"
                        type="tel"
                        value={draft.whatsapp_number}
                        onChange={(e) => field("whatsapp_number", e.target.value)}
                        placeholder="e.g. +2349028991521"
                      />
                    </Field>
                    <Field label={<Changed text="Map link" on={changed("map_url")} />} id="map_url">
                      <Input
                        name="map_url"
                        value={draft.map_url}
                        onChange={(e) => field("map_url", e.target.value)}
                        placeholder="https://maps.google.com/…"
                      />
                    </Field>
                    <Field label={<Changed text="Address" on={changed("address")} />} id="address">
                      <Input
                        name="address"
                        value={draft.address}
                        onChange={(e) => field("address", e.target.value)}
                        placeholder="Where customers can find the farm"
                      />
                    </Field>
                    <Field label={<Changed text="Opening hours" on={changed("opening_hours")} />} id="opening_hours">
                      <Input
                        name="opening_hours"
                        value={draft.opening_hours}
                        onChange={(e) => field("opening_hours", e.target.value)}
                        placeholder="e.g. Mon - Fri: 8:00 AM - 6:00 PM"
                      />
                    </Field>
                  </div>
                </Panel>
              </Section>

              {/* Farm facts (HN-1): every page reads these, and a fact left
                  empty is shown nowhere, so a blank box saves as "not set". */}
              <Section
                id="facts"
                title="Farm facts"
                why="The figures on the home page, About, the sign-in page and the academy. Leave one empty to hide it everywhere."
              >
                <Panel>
                  <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                    <Field label={<Changed text="Farm size" on={changed("farm_size_hectares")} />} id="farm_size_hectares">
                      <AffixInput
                        name="farm_size_hectares"
                        inputMode="decimal"
                        suffix="hectares"
                        value={draft.farm_size_hectares ?? ""}
                        onChange={(e) => field("farm_size_hectares", e.target.value.trim() || null)}
                      />
                    </Field>
                    <Field
                      label={<Changed text="Area in use" on={changed("area_in_use_hectares")} />}
                      id="area_in_use_hectares"
                    >
                      <AffixInput
                        name="area_in_use_hectares"
                        inputMode="decimal"
                        suffix="hectares"
                        value={draft.area_in_use_hectares ?? ""}
                        onChange={(e) => field("area_in_use_hectares", e.target.value.trim() || null)}
                      />
                    </Field>
                    <Field label={<Changed text="Team size" on={changed("team_size")} />} id="team_size">
                      <AffixInput
                        name="team_size"
                        inputMode="numeric"
                        suffix="people"
                        value={draft.team_size === null ? "" : String(draft.team_size)}
                        onChange={(e) => field("team_size", wholeOrNull(e.target.value))}
                      />
                    </Field>
                    <Field label={<Changed text="Screen houses" on={changed("screen_houses")} />} id="screen_houses">
                      <AffixInput
                        name="screen_houses"
                        inputMode="numeric"
                        value={draft.screen_houses === null ? "" : String(draft.screen_houses)}
                        onChange={(e) => field("screen_houses", wholeOrNull(e.target.value))}
                      />
                    </Field>
                    <Field
                      label={<Changed text="People trained by the academy" on={changed("people_trained")} />}
                      id="people_trained"
                    >
                      <AffixInput
                        name="people_trained"
                        inputMode="numeric"
                        value={draft.people_trained === null ? "" : String(draft.people_trained)}
                        onChange={(e) => field("people_trained", wholeOrNull(e.target.value))}
                      />
                    </Field>
                    <Field
                      label={<Changed text="Academy certification" on={changed("certification")} />}
                      id="certification"
                    >
                      <Input
                        name="certification"
                        value={draft.certification}
                        onChange={(e) => field("certification", e.target.value)}
                        placeholder="e.g. NABTEB"
                      />
                    </Field>
                  </div>

                  <div
                    role="group"
                    aria-label="How the site shows them"
                    className="mt-5 flex flex-wrap gap-x-8 gap-y-3 rounded-input bg-dark2 px-5 py-4 text-white"
                  >
                    <span className="w-full text-caption font-semibold text-on-dark-label">How the site shows them</span>
                    {shown.length === 0 ? (
                      <span className="text-small text-on-dark-body">Nothing: every figure is empty.</span>
                    ) : (
                      shown.map((fact) => (
                        <span key={fact.phrase} className="block">
                          <b className="block text-h3 font-semibold leading-tight text-wheat tabular-nums">{fact.value}</b>
                          {/* The phrase after its number: "hectares in use", "people trained". */}
                          <span className="text-small text-on-dark-body">{fact.phrase.slice(fact.value.length + 1)}</span>
                        </span>
                      ))
                    )}
                  </div>
                </Panel>
              </Section>
            </>
          )}

          <Section
            id="tax"
            title="Tax"
            why="Rates are dated, because an order placed last year was taxed at last year's rate and its total has to keep reconciling. To retire a rate, give it an end date: deleting it would leave old orders with a figure nothing explains."
          >
            <Panel>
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
                {taxRules.length === 0 && <li className="py-2 text-small text-body">No tax rate configured.</li>}
              </ul>

              <div className="grid items-end gap-3 sm:grid-cols-3">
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
                  variant="secondary"
                  className="justify-self-start sm:col-span-3"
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
            </Panel>
          </Section>

          {draft && saved && (
            <Section id="records" title="Records" why="What the law and the books need from the shop.">
              <Panel>
                <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                  <Field
                    label={<Changed text="Registration (RC) number" on={changed("registration_number")} />}
                    id="registration_number"
                    hint="Shown in the footer and the terms. Empty: nothing is shown."
                  >
                    <Input
                      name="registration_number"
                      value={draft.registration_number}
                      onChange={(e) => field("registration_number", e.target.value)}
                      placeholder="e.g. RC 1234567"
                    />
                  </Field>
                  <Field
                    label={<Changed text="Reconciliation report to" on={changed("reconciliation_report_to")} />}
                    id="reconciliation_report_to"
                    hint="Each morning this address gets a comparison of the day's Paystack payments with the shop's records, even when nothing is wrong. Empty: nobody receives it."
                  >
                    <Input
                      name="reconciliation_report_to"
                      type="email"
                      value={draft.reconciliation_report_to}
                      onChange={(e) => field("reconciliation_report_to", e.target.value)}
                      placeholder="the person who checks payments"
                    />
                  </Field>
                </div>
              </Panel>
            </Section>
          )}

          {/* In the content column, held at the bottom of the window while
              there is something to save. */}
          {changes > 0 && (
            <SaveBar
              dark
              changes={changes}
              className="sticky bottom-20 z-30 min-[760px]:bottom-6"
            >
              <Button variant="secondary" onDark size="sm" disabled={busy} onClick={() => draft && saved && setDraft(saved)}>
                Discard
              </Button>
              <Button variant="gold" size="sm" loading={busy} onClick={() => void save()}>
                Save changes
              </Button>
            </SaveBar>
          )}
        </div>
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
          if (target.id === editingRule) closeRule();
          void run(() => deleteShippingRule(target.id), "Rule removed.").finally(() => setDeleting(null));
        }}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
