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
 *
 * **Part E (16 December 2026).** The approved customer-area design replaces the
 * tabs with one page of sections: Profile, Delivery addresses, Sign-in and
 * security, Business accounts. A Settings nav jumps between them on a wide
 * screen; on a phone the design's menu sits above them, with Saved, My
 * classes, the public site and Sign out. Class bookings moved to My classes.
 */

import { useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Loader2, Pencil, Trash2, User as UserIcon } from "lucide-react";

import { Button, PILL_CLASSES, StatusPill, TONE_CLASSES, cx } from "@kuyash/ui";
import { ActionMessage, type Notice } from "@kuyash/ui/ActionMessage";
import { ConfirmDialog } from "@kuyash/ui/ConfirmDialog";
import { FormField } from "@kuyash/ui/FormField";
import { AvatarUploader } from "@/components/account/AvatarUploader";
import { InShell } from "@/components/account/AccountContext";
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

/** Approved accounts only: the API refuses business details to anyone else (F7). */
const VERIFIED_BUSINESS: ReadonlySet<AccountType> = new Set([
  "WHOLESALE_VERIFIED",
  "DISTRIBUTOR_VERIFIED",
]);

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

/** The settings sections, for the wide-screen nav. */
const SECTIONS = [
  { id: "profile", label: "Profile" },
  { id: "addresses", label: "Delivery addresses" },
  { id: "security", label: "Sign-in and security" },
  { id: "business", label: "Business accounts" },
] as const;

/** A white settings card, with its serif heading as the region's name. */
function Section({
  id,
  title,
  action,
  children,
}: {
  id: string;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-24 rounded-card border border-border bg-white p-6"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 id={`${id}-title`} className="font-serif text-h4 font-bold text-ink">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A row in a settings card: what it is, where it stands, and its button. */
function Row({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 pb-4">
      <div className="flex min-w-56 flex-1 flex-col gap-1">
        <span className="text-base font-semibold text-ink">{title}</span>
        <span className="text-small text-body">{body}</span>
      </div>
      {children}
    </div>
  );
}

/** A secondary pill button, as the design draws its row actions. */
const ROW_BUTTON =
  "inline-flex min-h-11 items-center rounded-pill border border-action bg-white px-5 text-small font-semibold text-label transition-colors hover:bg-brand-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action";

/** What the page shows before it knows who is signed in, and after it knows nobody is. */
function SignedOutShell({ children }: { children: React.ReactNode }) {
  const inShell = useContext(InShell);
  return (
    <main className={cx("min-h-screen", !inShell && "bg-cream pb-section pt-28")}>
      <div className="mx-auto max-w-md px-4 py-section-sm text-center">{children}</div>
    </main>
  );
}

export default function ProfileClient() {
  const { user, isAuthenticated, isLoading, updateProfile, logout } = useAuth();
  const router = useRouter();
  const inShell = useContext(InShell);
  /** The address being edited, "new" for one being added, or null. */
  const [editing, setEditing] = useState<Address | "new" | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);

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
  /** The address the delete dialog is asking about. */
  const [deleting, setDeleting] = useState<Address | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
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
      /* the address list simply stays empty */
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    void loadAddresses();
    void myApplications().then(setApplications, () => setApplications([]));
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

  /** It used to go at one tap, and a failure said nothing (A4 FE-24). */
  async function handleDeleteAddress(address: Address) {
    setDeleteBusy(true);
    setNotice(null);
    try {
      await authApi.deleteAddress(address.id);
      setAddresses((shown) => shown.filter((entry) => entry.id !== address.id));
      setNotice({ at: "addresses", tone: "success", text: `${address.label} was deleted.` });
      void loadAddresses();
    } catch (caught) {
      setNotice({
        at: "addresses",
        tone: "danger",
        text: caught instanceof ApiError ? caught.message : `${address.label} was not deleted. Please try again.`,
      });
    } finally {
      setDeleteBusy(false);
      setDeleting(null);
    }
  }

  // Every state has the page's h1 (D-20): signed out, it had none.
  if (isLoading) {
    return (
      <SignedOutShell>
        <h1 className="mb-6 font-serif text-h3 font-bold text-ink">Your account</h1>
        <div role="status" className="flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-label" aria-hidden />
          <span className="sr-only">Loading your account</span>
        </div>
      </SignedOutShell>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <SignedOutShell>
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-pill bg-brand-bg text-label">
          <UserIcon className="h-6 w-6" aria-hidden />
        </span>
        <h1 className="mb-3 font-serif text-h3 font-bold text-ink">Your account</h1>
        <p className="mb-6 text-base text-body">
          Sign in to manage your details, delivery addresses and applications.
        </p>
        <Button href="/login?next=/profile">Sign in</Button>
      </SignedOutShell>
    );
  }

  const verifiedBusiness = VERIFIED_BUSINESS.has(user.account_type);
  const isRetail = user.account_type === "RETAIL";
  const defaultAddress = addresses.find((entry) => entry.is_default) ?? addresses[0];

  /** The phone menu's rows: [title, note, warn, href]. */
  const menu: { name: string; rows: { title: string; note: string; warn?: boolean; href: string }[] }[] = [
    {
      name: "Your things",
      rows: [
        { title: "Saved for later", note: "Products you kept for another day", href: "/saved" },
        { title: "My classes", note: "Your academy bookings", href: "/academy/dashboard" },
      ],
    },
    {
      name: "Settings",
      rows: [
        {
          title: "Profile",
          note: user.phone ? "Name, phone and photograph" : "Add a phone number so our driver can call you",
          warn: !user.phone,
          href: "#profile",
        },
        {
          title: "Delivery addresses",
          note: defaultAddress
            ? `${defaultAddress.label}, ${defaultAddress.state}${defaultAddress.is_default ? " (default)" : ""}`
            : "None saved yet",
          href: "#addresses",
        },
        { title: "Sign-in and security", note: "Password, two-step sign-in, devices", href: "#security" },
      ],
    },
  ];

  return (
    <main className={cx("min-h-screen", !inShell && "bg-cream pb-section pt-28")}>
      <div className="mx-auto flex max-w-content flex-col gap-8 px-4 pt-6 pb-12 sm:px-6 lg:flex-row lg:items-start lg:px-8 lg:pt-8">
        {/* Wide screens: the design's Settings nav, beside the sections. */}
        <nav aria-label="Settings" className="hidden shrink-0 lg:sticky lg:top-24 lg:flex lg:w-52 lg:flex-col lg:gap-0.5">
          <p className="mb-4 font-serif text-h3 font-bold text-ink" aria-hidden>
            Account
          </p>
          {SECTIONS.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="flex min-h-11 items-center rounded-input px-3.5 text-small font-semibold text-ink transition-colors hover:bg-brand-bg hover:text-label focus-visible:outline-2 focus-visible:outline-action"
            >
              {section.label}
            </a>
          ))}
        </nav>

        <div className="flex min-w-0 max-w-3xl flex-1 flex-col gap-6">
          {/* Who this is: the photograph, the name and the kind of account. */}
          <header className="flex flex-wrap items-end gap-4">
            <AvatarUploader onMessage={announce} size={72} />
            <div className="min-w-0 flex-1 pb-1">
              <h1 className="font-serif text-h3 font-bold text-ink md:text-h2">{user.full_name || "Your account"}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-small text-body">
                <span>{ACCOUNT_TYPE_LABEL[user.account_type]}</span>
                {user.gets_bulk_pricing && (
                  <span className={cx(PILL_CLASSES, TONE_CLASSES.success)}>Bulk pricing active</span>
                )}
              </p>
              <p className="mt-1 text-caption text-body">
                Member since{" "}
                {new Date(user.date_joined).toLocaleDateString("en-NG", { month: "long", year: "numeric" })}
              </p>
            </div>
          </header>

          {/* The photograph's and the verification email's results. */}
          <ActionMessage notice={notice} at="top" />

          {/* Phones: the design's menu, then the same sections below it. */}
          <div className="flex flex-col gap-4 lg:hidden">
            {menu.map((group) => (
              <section key={group.name} aria-label={group.name} className="flex flex-col gap-1.5">
                <h2 className="mx-1 text-small font-semibold text-body">{group.name}</h2>
                <ul className="rounded-card border border-border bg-white px-4">
                  {group.rows.map((row) => (
                    <li key={row.title} className="border-t border-border first:border-t-0">
                      <Link
                        href={row.href}
                        className="flex min-h-14 items-center gap-2.5 py-2 text-ink focus-visible:outline-2 focus-visible:outline-action"
                      >
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="text-base font-semibold">{row.title}</span>
                          <span className={cx("text-small", row.warn ? "text-tone-warning" : "text-body")}>
                            {row.note}
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-body" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <Section id="profile" title="Profile">
            <form onSubmit={handleSaveProfile} className="flex flex-col gap-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  label="Full name"
                  name="full_name"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setFieldErrors((c) => ({ ...c, full_name: "" }));
                  }}
                  onBlur={() => setFieldErrors((c) => ({ ...c, full_name: validatePersonName(fullName) ?? "" }))}
                  error={fieldErrors.full_name}
                  required
                  autoComplete="name"
                />
                <div className="flex flex-col gap-1.5">
                  <FormField
                    label="Phone number"
                    name="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setFieldErrors((c) => ({ ...c, phone: "" }));
                    }}
                    onBlur={() =>
                      setFieldErrors((c) => ({ ...c, phone: (phone.trim() ? validatePhone(phone) : undefined) ?? "" }))
                    }
                    error={fieldErrors.phone}
                    autoComplete="tel"
                    placeholder="e.g. 08039876543"
                  />
                  {!user.phone && (
                    <p className="text-caption text-body">Add one so our driver can call you at the gate.</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 text-small">
                <span className="text-body">Email address</span>
                <span className="font-semibold text-ink">{user.email}</span>
                {user.is_email_verified ? (
                  <span className={cx(PILL_CLASSES, TONE_CLASSES.success)}>Verified</span>
                ) : (
                  <>
                    <span className={cx(PILL_CLASSES, TONE_CLASSES.warning)}>Not verified</span>
                    {/* "sent" is sticky: the API allows three a minute, and the
                        sending domain's reputation carries every customer's mail. */}
                    {resendState === "sent" ? (
                      <span role="status" className="text-body">
                        Sent. Check your inbox, and your spam folder.
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={resendState === "sending"}
                        onClick={resendVerification}
                        className="inline-flex min-h-11 items-center font-semibold text-label underline disabled:no-underline disabled:opacity-60"
                      >
                        {resendState === "sending" ? "Sending…" : "Resend the link"}
                      </button>
                    )}
                  </>
                )}
              </div>
              <p className="text-caption text-body">
                Your email address and account type are set by Kuyash Farms. Your account type changes when
                an application is approved.
              </p>

              <div className="flex flex-col gap-3">
                <ActionMessage notice={notice} at="details" />
                <div>
                  <Button type="submit" loading={saving}>
                    {saving ? "Saving…" : "Save changes"}
                  </Button>
                </div>
              </div>
            </form>
          </Section>

          <Section
            id="addresses"
            title="Delivery addresses"
            action={
              editing === null && (
                <button type="button" onClick={() => setEditing("new")} className={ROW_BUTTON}>
                  Add an address
                </button>
              )
            }
          >
            <ActionMessage notice={notice} at="addresses" />
            <ConfirmDialog
              open={deleting !== null}
              title="Delete this address?"
              description={deleting && `${deleting.label}: ${deleting.street}, ${deleting.city}. Orders already placed keep it.`}
              confirmLabel="Delete address"
              destructive
              busy={deleteBusy}
              onConfirm={() => deleting && void handleDeleteAddress(deleting)}
              onCancel={() => setDeleting(null)}
            />
            {editing === "new" && (
              <div className="mb-4">
                <AddressForm
                  onSaved={() => {
                    setEditing(null);
                    void loadAddresses();
                  }}
                  onCancel={() => setEditing(null)}
                />
              </div>
            )}

            {addresses.length === 0 ? (
              editing === null && (
                <p className="text-small text-body">
                  No saved addresses yet. Add one and checkout fills it in for you.
                </p>
              )
            ) : (
              <ul className="flex flex-col">
                {addresses.map((address) => (
                  <li key={address.id} className="border-t border-border py-4 first:border-t-0 first:pt-0">
                    {editing !== null && editing !== "new" && editing.id === address.id ? (
                      <AddressForm
                        initial={address}
                        onSaved={() => {
                          setEditing(null);
                          // Making one the default changes the others: read them again.
                          void loadAddresses();
                        }}
                        onCancel={() => setEditing(null)}
                      />
                    ) : (
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="flex flex-wrap items-center gap-2 text-base font-semibold text-ink">
                            {address.label}
                            {address.is_default && (
                              <span className={cx(PILL_CLASSES, "bg-brand-bg text-label")}>Default</span>
                            )}
                          </span>
                          <span className="text-small text-body">
                            {address.recipient_name}, {address.street}, {address.city}, {address.state}
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-label={`Edit ${address.label}`}
                          onClick={() => setEditing(address)}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-pill px-3 text-small font-semibold text-label hover:bg-brand-bg focus-visible:outline-2 focus-visible:outline-action"
                        >
                          <Pencil className="h-4 w-4" aria-hidden />
                          Edit
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${address.label}`}
                          onClick={() => setDeleting(address)}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-pill text-tone-danger transition-colors hover:bg-tone-danger-bg focus-visible:outline-2 focus-visible:outline-action"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section id="security" title="Sign-in and security">
            {/* Each part below draws a rule above itself. */}
            <Row title="Password" body="Change it any time. You stay signed in on this device.">
              <button
                type="button"
                aria-expanded={passwordOpen}
                aria-controls="password-form"
                onClick={() => {
                  setPasswordOpen((open) => !open);
                  setNotice(null);
                }}
                className={ROW_BUTTON}
              >
                Change password
              </button>
            </Row>

            {passwordOpen && (
              <form id="password-form" onSubmit={handleChangePassword} className="mb-4 flex flex-col gap-4 rounded-input border border-border p-4">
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
                <div className="flex flex-col gap-3">
                  <ActionMessage notice={notice} at="password" />
                  <div>
                    <Button type="submit" loading={saving}>
                      {saving ? "Saving…" : "Save new password"}
                    </Button>
                  </div>
                </div>
              </form>
            )}

            <div className="flex flex-col gap-4">
              <TwoFactorSection bare />
              <SignOutEverywhereSection bare />
              <YourDataSection bare />
            </div>
          </Section>

          {verifiedBusiness ? (
            <Section id="business" title="Business accounts">
              <BusinessDetailsSection />
            </Section>
          ) : (
            <section
              id="business"
              aria-labelledby="business-title"
              className="flex scroll-mt-24 flex-col gap-3.5 rounded-card bg-primary-dark p-7 text-white"
            >
              <h2 id="business-title" className="font-serif text-h4 font-bold text-wheat">
                {isRetail ? "Buying for a business?" : "Business accounts"}
              </h2>
              <p className="max-w-xl text-base text-on-dark-body">
                {isRetail
                  ? "You have a retail account. Apply below and we review it; you keep shopping as usual while you wait."
                  : "Your application is with us. You keep shopping at your current prices until it is approved."}
              </p>

              {applications.map((application) => (
                <div key={application.id} className="flex flex-col gap-1.5 border-t border-on-dark-body/20 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-base font-semibold">
                      {application.application_type === "DISTRIBUTOR" ? "Distributor" : "Wholesale"}:{" "}
                      {application.business_name}
                    </span>
                    <StatusPill kind="application" status={application.status} />
                  </div>
                  <p className="text-small text-on-dark-body">
                    Submitted{" "}
                    {new Date(application.submitted_at).toLocaleDateString("en-NG", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                    {application.reviewed_at ? ", reviewed" : ", not yet reviewed"}
                    {application.computed_tier ? `. Tier: ${application.computed_tier.name}` : ""}
                  </p>
                  {/* The reason, when there is one: a rejection with nothing
                      else is the worst moment in the product to go silent.
                      `decision_reason` is written for the applicant; the
                      internal `review_notes` are never sent here. */}
                  {application.status === "REJECTED" && application.decision_reason && (
                    <p className="text-small text-on-dark-body">
                      Why it was not approved: {application.decision_reason} You are welcome to apply again.
                    </p>
                  )}
                </div>
              ))}

              {BUSINESS_PATHS.filter((path) => isRetail || applications.some(
                (application) => application.application_type === path.type && application.status === "REJECTED",
              )).map((path) => (
                <div key={path.type} className="flex flex-wrap items-center gap-3 border-t border-on-dark-body/20 pt-4">
                  <div className="flex min-w-56 flex-1 flex-col gap-1">
                    <span className="text-base font-semibold">{path.title}</span>
                    <span className="text-small text-on-dark-body">{path.body}</span>
                  </div>
                  <Link
                    href={path.href}
                    className="inline-flex min-h-11 items-center rounded-pill bg-wheat px-5 text-small font-semibold text-primary-dark transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wheat"
                  >
                    {path.action}
                  </Link>
                </div>
              ))}
            </section>
          )}

          {/* Phones: the rest of the design's menu. */}
          <div className="flex flex-col gap-1 lg:hidden">
            <Link href="/" className="flex min-h-12 items-center px-1 text-base font-semibold text-label">
              View the public site
            </Link>
            <button
              type="button"
              onClick={() => {
                void logout();
                router.push("/");
              }}
              className="flex min-h-12 items-center px-1 text-left text-base font-semibold text-tone-danger"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}

/** The two ways to buy as a business, as the design words them. */
const BUSINESS_PATHS = [
  {
    type: "WHOLESALE",
    title: "Wholesale",
    body: "Buy in bulk for a shop, restaurant or kitchen at wholesale prices.",
    action: "Apply for wholesale",
    href: "/become-wholesaler",
  },
  {
    type: "DISTRIBUTOR",
    title: "Distributor",
    body: "Sell Kuyash produce in your area.",
    action: "Apply to distribute",
    href: "/become-distributor",
  },
] as const;
