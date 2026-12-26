"use client";

/**
 * Create an account.
 *
 * Submitting shows "check your email" whether or not the address was already
 * registered, and does **not** sign you in. Both are deliberate: saying
 * "that email is taken" would turn this form into an account-enumeration
 * oracle, which is exactly what the API refuses to be.
 *
 * The layout comes from `AuthShell`: a split page with no card, the farm
 * photograph down one side and this form set straight on the page.
 *
 * `?next=` (AB-6): a business page sends "Create an account" here with its
 * own address. Registration signs nobody in, so `next` rides on this page's
 * links to sign-in, which follows it, and is sent with the registration so
 * the emailed verification link carries it too (spec 17, NV-4). Only a path
 * on this site is kept (`withNext` uses sign-in's `safeNext`).
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { safeNext, withNext } from "@kuyash/auth/safe-redirect";
import { useAuth } from "@kuyash/auth/AuthContext";
import { useSignedInAway } from "@kuyash/auth/useSignedInAway";
import { Mail, Lock, User, Phone, AlertCircle, ArrowRight, Check } from "lucide-react";
import { ApiError } from "@kuyash/api/client";
import { resendVerification } from "@kuyash/api/auth";
import { AuthField, AuthHeading, AuthPending, AuthShell } from "@/components/auth/AuthShell";
import { useStoreConfig } from "@kuyash/site-kit/contact/StoreConfigContext";
import { farmFacts, sizedFarm } from "@/lib/facts";
import { AcceptTermsField } from "@kuyash/ui/AcceptTermsField";
import {
  fromApiFieldErrors,
  isValid,
  validateEmail,
  validateFields,
  validatePassword,
  validatePersonName,
  validatePhone,
  type FieldErrors,
} from "@kuyash/site-kit/lib/validation";

/**
 * The rules the server actually enforces, from `AUTH_PASSWORD_VALIDATORS`.
 *
 * The previous list promised uppercase, lowercase, a number and a special
 * character — none of which is checked anywhere, so it demanded work of the
 * customer for nothing and misdescribed the real rejections.
 */
const PASSWORD_RULES = [
  "At least 8 characters",
  "Not entirely numbers",
  "Not a commonly used password",
  "Not too similar to your name or email",
];

export default function RegisterClient() {
  // The farm's size from the facts (HN-5); "working farm" alone when unset.
  const farm = sizedFarm(farmFacts(useStoreConfig()), "working farm");
  const { register } = useAuth();
  // Already signed in: nothing to create (owner, 17 December 2026).
  const gate = useSignedInAway();
  const rawNext = useSearchParams().get("next");
  const signInHref = withNext("/login", rawNext);
  // Sent with the registration so the emailed link carries it too (NV-4);
  // home or anything safeNext refuses is not sent at all.
  const next = safeNext(rawNext);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [acceptTerms, setAcceptTerms] = useState(false);
  // "Check your email" replaces a long form: take the visitor to it, or the
  // page stays scrolled where the button was, on the footer, and a screen
  // reader hears nothing (P8-B-1). Focusing the heading scrolls it into view.
  const doneHeading = useRef<HTMLHeadingElement>(null);
  /** Back from "Check your email" to correct the address: go straight to it. */
  const correcting = useRef(false);
  useEffect(() => {
    if (submitted) doneHeading.current?.focus();
    else if (correcting.current) document.getElementById("email")?.focus();
  }, [submitted]);

  /**
   * The rules, keyed by input name.
   *
   * `phone` is optional here — the API takes it as `allow_blank` — so an empty
   * box is fine, but a filled-in one has to be a number somebody could answer.
   * A half-typed phone number is worse than none: it looks like a way to reach
   * the customer and is not.
   */
  const rules = {
    name: validatePersonName,
    email: validateEmail,
    phone: (value: string) => (value.trim() ? validatePhone(value) : undefined),
    password: validatePassword,
    confirmPassword: (value: string) =>
      !value
        ? "Re-enter the password."
        : value !== formData.password
          ? "The passwords do not match."
          : undefined,
  };

  const handleBlur = (field: keyof typeof rules) => {
    const message = rules[field](formData[field]);
    setFieldErrors((current) => ({ ...current, [field]: message ?? "" }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const problems = validateFields(rules, formData);
    if (!isValid(problems)) {
      setFieldErrors(problems);
      setError("Please correct the highlighted fields.");
      document.getElementById(Object.keys(problems)[0]!)?.focus();
      return;
    }

    if (!acceptTerms) {
      setFieldErrors({ accept_terms: "Accept the terms and privacy policy to create an account." });
      setError("Please correct the highlighted fields.");
      document.getElementById("accept_terms")?.focus();
      return;
    }

    setIsLoading(true);
    setFieldErrors({});

    try {
      // Field names match the API exactly. The previous version sent `name`
      // where the server expects `full_name` and omitted the required
      // `password_confirm`, so registration could never have succeeded.
      await register({
        email: formData.email,
        password: formData.password,
        password_confirm: formData.confirmPassword,
        full_name: formData.name,
        phone: formData.phone || undefined,
        accept_terms: acceptTerms,
        ...(next !== "/" && { next }),
      });
      setSubmitted(true);
    } catch (err: unknown) {
      // The server has the last word on passwords: it checks a 20,000-entry
      // common-password list and similarity to the name and email, neither of
      // which is reproducible here. Those verdicts land on the field.
      if (err instanceof ApiError) {
        setError(err.message);
        // This form's inputs are not named the way the API names its fields,
        // so a server error would otherwise attach to an input that does not
        // exist and render nowhere at all.
        const API_TO_INPUT: Record<string, string> = {
          full_name: "name",
          password_confirm: "confirmPassword",
        };
        const mapped: FieldErrors = {};
        for (const [field, message] of Object.entries(fromApiFieldErrors(err.fieldErrors))) {
          mapped[API_TO_INPUT[field] ?? field] = message;
        }
        setFieldErrors(mapped);
      } else {
        setError(err instanceof Error ? err.message : "Registration failed. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
    // Clear as it is corrected, so a message cannot outlive the problem.
    setFieldErrors((current) => ({ ...current, [e.target.name]: "" }));
  };

  const panel = {
    eyebrow: "Join Kuyash Integrated Farm",
    headline: "Good food starts at the",
    highlight: "source.",
    points: [
      "Order fresh produce, eggs, fish and poultry direct from the farm",
      "Apply for wholesale or distributor pricing from your account",
      `Book academy classes on our ${farm} in Uke Karu`,
    ],
  };

  if (gate !== "open") {
    return (
      <AuthShell {...panel}>
        <AuthPending state={gate} />
      </AuthShell>
    );
  }

  // Deliberately identical whether or not the address was already registered.
  // Saying "welcome!" for a new account and "that email is taken" for an
  // existing one would make this form an account-enumeration oracle, which is
  // exactly what the API now refuses to be.
  if (submitted) {
    return (
      <AuthShell {...panel}>
        <div className="py-6 text-center">
          <div className="mx-auto mb-6 inline-flex h-16 w-16 items-center justify-center rounded-full bg-mist text-primary">
            <Mail className="h-8 w-8" />
          </div>
          <h1
            ref={doneHeading}
            tabIndex={-1}
            className="scroll-mt-24 font-serif text-3xl font-bold text-ink focus:outline-none"
          >
            Check your email
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-body">
            We&apos;ve sent a message to{" "}
            <span className="font-semibold text-ink">{formData.email}</span>. Open the link
            inside to confirm your address, then sign in.
          </p>
          <p className="mt-4 rounded-xl bg-mist/50 p-3 text-xs leading-relaxed text-body">
            Nothing arrived? Check your spam folder. If you already had an account with us, the
            email explains how to get back in.
          </p>
          <SendAgain email={formData.email} next={next === "/" ? undefined : next} />
          <button
            type="button"
            onClick={() => {
              correcting.current = true;
              setSubmitted(false);
            }}
            className={TEXT_BUTTON}
          >
            Wrong address? Change it
          </button>
          <Link
            href={signInHref}
            className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 font-semibold text-white transition-colors duration-200 hover:bg-secondary"
          >
            Go to sign in <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell {...panel}>
      <AuthHeading title="Create your account">
        It takes a minute, and it is free.
      </AuthHeading>

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-xl border border-tone-danger/20 bg-tone-danger-bg p-4"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-tone-danger" />
          <p className="text-sm text-tone-danger">{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <AuthField
          id="name"
          name="name"
          type="text"
          label="Full name"
          icon={User}
          required
          autoComplete="name"
          value={formData.name}
          onChange={handleChange}
          onBlur={() => handleBlur("name")}
          error={fieldErrors.name}
          placeholder="e.g. Ada Okafor"
        />

        <AuthField
          id="email"
          name="email"
          type="email"
          label="Email address"
          icon={Mail}
          required
          autoComplete="email"
          value={formData.email}
          onChange={handleChange}
          onBlur={() => handleBlur("email")}
          error={fieldErrors.email}
          placeholder="e.g. ada.okafor@gmail.com"
        />

        <AuthField
          id="phone"
          name="phone"
          type="tel"
          label="Phone number"
          icon={Phone}
          autoComplete="tel"
          value={formData.phone}
          onChange={handleChange}
          onBlur={() => handleBlur("phone")}
          error={fieldErrors.phone}
          placeholder="e.g. 08039876543"
          action={<span className="text-xs text-body">Optional</span>}
        />

        <AuthField
          id="password"
          name="password"
          type="password"
          label="Password"
          icon={Lock}
          required
          autoComplete="new-password"
          value={formData.password}
          onChange={handleChange}
          onBlur={() => handleBlur("password")}
          error={fieldErrors.password}
          placeholder="At least 8 characters, not all numbers"
        />

        <AuthField
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          label="Confirm password"
          icon={Lock}
          required
          autoComplete="new-password"
          value={formData.confirmPassword}
          onChange={handleChange}
          onBlur={() => handleBlur("confirmPassword")}
          error={fieldErrors.confirmPassword}
          placeholder="Type that same password again"
        />

        <ul className="grid gap-1.5 rounded-xl bg-mist/50 p-4 sm:grid-cols-2">
          {PASSWORD_RULES.map((rule) => (
            <li key={rule} className="flex items-center gap-2 text-xs text-body">
              <Check className="h-3 w-3 shrink-0 text-primary" />
              {rule}
            </li>
          ))}
        </ul>

        <AcceptTermsField
          checked={acceptTerms}
          onChange={(checked) => {
            setAcceptTerms(checked);
            if (checked) setFieldErrors((current) => ({ ...current, accept_terms: "" }));
          }}
          error={fieldErrors.accept_terms}
        />

        <button
          type="submit"
          disabled={isLoading}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 font-semibold text-white transition-colors duration-200 hover:bg-secondary focus:ring-4 focus:ring-accent/40 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? (
            "Creating account…"
          ) : (
            <>
              Create account <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <p className="mt-8 text-center text-sm text-body">
        Already have an account?{" "}
        <Link
          href={signInHref}
          className="font-semibold text-primary transition-colors duration-200 hover:text-secondary"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}

const TEXT_BUTTON =
  "mt-2 inline-flex min-h-11 items-center text-sm font-medium text-label underline underline-offset-4 hover:text-primary disabled:opacity-60";

/**
 * The same email once more (A4 AUTH-12). The API answers alike whether or not
 * the address needs confirming, and sends one a minute at most without saying
 * so, hence the words.
 */
function SendAgain({ email, next }: { email: string; next?: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  async function send() {
    setState("sending");
    setError("");
    try {
      await resendVerification(email, next);
      setState("sent");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The email was not sent. Please try again.");
      setState("idle");
    }
  }

  return (
    <div className="mt-4 text-sm">
      {error && (
        <p role="alert" className="text-tone-danger">
          {error}
        </p>
      )}
      {state === "sent" ? (
        <p role="status" className="text-body">
          If this address still needs confirming, another email is on its way. We send one a minute
          at most, so give it a little time.
        </p>
      ) : (
        <button type="button" onClick={() => void send()} disabled={state === "sending"} className={TEXT_BUTTON}>
          {state === "sending" ? "Sending…" : "Send it again"}
        </button>
      )}
    </div>
  );
}
