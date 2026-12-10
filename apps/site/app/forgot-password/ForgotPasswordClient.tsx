"use client";

/**
 * Password reset request.
 *
 * The API answers identically whether or not the address is registered, so
 * this page must not say "no account found" — that would turn the form into an
 * account-enumeration oracle and undo the backend's deliberate choice.
 */

import { useState } from "react";
import Link from "next/link";
import { Loader2, MailCheck } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import { requestPasswordReset } from "@kuyash/api/auth";
import { validateEmail } from "@kuyash/site-kit/lib/validation";

export default function ForgotPasswordClient() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [emailError, setEmailError] = useState("");

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();

    // A typo'd address otherwise consumes one of the throttled reset attempts
    // and then shows the same "check your email" as a success, so the customer
    // waits for a message that was never going to arrive.
    const problem = validateEmail(email);
    if (problem) {
      setEmailError(problem);
      document.getElementById("email")?.focus();
      return;
    }

    setBusy(true);
    setError("");
    setEmailError("");
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (caught) {
      // Rate limiting is the realistic failure here; anything else is a
      // genuine outage. Neither reveals whether the account exists.
      setError(
        caught instanceof ApiError
          ? caught.message
          : "We couldn't send that just now. Please try again shortly.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <main className="flex min-h-screen items-center justify-center bg-canvas px-4 pt-24 pb-16">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm">
          {sent ? (
            <div className="text-center">
              <MailCheck className="mx-auto mb-4 h-12 w-12 text-primary" />
              <h1 className="mb-2 font-serif text-2xl font-bold text-ink">Check your email</h1>
              <p className="mb-6 text-body">
                If <span className="font-medium">{email}</span> has an account with us, a reset
                link is on its way. It expires in three days and can be used once.
              </p>
              <Link href="/login" className="text-sm font-semibold text-primary hover:underline">
                Back to sign in
              </Link>
            </div>
          ) : (
            <>
              <h1 className="mb-2 font-serif text-2xl font-bold text-ink">
                Reset your password
              </h1>
              <p className="mb-6 text-sm text-body">
                Enter the email on your account and we&apos;ll send you a link.
              </p>

              {error && (
                <div className="mb-4 rounded-lg border border-tone-danger/20 bg-tone-danger-bg px-4 py-3 text-sm text-tone-danger">
                  {error}
                </div>
              )}

              <form onSubmit={onSubmit} className="space-y-4">
                <div>
                  <label htmlFor="email" className="mb-1 block text-sm font-medium text-ink">
                    Email address
                  </label>
                  <input
                    id="email"
                    type="email"
                    placeholder="e.g. adaeze@gmail.com"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setEmailError("");
                    }}
                    onBlur={() => setEmailError(validateEmail(email) ?? "")}
                    required
                    autoComplete="email"
                    aria-invalid={!!emailError}
                    aria-describedby={emailError ? "email-error" : undefined}
                    className={`w-full rounded-lg border px-4 py-3 focus:ring-1 ${
                      emailError
                        ? "border-error-border focus:border-error-border focus:ring-error-border"
                        : "border-control focus:border-primary focus:ring-primary"
                    }`}
                  />
                  {emailError && (
                    <p id="email-error" role="alert" className="mt-1 text-sm text-error">
                      {emailError}
                    </p>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 font-semibold text-white hover:bg-secondary disabled:opacity-60"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {busy ? "Sending…" : "Send reset link"}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-body">
                Remembered it?{" "}
                <Link href="/login" className="font-semibold text-primary hover:underline">
                  Sign in
                </Link>
              </p>
            </>
          )}
        </div>
      </main>
    </>
  );
}
