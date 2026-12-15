"use client";

/**
 * Account.
 *
 * The prototype's version was hardcoded: every visitor saw "John Doe",
 * john.doe@example.com, a stock avatar and two addresses in New York and
 * Brooklyn (audit §3.6). It never read the signed-in user at all, and its
 * "save" handler set a flag with a comment saying to wire it up later.
 *
 * **On the colours.** This screen used to be built from Tailwind's default
 * palette — `bg-gray-50`, `text-green-600`, `focus:ring-green-500` — none of
 * which is a brand colour. Tailwind's `green-600` is `#16a34a`, a bright
 * grass green; the brand's `--primary-green` is `#2d5f3f`, a deep forest one.
 * They are far enough apart to read as two different products, which is most
 * of why the page felt like a scaffold rather than a screen. Everything
 * structural now comes from the tokens in `globals.css`.
 *
 * Semantic colour comes from the five status tones (SH-11): amber for
 * pending, red for a rejection, green for an approval. Those mean *state*, not
 * brand, and a rejection rendered in the brand's own green would be actively
 * misleading. Application statuses use StatusPill and its shared map.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Briefcase,
  Building2,
  GraduationCap,
  Loader2,
  MapPin,
  Settings,
  Trash2,
  User as UserIcon,
} from "lucide-react";

import {
  Button,
  Card,
  EmptyState,
  PILL_CLASSES,
  StatusPill,
  TONE_CLASSES,
  cx,
  statusLabel,
  type Tone,
} from "@kuyash/ui";
import { ActionMessage, type Notice } from "@kuyash/ui/ActionMessage";
import { FormField } from "@kuyash/ui/FormField";
import { Tabs, tabPanelProps } from "@kuyash/ui/Tabs";
import { AvatarUploader } from "@/components/account/AvatarUploader";
import { TwoFactorSection } from "@kuyash/auth/TwoFactorSection";
import { SignOutEverywhereSection } from "@/components/account/SignOutEverywhereSection";
import { YourDataSection } from "@/components/account/YourDataSection";
import { BusinessDetailsSection } from "@/components/account/BusinessDetailsSection";
import { AddressForm } from "@/components/account/AddressForm";
import { ApiError } from "@kuyash/api/client";
import {
  isValid,
  validateFields,
  validatePassword,
  validatePasswordConfirmation,
  validatePersonName,
  validatePhone,
  type FieldErrors,
} from "@kuyash/site-kit/lib/validation";
import * as authApi from "@kuyash/api/auth";
import { useAuth } from "@kuyash/auth/AuthContext";
import type { AccountType, Address } from "@kuyash/api/types";
import { myApplications, type Application } from "@kuyash/api/applications";
import { myRegistrations, type Registration } from "@kuyash/api/academy";
import { formatPrice } from "@kuyash/ui/utils";

type Tab = "profile" | "addresses" | "applications" | "business" | "academy" | "settings";

/** Approved accounts only: the API refuses business details to anyone else (F7). */
const VERIFIED_BUSINESS: ReadonlySet<AccountType> = new Set([
  "WHOLESALE_VERIFIED",
  "DISTRIBUTOR_VERIFIED",
]);

/**
 * Class bookings are not in StatusPill's shared map (it covers orders,
 * payments and applications), so their tones are named here and drawn with
 * the same pill classes.
 */
const REGISTRATION_TONE: Record<string, Tone> = {
  PENDING_PAYMENT: "warning",
  CONFIRMED: "success",
  ATTENDED: "info",
  CANCELLED: "neutral",
  NO_SHOW: "neutral",
};

/**
 * What the account type is called to the person who has it.
 *
 * `account_type` governs pricing and nothing else — being a wholesaler grants
 * no admin rights — so this says what it actually buys you rather than naming
 * the enum. "WHOLESALE_PENDING" in a chip on somebody's own profile is a
 * database value leaking into a product.
 */
const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = {
  RETAIL: "Retail account",
  WHOLESALE_PENDING: "Wholesale — awaiting approval",
  WHOLESALE_VERIFIED: "Wholesale account",
  DISTRIBUTOR_PENDING: "Distributor — awaiting approval",
  DISTRIBUTOR_VERIFIED: "Distributor account",
};

/**
 * A titled white card. Every panel on this page is one, which is the whole
 * point — the previous version gave each tab its own padding and heading
 * markup, so the four of them drifted into four slightly different cards.
 */
function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <Card className="overflow-hidden">
        <header className="border-b border-border bg-cream px-6 py-5">
          <h2 className="text-h4 font-semibold text-ink">{title}</h2>
          {description && <p className="mt-1 text-small text-body">{description}</p>}
        </header>
        <div className="p-6">{children}</div>
      </Card>
    </section>
  );
}

/** What the page shows before it knows who is signed in, and after it knows nobody is. */
function AccountShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-cream pb-section pt-28">
      <div className="mx-auto max-w-md px-4 text-center">{children}</div>
    </main>
  );
}

export default function ProfileClient() {
  const { user, isAuthenticated, isLoading, updateProfile } = useAuth();
  const [tab, setTab] = useState<Tab>("profile");

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  /**
   * The latest result, and where it belongs (P8-B-5). It used to be one banner
   * above the tabs for everything, so a refusal of Change password showed a
   * screen above the button. `top` is the card's own (photograph, verification
   * email), `details` the profile form, `password` the password form.
   */
  const [notice, setNotice] = useState<Notice | null>(null);
  const announce = useCallback((text: string, bad = false) => {
    setNotice({ at: "top", tone: bad ? "danger" : "success", text });
  }, []);

  /**
   * Resending the verification email is a three-state affair, not a fire.
   *
   * "sent" is sticky on purpose. The API throttles this endpoint at three a
   * minute because the cost of getting it wrong lands on the sending domain's
   * reputation — every other customer's mail is delivered on that reputation —
   * so the button must not invite a fourth click.
   */
  const [resendState, setResendState] = useState<"idle" | "sending" | "sent">("idle");

  async function resendVerification() {
    setResendState("sending");
    setNotice(null);
    try {
      await authApi.resendVerification();
      setResendState("sent");
    } catch (caught) {
      // The server's own message is shown: a 429 says how long to wait, and
      // "that did not work" would hide the one useful thing in the response.
      announce(
        caught instanceof ApiError
          ? caught.message
          : "Could not send that email. Please try again shortly.",
        true,
      );
      setResendState("idle");
    }
  }

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [passwords, setPasswords] = useState({ current: "", next: "", confirm: "" });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  // An applicant used to have no way to see whether their application had been
  // looked at — approvals were written into the reviewer's own browser and
  // never surfaced anywhere the applicant could reach (audit §3.5).
  const [applications, setApplications] = useState<Application[]>([]);
  const [registrations, setRegistrations] = useState<Registration[]>([]);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name);
      setPhone(user.phone);
    }
  }, [user]);

  const loadAddresses = useCallback(async () => {
    try {
      const page = await authApi.listAddresses();
      setAddresses(page.results);
    } catch {
      /* the addresses tab simply stays empty */
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    void loadAddresses();
    void myApplications().then(setApplications, () => setApplications([]));
    void myRegistrations().then(setRegistrations, () => setRegistrations([]));
  }, [isAuthenticated, loadAddresses]);

  /**
   * Only `full_name` and `phone` are editable here — `accounts.services`
   * restricts it to exactly those two — so those are the only rules needed.
   * Phone is optional, but a half-typed one is worse than a blank: it looks
   * like a way to reach the customer about an order, and it is not.
   */
  const profileRules = {
    full_name: validatePersonName,
    phone: (value: string) => (value.trim() ? validatePhone(value) : undefined),
  };

  async function handleSaveProfile(event: React.FormEvent) {
    event.preventDefault();
    setNotice(null);

    const problems = validateFields(profileRules, { full_name: fullName, phone });
    if (!isValid(problems)) {
      setFieldErrors(problems);
      document.getElementById(Object.keys(problems)[0]!)?.focus();
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      await updateProfile({ full_name: fullName, phone });
      setNotice({ at: "details", tone: "success", text: "Profile updated." });
    } catch (err) {
      setNotice({
        at: "details",
        tone: "danger",
        text: err instanceof ApiError ? err.message : "Could not save your profile.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(event: React.FormEvent) {
    event.preventDefault();
    setNotice(null);

    const problems = validateFields(
      {
        current: (value: string) => (value ? undefined : "Enter your current password."),
        next: validatePassword,
        confirm: (value: string) => validatePasswordConfirmation(passwords.next, value),
      },
      passwords,
    );
    if (!isValid(problems)) {
      setFieldErrors(problems);
      document.getElementById(Object.keys(problems)[0]!)?.focus();
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      await authApi.changePassword({
        current_password: passwords.current,
        new_password: passwords.next,
        new_password_confirm: passwords.confirm,
      });
      setPasswords({ current: "", next: "", confirm: "" });
      setNotice({ at: "password", tone: "success", text: "Password changed." });
    } catch (err) {
      // The API names the field it refuses ("current_password"): mark that
      // field and put the cursor in it, as the form's own checks do.
      const fromApi: FieldErrors =
        err instanceof ApiError
          ? {
              current: err.fieldError("current_password") ?? "",
              next: err.fieldError("new_password") ?? "",
              confirm: err.fieldError("new_password_confirm") ?? "",
            }
          : {};
      const marked = Object.keys(fromApi).filter((key) => fromApi[key]);
      if (marked.length > 0) {
        setFieldErrors(fromApi);
        document.getElementById(marked[0]!)?.focus();
      } else {
        setNotice({
          at: "password",
          tone: "danger",
          text: err instanceof ApiError ? err.message : "Could not change your password.",
        });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAddress(id: string) {
    await authApi.deleteAddress(id);
    await loadAddresses();
  }

  // Every state has the page's h1 (D-20): signed out, it had none.
  if (isLoading) {
    return (
      <AccountShell>
        <h1 className="mb-6 font-serif text-h3 font-bold text-ink">Your account</h1>
        <div role="status" className="flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-label" aria-hidden />
          <span className="sr-only">Loading your account</span>
        </div>
      </AccountShell>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <AccountShell>
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-pill bg-brand-bg text-label">
          <UserIcon className="h-6 w-6" aria-hidden />
        </span>
        <h1 className="mb-3 font-serif text-h3 font-bold text-ink">Your account</h1>
        <p className="mb-6 text-base text-body">
          Sign in to manage your details, delivery addresses and applications.
        </p>
        <Button href="/login?next=/profile">Sign in</Button>
      </AccountShell>
    );
  }

  const tabs: { id: Tab; label: string; hint: string; icon: typeof UserIcon }[] = [
    { id: "profile", label: "Profile", hint: "Name, phone, photograph", icon: UserIcon },
    { id: "addresses", label: "Addresses", hint: "Where deliveries go", icon: MapPin },
    { id: "applications", label: "Applications", hint: "Wholesale & distributor", icon: Briefcase },
    ...(VERIFIED_BUSINESS.has(user.account_type)
      ? [
          {
            id: "business" as const,
            label: "Business",
            hint: "Business details & bank accounts",
            icon: Building2,
          },
        ]
      : []),
    { id: "academy", label: "Academy", hint: "Your class bookings", icon: GraduationCap },
    { id: "settings", label: "Security", hint: "Password, two-factor & your data", icon: Settings },
  ];

  return (
    <main className="min-h-screen bg-cream pb-section pt-28">
      <div className="mx-auto max-w-content px-4 sm:px-6 lg:px-8">
        {/* ── Identity ──────────────────────────────────────────────────────
            The photograph, the name and what kind of account this is, in one
            card at the top. Previously the page opened with an `<h1>` reading
            "My account" and the email underneath in grey — true, and it told
            you nothing you did not already know about yourself. */}
        <Card className="overflow-hidden">
          <div className="relative h-24 bg-linear-to-r from-primary via-secondary to-primary">
            {/* Drawn, not fetched — same weave as the service page CTA. */}
            <div
              className="absolute inset-0 opacity-10"
              style={{
                backgroundImage:
                  "linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)",
                backgroundSize: "40px 40px",
              }}
            />
          </div>

          <div className="px-6 pb-6">
            <div className="-mt-12 flex flex-wrap items-end justify-between gap-4">
              <AvatarUploader onMessage={announce} />

              <div className="flex flex-wrap items-center gap-2 pb-1">
                <span className={cx(PILL_CLASSES, "gap-1.5 bg-brand-bg text-label")}>
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
                  {ACCOUNT_TYPE_LABEL[user.account_type]}
                </span>
                {user.gets_bulk_pricing && (
                  <span className={cx(PILL_CLASSES, TONE_CLASSES.success)}>Bulk pricing active</span>
                )}
              </div>
            </div>

            <div className="mt-4">
              <h1 className="font-serif text-h3 font-bold text-ink md:text-h2">
                {user.full_name || "Your account"}
              </h1>
              <p className="mt-1 text-base text-body">{user.email}</p>
              <p className="mt-1 text-small text-body">
                Member since{" "}
                {new Date(user.date_joined).toLocaleDateString("en-NG", {
                  month: "long",
                  year: "numeric",
                })}
              </p>
            </div>
          </div>
        </Card>

        {/* The card's own results: the photograph and the verification
            email, both just above. A form's results sit in the form. */}
        <ActionMessage notice={notice} at="top" className="mt-6" />

        {!user.is_email_verified && (
          <div
            className={cx(
              "mt-6 flex flex-wrap items-center justify-between gap-4 rounded-card p-4 text-small",
              TONE_CLASSES.warning,
            )}
          >
            <span>
              {resendState === "sent"
                ? "Sent. Check your inbox — and your spam folder."
                : "Your email address is not verified yet."}
            </span>
            {/* Was `onClick={() => authApi.resendVerification()}`: no await,
                no state, no catch. Clicking did nothing visible, so people
                clicked again — and the API throttles this at 3/min, so the
                rejection became an unhandled promise nobody ever saw. A
                button that silently fails is worse than no button. */}
            <button
              type="button"
              disabled={resendState === "sending" || resendState === "sent"}
              onClick={resendVerification}
              className="inline-flex min-h-11 items-center font-semibold underline disabled:no-underline disabled:opacity-60"
            >
              {resendState === "sending"
                ? "Sending…"
                : resendState === "sent"
                  ? "Sent"
                  : "Resend the link"}
            </button>
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-4">
          {/* ── Navigation ──────────────────────────────────────────────────
              A `tablist`, because that is what it is. The previous version was
              five unlabelled buttons in a `<ul>`, so a screen reader announced
              "Addresses, button" with nothing saying it selected a panel or
              which one was showing. */}
          <div className="lg:col-span-1">
            <Tabs
              items={tabs}
              value={tab}
              onChange={(next) => {
                // A result belongs to the tab it came from.
                setNotice(null);
                setTab(next);
              }}
              idPrefix="account"
              label="Account sections"
              orientation="vertical"
              className="space-y-1 lg:sticky lg:top-24"
              tabClassName={(selected) =>
                cx(
                  "flex min-h-11 w-full items-start gap-3 rounded-card px-4 py-3 text-left transition-colors duration-200",
                  selected ? "bg-action text-white" : "text-ink hover:bg-brand-bg",
                )
              }
              renderTab={({ label, hint, icon: Icon }, selected) => (
                <>
                  <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-small font-semibold">{label}</span>
                    <span className={cx("block truncate text-caption", selected ? "text-white" : "text-body")}>
                      {hint}
                    </span>
                  </span>
                </>
              )}
            />
          </div>

          <div className="lg:col-span-3" {...tabPanelProps("account", tab)}>
            {tab === "profile" && (
              <Panel
                title="Your details"
                description="How we address you, and how we reach you about an order."
              >
                <form onSubmit={handleSaveProfile} className="space-y-5">
                  <FormField
                    label="Full name"
                    name="full_name"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      setFieldErrors((c) => ({ ...c, full_name: "" }));
                    }}
                    onBlur={() =>
                      setFieldErrors((c) => ({
                        ...c,
                        full_name: validatePersonName(fullName) ?? "",
                      }))
                    }
                    error={fieldErrors.full_name}
                    required
                    autoComplete="name"
                  />
                  <FormField
                    label="Phone"
                    name="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setFieldErrors((c) => ({ ...c, phone: "" }));
                    }}
                    onBlur={() =>
                      setFieldErrors((c) => ({
                        ...c,
                        phone: (phone.trim() ? validatePhone(phone) : undefined) ?? "",
                      }))
                    }
                    error={fieldErrors.phone}
                    autoComplete="tel"
                    placeholder="e.g. 08039876543"
                  />

                  <p className="rounded-input bg-cream p-3 text-small text-body">
                    Your email address and account type are set by Kuyash Integrated Farm and cannot be
                    changed here. Your account type changes when an application is approved.
                  </p>

                  <div className="space-y-3 border-t border-border pt-5">
                    <ActionMessage notice={notice} at="details" />
                    <Button type="submit" loading={saving}>
                      {saving ? "Saving…" : "Save changes"}
                    </Button>
                  </div>
                </form>
              </Panel>
            )}

            {tab === "addresses" && (
              <Panel
                title="Delivery addresses"
                description="Saving one here fills in your details at checkout."
              >
                <div className="space-y-6">
                  <AddressForm onSaved={(saved) => setAddresses((current) => [...current, saved])} />

                  {addresses.length === 0 ? (
                    <EmptyState
                      icon={MapPin}
                      surface="cream"
                      title="No saved addresses yet."
                      description="Add one above and checkout fills it in for you."
                    />
                  ) : (
                    <ul className="divide-y divide-border border-t border-border">
                      {addresses.map((address) => (
                        <li key={address.id} className="flex items-start justify-between gap-4 py-4">
                          <div>
                            <p className="font-semibold text-ink">
                              {address.label}
                              {address.is_default && (
                                <span className={cx(PILL_CLASSES, TONE_CLASSES.success, "ml-2")}>Default</span>
                              )}
                            </p>
                            <p className="mt-0.5 text-small text-body">
                              {address.recipient_name} · {address.street}, {address.city},{" "}
                              {address.state}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Delete ${address.label}`}
                            onClick={() => handleDeleteAddress(address.id)}
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-pill text-tone-danger transition-colors duration-200 hover:bg-tone-danger-bg"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Panel>
            )}

            {tab === "applications" && (
              <Panel
                title="Wholesale & distributor applications"
                description="The status here is the real one, read from our records — not from this browser."
              >
                {applications.length === 0 ? (
                  // Two next steps, so not EmptyState (it takes one action).
                  <div className="flex flex-col items-center rounded-card border border-dashed border-control bg-cream px-6 py-12 text-center">
                    <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-pill bg-tone-neutral-bg text-tone-neutral">
                      <Briefcase className="h-6 w-6" aria-hidden />
                    </span>
                    <p className="mb-6 text-lead font-semibold text-ink">You haven&apos;t applied yet.</p>
                    <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
                      <Button href="/become-wholesaler" size="sm">
                        Apply for wholesale
                      </Button>
                      <Button href="/become-distributor" size="sm" variant="secondary">
                        Become a distributor
                      </Button>
                    </div>
                  </div>
                ) : (
                  <ul className="divide-y divide-border">
                    {applications.map((application) => (
                      <li key={application.id} className="py-4 first:pt-0">
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-ink">
                            {application.business_name}
                          </span>
                          <StatusPill kind="application" status={application.status} />
                        </div>
                        <p className="text-small text-body">
                          {application.application_type === "DISTRIBUTOR"
                            ? "Distributor"
                            : "Wholesale"}
                          {application.computed_tier ? ` · ${application.computed_tier.name}` : ""}
                          {application.states.length > 0
                            ? ` · ${application.states.length} ${
                                application.states.length === 1 ? "state" : "states"
                              }`
                            : ""}
                        </p>
                        {/* The reason, when there is one. Without this a
                            rejected applicant sees a red chip and nothing
                            else — no explanation, no way forward — which is
                            the worst moment in the product to go silent.
                            `decision_reason` is populated only on rejection
                            and is written for the applicant; the internal
                            `review_notes` are never sent here. */}
                        {application.status === "REJECTED" && application.decision_reason && (
                          <div className={cx("mt-3 rounded-card p-3", TONE_CLASSES.danger)}>
                            <p className="text-small font-semibold">Why this was not approved</p>
                            <p className="mt-1 text-small">{application.decision_reason}</p>
                            <p className="mt-2 text-small">
                              You are welcome to apply again once this is resolved.{" "}
                              <Link
                                href={
                                  application.application_type === "DISTRIBUTOR"
                                    ? "/become-distributor"
                                    : "/become-wholesaler"
                                }
                                className="font-semibold underline"
                              >
                                Start a new application
                              </Link>
                              .
                            </p>
                          </div>
                        )}

                        <p className="mt-1 text-caption text-body">
                          Submitted{" "}
                          {new Date(application.submitted_at).toLocaleDateString("en-NG", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}
                          {application.reviewed_at
                            ? ` · reviewed ${new Date(
                                application.reviewed_at,
                              ).toLocaleDateString("en-NG", {
                                day: "numeric",
                                month: "long",
                                year: "numeric",
                              })}`
                            : " · not yet reviewed"}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            )}

            {tab === "business" && VERIFIED_BUSINESS.has(user.account_type) && (
              <Panel
                title="Business details"
                description="CAC, tax and bank account numbers are stored encrypted and shown by their last four characters."
              >
                <BusinessDetailsSection />
              </Panel>
            )}

            {tab === "academy" && (
              <Panel
                title="Your class bookings"
                description="Bookings are held on our system, so they survive clearing your browser."
              >
                {registrations.length === 0 ? (
                  <EmptyState
                    icon={GraduationCap}
                    surface="cream"
                    title="No bookings yet."
                    action={{ label: "Browse upcoming classes", href: "/academy#classes" }}
                  />
                ) : (
                  <ul className="divide-y divide-border">
                    {registrations.map((registration) => (
                      <li
                        key={registration.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0"
                      >
                        <div>
                          <Link
                            href={`/academy/registrations/${registration.reference}`}
                            className="font-semibold text-ink underline-offset-4 transition-colors duration-200 hover:text-label hover:underline"
                          >
                            {registration.class_title}
                          </Link>
                          <p className="mt-0.5 text-small text-body">
                            {new Date(registration.scheduled_date).toLocaleDateString("en-NG", {
                              weekday: "short",
                              day: "numeric",
                              month: "long",
                              year: "numeric",
                            })}
                            {" · "}
                            {Number(registration.price) === 0
                              ? "Free"
                              : formatPrice(Number(registration.price))}
                          </p>
                        </div>
                        <span
                          className={cx(PILL_CLASSES, TONE_CLASSES[REGISTRATION_TONE[registration.status] ?? "neutral"])}
                        >
                          {statusLabel(registration.status)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            )}

            {tab === "settings" && (
              <div className="space-y-6">
                <TwoFactorSection />

                <Panel
                  title="Change password"
                  description="You will stay signed in on this device."
                >
                  <form onSubmit={handleChangePassword} className="space-y-5">
                    <FormField
                      label="Current password"
                      name="current"
                      type="password"
                      value={passwords.current}
                      onChange={(e) => {
                        setPasswords({ ...passwords, current: e.target.value });
                        setFieldErrors((c) => ({ ...c, current: "" }));
                      }}
                      error={fieldErrors.current}
                      required
                      autoComplete="current-password"
                    />
                    <FormField
                      label="New password"
                      name="next"
                      type="password"
                      value={passwords.next}
                      onChange={(e) => {
                        setPasswords({ ...passwords, next: e.target.value });
                        setFieldErrors((c) => ({ ...c, next: "" }));
                      }}
                      error={fieldErrors.next}
                      required
                      autoComplete="new-password"
                    />
                    <FormField
                      label="Confirm new password"
                      name="confirm"
                      type="password"
                      value={passwords.confirm}
                      onChange={(e) => {
                        setPasswords({ ...passwords, confirm: e.target.value });
                        setFieldErrors((c) => ({ ...c, confirm: "" }));
                      }}
                      error={fieldErrors.confirm}
                      required
                      autoComplete="new-password"
                    />

                    <div className="space-y-3 border-t border-border pt-5">
                      <ActionMessage notice={notice} at="password" />
                      <Button type="submit" loading={saving}>
                        {saving ? "Saving…" : "Change password"}
                      </Button>
                    </div>
                  </form>
                </Panel>

                <SignOutEverywhereSection />

                <YourDataSection />
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
