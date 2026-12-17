"use client";

/**
 * Wholesale / distributor application.
 *
 * Replaces the 663-line prototype form that collected CAC numbers, tax IDs and
 * bank account numbers into `localStorage` (audit §3.5) and then wrote the
 * approval into the *reviewer's* browser, so an approval never reached the
 * applicant on any other device.
 *
 * Deliberate differences from what it replaced:
 *
 *  * **No bank fields.** They were collected up front and never used. Payout
 *    details belong behind the encrypted `/auth/me/business/bank-details/` endpoint, after
 *    approval, not in a public form.
 *  * **Sign-in required.** An approval sets `account_type` on a user row. An
 *    anonymous application has nobody to approve, which is precisely why the
 *    prototype's approvals went nowhere.
 *  * **Tier is computed by the server** from the states covered. The prototype
 *    let the applicant pick their own tier.
 *  * **Documents upload after submission**, so a rejected 8 MB PDF never
 *    discards a completed form.
 *
 * The page's `h1` and what the account is for live in `BusinessLanding`
 * (AB-6), which renders this under its "Apply" heading; so the headings here
 * start at h3, and the confirmation's at h2. Each field error is tied to its
 * field with `aria-describedby` (D-22).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, FileUp, Loader2, X } from "lucide-react";

import { Button } from "@kuyash/ui";
import { withNext } from "@kuyash/auth/safe-redirect";

import { ApiError } from "@kuyash/api/client";
import {
  fromApiFieldErrors,
  isValid,
  validateEmail,
  validateFields,
  validateInteger,
  validateMeaningfulText,
  validatePersonName,
  validatePhone,
  validateStreetAddress,
} from "@kuyash/site-kit/lib/validation";
import {
  listStates,
  listTiers,
  myApplications,
  submitApplication,
  uploadDocument,
  type Application,
  type ApplicationType,
  type DocumentType,
  type State,
  type Tier,
} from "@kuyash/api/applications";
import { useAuth } from "@kuyash/auth/AuthContext";

const SPECIALTIES = [
  "Fresh produce",
  "Poultry",
  "Livestock",
  "Fish & seafood",
  "Grains",
  "Processed foods",
];

const VOLUME_BANDS = [
  "Under ₦500,000",
  "₦500,000 – ₦2,000,000",
  "₦2,000,000 – ₦10,000,000",
  "Over ₦10,000,000",
];

const DOCUMENT_LABELS: Record<DocumentType, string> = {
  CAC_CERTIFICATE: "CAC certificate",
  TAX_CLEARANCE: "Tax clearance",
  UTILITY_BILL: "Utility bill",
  OTHER: "Other supporting document",
};

interface Props {
  applicationType: ApplicationType;
}

/** The id of a field's error text, for `aria-describedby`. */
const errorId = (name: string) => `${name}-error`;

export function ApplicationForm({ applicationType }: Props) {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();

  const isDistributor = applicationType === "DISTRIBUTOR";

  const [states, setStates] = useState<State[]>([]);
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [submitted, setSubmitted] = useState<Application | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  // The account's own applications, or null while they load (P8-D-2). A failure
  // reads as none: the API still refuses a duplicate, so the form is safe.
  const [mine, setMine] = useState<Application[] | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  const [form, setForm] = useState({
    business_name: "",
    business_address: "",
    cac_number: "",
    tax_id: "",
    years_in_business: "",
    monthly_volume_capacity: "",
    retail_network_size: "",
    warehouse_info: "",
    contact_person: "",
    contact_email: "",
    contact_phone: "",
    trade_references: "",
  });
  const [selectedStates, setSelectedStates] = useState<string[]>([]);
  const [specialties, setSpecialties] = useState<string[]>([]);

  // Reference data. Both are small and public-ish; failing to load them is not
  // fatal for wholesale, which needs neither.
  useEffect(() => {
    if (!isAuthenticated) return;
    void listStates().then(setStates, () => setStates([]));
    void listTiers().then(setTiers, () => setTiers([]));
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let live = true;
    myApplications().then(
      (list) => live && setMine(list),
      () => live && setMine([]),
    );
    return () => {
      live = false;
    };
  }, [isAuthenticated]);

  // Prefill from the signed-in account rather than making them retype it.
  useEffect(() => {
    if (!user) return;
    setForm((previous) => ({
      ...previous,
      contact_person: previous.contact_person || user.full_name || "",
      contact_email: previous.contact_email || user.email || "",
      contact_phone: previous.contact_phone || user.phone || "",
    }));
  }, [user]);

  const change = useCallback(
    (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const { name, value } = event.target;
      setForm((previous) => ({ ...previous, [name]: value }));
      setErrors((previous) => {
        if (!previous[name]) return previous;
        const next = { ...previous };
        delete next[name];
        return next;
      });
    },
    [],
  );

  /**
   * A preview of the tier the server will assign, from the same rule the server
   * uses. Shown as an estimate, never sent — the server decides.
   */
  const projectedTier = useMemo(() => {
    if (!isDistributor || selectedStates.length === 0) return null;
    const count = selectedStates.length;
    return (
      tiers.find(
        (tier) =>
          count >= tier.min_states && (tier.max_states === null || count <= tier.max_states),
      ) ?? null
    );
  }, [isDistributor, selectedStates, tiers]);

  const statesByZone = useMemo(() => {
    const grouped = new Map<string, State[]>();
    for (const state of states) {
      const zone = state.zone || "OTHER";
      grouped.set(zone, [...(grouped.get(zone) ?? []), state]);
    }
    return [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [states]);

  function toggle(list: string[], value: string, set: (next: string[]) => void) {
    set(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  }

  /**
   * The rules, mirroring `SubmitApplicationSerializer`.
   *
   * Only what the server actually requires is required here. `cac_number` and
   * `tax_id` are `allow_blank` — plenty of legitimate small traders have
   * neither — so they are checked for shape only when filled in. Demanding
   * them would turn an optional field into a wall.
   *
   * `years_in_business` carries the server's own 0–200 bounds. The API rejects
   * 5000 with a 400 that would otherwise arrive after the whole form was
   * filled in.
   */
  const rules: Record<string, (value: string) => string | undefined> = {
    business_name: (value) => validateMeaningfulText(value, { field: "Business name" }),
    business_address: validateStreetAddress,
    cac_number: (value) =>
      value.trim() ? validateMeaningfulText(value, { minimum: 2, field: "CAC number" }) : undefined,
    tax_id: (value) =>
      value.trim() ? validateMeaningfulText(value, { minimum: 2, field: "Tax ID" }) : undefined,
    years_in_business: (value) =>
      validateInteger(value, { min: 0, max: 200, field: "Years in business" }),
    retail_network_size: (value) =>
      validateInteger(value, { min: 0, field: "Retail network size" }),
    contact_person: validatePersonName,
    contact_email: validateEmail,
    contact_phone: validatePhone,
    // Required for distributors only — the serializer says so, and asking a
    // wholesaler for it would block a form the server would have accepted.
    monthly_volume_capacity: (value) =>
      isDistributor && !value.trim() ? "Tell us roughly how much you move per month." : undefined,
  };

  /** Check one field when it is left, in the shape `FieldErrors` renders. */
  function blur(name: string) {
    const message = rules[name]?.(form[name as keyof typeof form] ?? "");
    setErrors((current) => ({ ...current, [name]: message ? [message] : [] }));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError("");

    const problems = validateFields(rules, form);
    // The states picker is not a text field, so it cannot go through
    // `validateFields`, but the server rejects an empty list for distributors.
    if (isDistributor && selectedStates.length === 0) {
      problems.state_ids = "Select the states you can distribute in.";
    }

    if (!isValid(problems)) {
      setErrors(
        Object.fromEntries(Object.entries(problems).map(([field, message]) => [field, [message]])),
      );
      setFormError("Please correct the highlighted fields.");
      document.getElementById(Object.keys(problems)[0]!)?.focus();
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const application = await submitApplication({
        application_type: applicationType,
        business_name: form.business_name.trim(),
        business_address: form.business_address.trim(),
        cac_number: form.cac_number.trim(),
        tax_id: form.tax_id.trim(),
        years_in_business: form.years_in_business ? Number(form.years_in_business) : null,
        state_ids: isDistributor ? selectedStates : [],
        specialty_areas: specialties,
        monthly_volume_capacity: form.monthly_volume_capacity,
        retail_network_size: form.retail_network_size
          ? Number(form.retail_network_size)
          : null,
        warehouse_info: form.warehouse_info.trim(),
        contact_person: form.contact_person.trim(),
        contact_email: form.contact_email.trim(),
        contact_phone: form.contact_phone.trim(),
        trade_references: form.trade_references.trim(),
      });
      setSubmitted(application);
    } catch (caught) {
      if (caught instanceof ApiError) {
        setFormError(caught.message);
        setErrors(
          Object.fromEntries(
            Object.entries(fromApiFieldErrors(caught.fieldErrors)).map(([field, message]) => [
              field,
              [message],
            ]),
          ),
        );
      } else {
        setFormError("We couldn't submit your application. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading || (isAuthenticated && mine === null && !submitted)) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-body" />
      </div>
    );
  }

  // An approval writes to a user row. Without one there is nothing to approve —
  // this is the exact hole that made every prototype approval a no-op.
  if (!isAuthenticated) {
    const page = isDistributor ? "/become-distributor" : "/become-wholesaler";
    return (
      <div className="max-w-2xl">
        <p className="text-base text-body">
          Approval upgrades your account to {isDistributor ? "distributor" : "wholesale"} prices,
          so an application belongs to an account. Sign in, or create one; either way you come
          back here.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button href={withNext("/login", page)}>Sign in to apply</Button>
          <Button href={withNext("/register", page)} variant="secondary">
            Create an account
          </Button>
        </div>
      </div>
    );
  }

  if (submitted) {
    return <SubmittedPanel application={submitted} onDone={() => router.push("/profile")} />;
  }

  // The two refusals `submit_application` makes, said before the form rather
  // than after it is filled in (P8-D-2): a verified account cannot apply, and
  // nor can one with an application of this type still open.
  const verifiedAs =
    user?.account_type === "DISTRIBUTOR_VERIFIED"
      ? "DISTRIBUTOR"
      : user?.account_type === "WHOLESALE_VERIFIED"
        ? "WHOLESALE"
        : null;
  if (verifiedAs) {
    return <AlreadyVerified verifiedAs={verifiedAs} applicationType={applicationType} />;
  }
  const open = mine?.find(
    (application) =>
      application.application_type === applicationType &&
      (application.status === "PENDING" || application.status === "UNDER_REVIEW"),
  );
  if (open) return <UnderReview application={open} />;

  const fieldClass = (name: string) =>
    `w-full rounded-lg border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/30 ${
      errors[name] ? "border-error-border" : "border-control"
    }`;

  const FieldErrors = ({ name }: { name: string }) =>
    errors[name]?.length ? (
      <div id={errorId(name)}>
        {errors[name].map((problem) => (
          <p key={problem} className="mt-1 text-xs text-error">
            {problem}
          </p>
        ))}
      </div>
    ) : null;

  /** `aria-invalid` and `aria-describedby` for a field, from its errors. */
  const invalid = (name: string) => {
    const has = Boolean(errors[name]?.length);
    return { "aria-invalid": has, "aria-describedby": has ? errorId(name) : undefined };
  };

  return (
    <div className="max-w-3xl">


      <form onSubmit={onSubmit} className="space-y-8">
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h3 className="mb-5 font-serif text-lg font-bold text-ink">Your business</h3>
          <div className="space-y-4">
            <div>
              <label htmlFor="business_name" className="mb-1 block text-sm font-medium text-ink">
                Registered business name *
              </label>
              <input
                id="business_name"
                name="business_name"
                value={form.business_name}
                onChange={change}
                onBlur={() => blur("business_name")}
                {...invalid("business_name")}
                required
                className={fieldClass("business_name")}
              />
              <FieldErrors name="business_name" />
            </div>

            <div>
              <label htmlFor="business_address" className="mb-1 block text-sm font-medium text-ink">
                Business address *
              </label>
              <textarea
                id="business_address"
                name="business_address"
                value={form.business_address}
                onChange={change}
                onBlur={() => blur("business_address")}
                {...invalid("business_address")}
                maxLength={500}
                required
                rows={2}
                className={`${fieldClass("business_address")} resize-none`}
              />
              <FieldErrors name="business_address" />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="cac_number" className="mb-1 block text-sm font-medium text-ink">
                  CAC number
                </label>
                <input
                  id="cac_number"
                  name="cac_number"
                  value={form.cac_number}
                  onChange={change}
                  onBlur={() => blur("cac_number")}
                  {...invalid("cac_number")}
                  placeholder="e.g. RC1234567"
                  className={fieldClass("cac_number")}
                />
                <FieldErrors name="cac_number" />
              </div>
              <div>
                <label htmlFor="tax_id" className="mb-1 block text-sm font-medium text-ink">
                  Tax ID (TIN)
                </label>
                <input
                  id="tax_id"
                  name="tax_id"
                  value={form.tax_id}
                  onChange={change}
                  onBlur={() => blur("tax_id")}
                  {...invalid("tax_id")}
                  className={fieldClass("tax_id")}
                />
                <FieldErrors name="tax_id" />
              </div>
              <div>
                <label
                  htmlFor="years_in_business"
                  className="mb-1 block text-sm font-medium text-ink"
                >
                  Years trading
                </label>
                <input
                  id="years_in_business"
                  name="years_in_business"
                  type="number"
                  min={0}
                  max={200}
                  value={form.years_in_business}
                  onChange={change}
                  onBlur={() => blur("years_in_business")}
                  {...invalid("years_in_business")}
                  className={fieldClass("years_in_business")}
                />
                <FieldErrors name="years_in_business" />
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h3 className="mb-5 font-serif text-lg font-bold text-ink">
            What you handle
          </h3>

          <p className="mb-3 text-sm font-medium text-ink">Product areas</p>
          <div className="mb-6 flex flex-wrap gap-2">
            {SPECIALTIES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggle(specialties, item, setSpecialties)}
                aria-pressed={specialties.includes(item)}
                className={`min-h-11 rounded-full border px-4 py-2 text-sm transition-colors ${
                  specialties.includes(item)
                    ? "border-primary bg-primary text-white"
                    : "border-border text-body hover:border-control"
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="monthly_volume_capacity"
                className="mb-1 block text-sm font-medium text-ink"
              >
                Monthly purchase volume {isDistributor ? "*" : ""}
              </label>
              <select
                id="monthly_volume_capacity"
                name="monthly_volume_capacity"
                value={form.monthly_volume_capacity}
                onChange={change}
                onBlur={() => blur("monthly_volume_capacity")}
                {...invalid("monthly_volume_capacity")}
                required={isDistributor}
                className={`${fieldClass("monthly_volume_capacity")} bg-white`}
              >
                <option value="">Select a range</option>
                {VOLUME_BANDS.map((band) => (
                  <option key={band} value={band}>
                    {band}
                  </option>
                ))}
              </select>
              <FieldErrors name="monthly_volume_capacity" />
            </div>

            <div>
              <label
                htmlFor="retail_network_size"
                className="mb-1 block text-sm font-medium text-ink"
              >
                Retail outlets you supply
              </label>
              <input
                id="retail_network_size"
                name="retail_network_size"
                type="number"
                min={0}
                value={form.retail_network_size}
                onChange={change}
                onBlur={() => blur("retail_network_size")}
                {...invalid("retail_network_size")}
                className={fieldClass("retail_network_size")}
              />
              <FieldErrors name="retail_network_size" />
            </div>
          </div>

          <div className="mt-4">
            <label htmlFor="warehouse_info" className="mb-1 block text-sm font-medium text-ink">
              Storage and cold chain
            </label>
            <textarea
              id="warehouse_info"
              name="warehouse_info"
              value={form.warehouse_info}
              onChange={change}
              {...invalid("warehouse_info")}
              maxLength={2000}
              rows={2}
              placeholder="e.g. 200 sqm dry store in Ikeja, one 5-tonne cold room, two refrigerated vans."
              className={`${fieldClass("warehouse_info")} resize-none`}
            />
            <FieldErrors name="warehouse_info" />
          </div>
        </section>

        {isDistributor && (
          <section className="rounded-2xl bg-white p-6 shadow-sm">
            <h3 id="coverage-heading" className="mb-2 font-serif text-lg font-bold text-ink">
              Coverage area *
            </h3>
            <p className="mb-5 text-sm text-body">
              Select every state you can distribute in. Your tier is set from this — we work it
              out, you don&apos;t choose it.
            </p>

            {states.length === 0 ? (
              <p className="text-sm text-body">Loading states…</p>
            ) : (
              <div
                id="state_ids"
                role="group"
                aria-labelledby="coverage-heading"
                tabIndex={-1}
                {...invalid("state_ids")}
                className="space-y-5"
              >
                {statesByZone.map(([zone, zoneStates]) => (
                  <div key={zone}>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-label">
                      {zone.replace(/_/g, " ").toLowerCase()}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {zoneStates.map((state) => (
                        <button
                          key={state.id}
                          type="button"
                          onClick={() => toggle(selectedStates, state.id, setSelectedStates)}
                          aria-pressed={selectedStates.includes(state.id)}
                          className={`min-h-11 rounded-full border px-3 py-1.5 text-sm transition-colors ${
                            selectedStates.includes(state.id)
                              ? "border-primary bg-primary text-white"
                              : "border-border text-body hover:border-control"
                          }`}
                        >
                          {state.name}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <FieldErrors name="state_ids" />

            {selectedStates.length > 0 && (
              <div className="mt-5 rounded-lg bg-mist px-4 py-3 text-sm">
                <span className="text-body">
                  {selectedStates.length} {selectedStates.length === 1 ? "state" : "states"}{" "}
                  selected
                </span>
                {projectedTier && (
                  <span className="ml-2 text-body">
                    — likely <span className="font-semibold text-ink">{projectedTier.name}</span>{" "}
                    tier. We confirm this during review.
                  </span>
                )}
              </div>
            )}
          </section>
        )}

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h3 className="mb-5 font-serif text-lg font-bold text-ink">Contact</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="contact_person" className="mb-1 block text-sm font-medium text-ink">
                Contact name *
              </label>
              <input
                id="contact_person"
                name="contact_person"
                value={form.contact_person}
                onChange={change}
                onBlur={() => blur("contact_person")}
                {...invalid("contact_person")}
                required
                className={fieldClass("contact_person")}
              />
              <FieldErrors name="contact_person" />
            </div>
            <div>
              <label htmlFor="contact_email" className="mb-1 block text-sm font-medium text-ink">
                Email *
              </label>
              <input
                id="contact_email"
                name="contact_email"
                type="email"
                value={form.contact_email}
                onChange={change}
                onBlur={() => blur("contact_email")}
                {...invalid("contact_email")}
                required
                className={fieldClass("contact_email")}
              />
              <FieldErrors name="contact_email" />
            </div>
            <div>
              <label htmlFor="contact_phone" className="mb-1 block text-sm font-medium text-ink">
                Phone *
              </label>
              <input
                id="contact_phone"
                name="contact_phone"
                value={form.contact_phone}
                onChange={change}
                onBlur={() => blur("contact_phone")}
                {...invalid("contact_phone")}
                required
                className={fieldClass("contact_phone")}
              />
              <FieldErrors name="contact_phone" />
            </div>
          </div>

          <div className="mt-4">
            <label htmlFor="trade_references" className="mb-1 block text-sm font-medium text-ink">
              Trade references
            </label>
            <textarea
              id="trade_references"
              name="trade_references"
              value={form.trade_references}
              onChange={change}
              {...invalid("trade_references")}
              maxLength={2000}
              rows={3}
              placeholder="e.g. Adaeze Okonkwo, a restaurant owner, 08039876543 — buys from us weekly."
              className={`${fieldClass("trade_references")} resize-none`}
            />
            <FieldErrors name="trade_references" />
          </div>
        </section>

        <div className="rounded-2xl border border-border bg-cream p-5 text-sm text-body">
          <p className="mb-1 font-semibold text-ink">We don&apos;t ask for bank details here.</p>
          <p>
            You&apos;ll add payout details from your profile after approval, where they&apos;re
            stored encrypted. Nobody from Kuyash will ever ask for them by email or phone.
          </p>
        </div>

        {/* Next to the button, where the eye is when it is pressed, and
            announced. At the top of the form it was some 3,000 px away
            (P8-D-2). */}
        {formError && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-lg border border-tone-danger/20 bg-tone-danger-bg px-4 py-3 text-sm text-tone-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{formError}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-4 font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? "Submitting…" : "Submit application"}
        </button>

        <p className="text-center text-xs text-body">
          We usually review within two business days. You&apos;ll hear from us by email either way.
        </p>
      </form>
    </div>
  );
}

const ACCOUNT_NAME: Record<ApplicationType, string> = {
  DISTRIBUTOR: "distributor",
  WHOLESALE: "wholesale buyer",
};

/** A verified account, which the API will not let apply for either type. */
function AlreadyVerified({
  verifiedAs,
  applicationType,
}: {
  verifiedAs: ApplicationType;
  applicationType: ApplicationType;
}) {
  return (
    <div className="max-w-2xl rounded-2xl bg-white p-6 shadow-sm">
      <div className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-tone-success" aria-hidden />
        <div className="text-base text-body">
          {verifiedAs === applicationType ? (
            <p>
              <span className="font-semibold text-ink">
                This account is already a verified {ACCOUNT_NAME[verifiedAs]}.
              </span>{" "}
              You see bulk prices on products that have them; there is nothing more to apply for.
            </p>
          ) : (
            <p>
              <span className="font-semibold text-ink">
                This account is already verified as a {ACCOUNT_NAME[verifiedAs]}
              </span>
              , so it cannot apply as a {ACCOUNT_NAME[applicationType]} as well. To change how you
              buy from the farm,{" "}
              <Link href="/contact" className="font-semibold text-label underline underline-offset-4">
                contact us
              </Link>
              .
            </p>
          )}
        </div>
      </div>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Button href="/shop">Go to the shop</Button>
        <Button href="/profile" variant="secondary">
          Your profile
        </Button>
      </div>
    </div>
  );
}

/** An application of this type still open, which the API will not let repeat. */
function UnderReview({ application }: { application: Application }) {
  const submitted = new Date(application.submitted_at).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return (
    <div className="max-w-2xl rounded-2xl bg-white p-6 shadow-sm">
      <p className="text-base text-body">
        <span className="font-semibold text-ink">
          Your application for {application.business_name} is being reviewed.
        </span>{" "}
        You sent it on {submitted}. We usually review within two business days and email you the
        decision either way.
      </p>
      <p className="mt-3 text-sm text-body">
        Follow it under Applications in{" "}
        <Link href="/profile" className="font-semibold text-label underline underline-offset-4">
          your profile
        </Link>
        .
      </p>
    </div>
  );
}

/** Post-submission: confirmation plus optional document upload. */
export function SubmittedPanel({
  application,
  onDone,
}: {
  application: Application;
  onDone: () => void;
}) {
  const [documents, setDocuments] = useState(application.documents);
  const [uploading, setUploading] = useState<DocumentType | null>(null);
  const [uploadError, setUploadError] = useState("");
  // The panel replaces a long form: take the visitor to it, or a phone stays
  // scrolled where the submit button was, on the footer (step 7, VR-4).
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);

  async function onPick(type: DocumentType, file: File | undefined) {
    if (!file) return;
    setUploading(type);
    setUploadError("");
    try {
      // The API answers with the whole application, so its document list is
      // the truth after the upload.
      const updated = await uploadDocument(application.id, type, file);
      setDocuments(updated.documents);
    } catch (caught) {
      setUploadError(
        caught instanceof ApiError ? caught.message : "That upload didn't go through.",
      );
    } finally {
      setUploading(null);
    }
  }

  return (
    <div className="max-w-2xl">
      <div className="mb-6 rounded-2xl bg-white p-8 text-center shadow-sm">
        <CheckCircle2 className="mx-auto mb-4 h-14 w-14 text-tone-success" />
        <h2 ref={heading} tabIndex={-1} className="mb-2 scroll-mt-24 font-serif text-2xl font-bold text-ink focus:outline-none">
          Application received
        </h2>
        <p className="mb-1 text-body">
          {application.business_name} — we usually review within two business days.
        </p>
        <p className="text-sm text-body">
          We&apos;ll email {application.contact_email} with the decision.
        </p>
      </div>

      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h3 className="mb-1 font-serif text-lg font-bold text-ink">
          Supporting documents
        </h3>
        <p className="mb-5 text-sm text-body">
          Optional, but they speed up review. PDF or image, up to 10 MB. These are stored
          privately — they are not served publicly.
        </p>

        {uploadError && (
          <div role="alert" className="mb-4 rounded-lg border border-tone-danger/20 bg-tone-danger-bg px-3 py-2 text-sm text-tone-danger">
            {uploadError}
          </div>
        )}

        <div className="space-y-3">
          {(Object.keys(DOCUMENT_LABELS) as DocumentType[]).map((type) => {
            const existing = documents.find((document) => document.document_type === type);
            return (
              <div
                key={type}
                className="flex items-center justify-between gap-4 rounded-lg border border-border px-4 py-3"
              >
                <span className="text-sm text-ink">{DOCUMENT_LABELS[type]}</span>
                {existing ? (
                  <span className="flex items-center gap-2 text-sm text-tone-success">
                    <CheckCircle2 className="h-4 w-4" />
                    <span className="max-w-[12rem] truncate">{existing.original_filename}</span>
                  </span>
                ) : (
                  // The input is visually hidden, not `display: none`, so Tab
                  // reaches it and the label's ring shows where focus is (P8-D-3).
                  <label className="relative flex cursor-pointer items-center gap-2 rounded text-sm font-semibold text-primary hover:underline focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-2">
                    {uploading === type ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <FileUp className="h-4 w-4" />
                    )}
                    {uploading === type ? "Uploading…" : "Upload"}
                    <input
                      type="file"
                      accept=".pdf,image/jpeg,image/png,image/webp"
                      aria-label={`Upload ${DOCUMENT_LABELS[type]}`}
                      className="sr-only"
                      disabled={uploading !== null}
                      onChange={(event) => void onPick(type, event.target.files?.[0])}
                    />
                  </label>
                )}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onDone}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-full border border-control px-6 py-3 font-semibold text-ink hover:bg-canvas"
        >
          <X className="h-4 w-4" /> Done for now
        </button>
      </div>
    </div>
  );
}
