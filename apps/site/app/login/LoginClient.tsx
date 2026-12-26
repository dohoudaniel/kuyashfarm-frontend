"use client";

/**
 * Sign in.
 *
 * The failure message is deliberately identical for a wrong password and an
 * unknown account — the API is vague on purpose and the page must not undo
 * that by being more helpful.
 *
 * The layout comes from `AuthShell`: a split page with no card, the farm
 * photograph down one side and this form set straight on the page.
 */
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

import { safeNext, withNext } from "@kuyash/auth/safe-redirect";
import {
  configuredAppUrls,
  destinationAfterSignIn,
  leavesTheSite,
} from "@kuyash/auth/destination";
import type { User } from "@kuyash/api/types";
import { useAuth } from "@kuyash/auth/AuthContext";
import { Mail, Lock, AlertCircle, ArrowRight, ShieldCheck } from "lucide-react";
import { isValid, validateEmail, validateFields, type FieldErrors } from "@kuyash/site-kit/lib/validation";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { SignInHandoff } from "@/components/auth/SignInHandoff";
import { AuthField, AuthHeading, AuthPending, AuthShell } from "@/components/auth/AuthShell";
import { useSignedInAway } from "@kuyash/auth/useSignedInAway";
import { ApiError } from "@kuyash/api/client";
import { resendVerification } from "@kuyash/api/auth";

export default function LoginClient() {
  const router = useRouter();
  const { login, completeTwoFactor } = useAuth();
  // Already signed in: this page is not for them (owner, 17 December 2026).
  const gate = useSignedInAway();
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  /**
   * The password was right but the address is not verified yet (backend B3:
   * unverified accounts cannot sign in). The API says so only after the
   * password matched, so offering the resend here reveals nothing new.
   */
  const [unverified, setUnverified] = useState(false);
  const [resendState, setResendState] = useState<"idle" | "sending" | "sent">("idle");

  /**
   * Set once the password is accepted and a second factor is needed. Holding
   * it in state keeps the whole sign-in on one page: a separate route would
   * need the challenge in the URL, where it lands in history and referrers.
   */
  const [challengeToken, setChallengeToken] = useState("");
  const [code, setCode] = useState("");
  /** Which code is being typed: six digits from the app, or a recovery code (TF-1). */
  const [codeKind, setCodeKind] = useState<"app" | "recovery">("app");

  /** Bound for an app: the hand-off card shows where, then goes (SA-8f). */
  const [handoff, setHandoff] = useState<{ user: Pick<User, "apps" | "full_name">; destination: string } | null>(null);

  /**
   * Where to go afterwards. The back-office guard sends people here with
   * `?next=/admin`, and dropping it would land an administrator on the shop
   * homepage after every sign-in. Only a path on this site is followed
   * (F7): anything else would make this page an open redirect.
   */
  const rawNext = useSearchParams().get("next");
  const next = safeNext(rawNext);

  /**
   * Off to wherever this account belongs (SA-5): an administrator, staff
   * member or driver to their app, by a full page load because it is another
   * origin, after the hand-off card (SA-8f); anyone else to `next` on this
   * site. `packages/auth/destination.ts` holds the rules, including the
   * open-redirect ones.
   */
  const go = (user: Pick<User, "apps" | "full_name"> | undefined) => {
    const destination = destinationAfterSignIn(user, rawNext, configuredAppUrls());
    if (leavesTheSite(destination)) setHandoff({ user: user ?? { apps: [], full_name: "" }, destination });
    else router.push(destination);
  };

  /**
   * Only the shape of what was typed, never anything about the account.
   *
   * The password rule is deliberately just "not empty". Applying the
   * create-a-password rules here would reject an older account's valid
   * password at the door, and "use at least 8 characters" is nonsense advice
   * when you are typing a password you already have. It would also hint at
   * what this account's password looks like, which this page exists not to do.
   */
  const rules = {
    email: validateEmail,
    password: (value: string) => (value ? undefined : "Enter your password."),
  };

  const handleBlur = (field: keyof typeof rules) => {
    const message = rules[field](formData[field]);
    setFieldErrors((current) => ({ ...current, [field]: message ?? "" }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setUnverified(false);
    setResendState("idle");

    const problems = validateFields(rules, formData);
    if (!isValid(problems)) {
      setFieldErrors(problems);
      document.getElementById(Object.keys(problems)[0]!)?.focus();
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const outcome = await login(formData.email, formData.password);

      // A correct password is only half a sign-in once a second factor is
      // enrolled. Nobody is signed in at this point and no tokens exist yet —
      // swap the form for the code prompt rather than navigating.
      if (outcome.twoFactorRequired) {
        setChallengeToken(outcome.challengeToken);
        return;
      }

      go(outcome.user);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.code === "email_not_verified") setUnverified(true);
      setError(err instanceof Error ? err.message : "Login failed. Please check your credentials.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    setResendState("sending");
    try {
      // The page sign-in would return to rides on the new link too (NV-5).
      await (next === "/"
        ? resendVerification(formData.email)
        : resendVerification(formData.email, next));
      setResendState("sent");
    } catch (err: unknown) {
      // Said in place of the first error: "on its way" kept people waiting
      // for an email nobody had sent (A4 AUTH-12).
      setError(err instanceof Error ? err.message : "The link was not sent. Please try again.");
      setResendState("idle");
    }
  };

  /** Switch between the app's code and a recovery code, with an empty box, focused. */
  const switchCodeKind = (kind: "app" | "recovery") => {
    setCodeKind(kind);
    setCode("");
    setError("");
  };

  const handleTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      go(await completeTwoFactor(challengeToken, code));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "That code is not right.");
      // Empty the box and put the cursor back: kept, the wrong code fills it
      // to its length, so the next one cannot be typed and Enter resends the
      // wrong one (P8-B-4).
      setCode("");
      document.getElementById("code")?.focus();
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
    setFieldErrors((current) => ({ ...current, [e.target.name]: "" }));
  };

  if (handoff) {
    return <SignInHandoff user={handoff.user} destination={handoff.destination} urls={configuredAppUrls()} />;
  }

  return (
    <AuthShell
      eyebrow="Welcome back"
      headline="Fresh from our fields to your"
      highlight="table."
      points={[
        "Track every order from the farm to your door",
        "Wholesale and distributor pricing applied automatically",
        "Your academy bookings and applications in one place",
      ]}
    >
      {gate !== "open" ? (
        <AuthPending state={gate} />
      ) : challengeToken ? (
        /* The password was right. Nobody is signed in yet — no tokens exist —
           and the challenge expires in five minutes. */
        <>
          <AuthHeading title="One more step">
            {codeKind === "app"
              ? "Enter the code from your authenticator app to finish signing in."
              : "Enter one of your recovery codes to finish signing in."}
          </AuthHeading>

          {error && <ErrorNote>{error}</ErrorNote>}

          <form onSubmit={handleTwoFactor} className="space-y-6">
            <div>
              <label htmlFor="code" className="mb-2 block text-sm font-medium text-ink">
                {codeKind === "app" ? "Authentication code" : "Recovery code"}
              </label>
              <div className="relative">
                <ShieldCheck className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-body" />
                {codeKind === "app" ? (
                  <input
                    key="app"
                    id="code"
                    name="code"
                    value={code}
                    // Digits only, six at most: a pasted "123 456" becomes
                    // "123456", and nothing longer can be sent (TF-1).
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                    required
                    autoFocus
                    // `one-time-code` lets a password manager and iOS fill it,
                    // and `inputMode` gives a phone the numeric keypad.
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    placeholder="123456"
                    className="block w-full rounded-xl border border-control bg-white py-3 pl-11 pr-4 text-center text-lg tracking-[0.4em] transition-colors duration-200 hover:border-accent focus:border-transparent focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                ) : (
                  <input
                    key="recovery"
                    id="code"
                    name="code"
                    value={code}
                    // Letters, digits and dashes, in capitals, as long as a
                    // code (XXXX-XXXX-XXXX-XXXX). The API ignores dashes and case.
                    onChange={(event) =>
                      setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 19))
                    }
                    required
                    // A new element (its own key), so this focuses it on the switch.
                    autoFocus
                    autoComplete="off"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    inputMode="text"
                    maxLength={19}
                    placeholder="XXXX-XXXX-XXXX-XXXX"
                    className="block w-full rounded-xl border border-control bg-white py-3 pl-11 pr-4 text-center font-code text-lg tracking-wider transition-colors duration-200 hover:border-accent focus:border-transparent focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                )}
              </div>
              <p className="mt-2 text-xs text-body">
                {codeKind === "app"
                  ? "Lost your phone? Each recovery code you saved works once, in place of this code."
                  : "One of the recovery codes you saved when you turned on two-factor authentication."}
              </p>
              <button
                type="button"
                onClick={() => switchCodeKind(codeKind === "app" ? "recovery" : "app")}
                className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-label underline underline-offset-4 hover:text-primary"
              >
                {codeKind === "app" ? "Use a recovery code instead" : "Use the code from your app"}
              </button>
            </div>

            <SubmitButton loading={isLoading} loadingLabel="Checking…">
              Verify
            </SubmitButton>

            <button
              type="button"
              onClick={() => {
                setChallengeToken("");
                setCode("");
                setCodeKind("app");
                setError("");
              }}
              className="min-h-11 w-full text-sm font-medium text-body transition-colors duration-200 hover:text-primary"
            >
              Use a different account
            </button>
          </form>
        </>
      ) : (
        <>
          <AuthHeading title="Sign in">
            Welcome back to Kuyash Integrated Farm.
          </AuthHeading>

          {error && <ErrorNote>{error}</ErrorNote>}

          {unverified && (
            <div className="mb-5 -mt-2 text-sm text-[var(--subtle)]">
              {resendState === "sent" ? (
                <p role="status">
                  If your address needs verifying, an email is on its way. Use the link in it,
                  then sign in.
                </p>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resendState === "sending"}
                  className="font-semibold text-[var(--brand)] underline underline-offset-2 disabled:opacity-60"
                >
                  {resendState === "sending" ? "Sending…" : "Send the link again"}
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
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
              placeholder="e.g. adaeze@gmail.com"
            />

            <AuthField
              id="password"
              name="password"
              type="password"
              label="Password"
              icon={Lock}
              required
              autoComplete="current-password"
              value={formData.password}
              onChange={handleChange}
              onBlur={() => handleBlur("password")}
              error={fieldErrors.password}
              placeholder="Your Kuyash Integrated Farm password"
              action={
                <Link
                  href="/forgot-password"
                  className="inline-flex min-h-11 items-center text-small font-medium text-action transition-colors duration-200 hover:underline"
                >
                  Forgot password?
                </Link>
              }
            />

            <SubmitButton loading={isLoading} loadingLabel="Signing in…">
              Sign in <ArrowRight className="h-4 w-4" />
            </SubmitButton>
          </form>

          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-edge" />
            <span className="eyebrow text-label">
              or
            </span>
            <span className="h-px flex-1 bg-edge" />
          </div>

          {/* Renders nothing unless GOOGLE_CLIENT_ID is set: a
              deployment without a Google project should show no Google button
              rather than one that fails when pressed. */}
          <GoogleSignInButton
            next={next}
            onSignedIn={go}
            onTwoFactorRequired={setChallengeToken}
          />

          <p className="mt-8 text-center text-sm text-body">
            Don&apos;t have an account?{" "}
            <Link
              href={withNext("/register", next)}
              className="font-semibold text-primary transition-colors duration-200 hover:text-secondary"
            >
              Create one
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}

function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="mb-6 flex items-start gap-3 rounded-xl border border-tone-danger/20 bg-tone-danger-bg p-4"
    >
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-tone-danger" />
      <p className="text-sm text-tone-danger">{children}</p>
    </div>
  );
}

function SubmitButton({
  loading,
  loadingLabel,
  children,
}: {
  loading: boolean;
  loadingLabel: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 font-semibold text-white transition-colors duration-200 hover:bg-secondary focus:ring-4 focus:ring-accent/40 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
    >
      {loading ? loadingLabel : children}
    </button>
  );
}
