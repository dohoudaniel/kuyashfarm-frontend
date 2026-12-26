"use client";

/**
 * Password reset completion.
 *
 * The backend has emailed this URL since Phase 1; the page did not exist, so
 * every reset dead-ended on a 404. The uid/token pair arrives as query
 * parameters and is only proven valid by the API call — there is no way to
 * check it client-side, and pretending otherwise would be security theatre.
 */

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";

import { PasswordToggle } from "@kuyash/ui/PasswordToggle";
import { ApiError } from "@kuyash/api/client";
import {
  fromApiFieldErrors,
  isValid,
  validateFields,
  validatePassword,
  validatePasswordConfirmation,
  type FieldErrors,
} from "@kuyash/site-kit/lib/validation";
import { confirmPasswordReset } from "@kuyash/api/auth";

export default function ResetPasswordClient() {
  const params = useSearchParams();
  const router = useRouter();

  const uid = params.get("uid") ?? "";
  const token = params.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  /** Used or expired: only a new link helps (A4 AUTH-32). */
  const [linkDead, setLinkDead] = useState(false);

  const linkComplete = Boolean(uid && token);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");

    const problems = validateFields(
      {
        new_password: validatePassword,
        new_password_confirm: (value: string) => validatePasswordConfirmation(password, value),
      },
      { new_password: password, new_password_confirm: confirm },
    );
    if (!isValid(problems)) {
      setFieldErrors(problems);
      // A reset link is single-use and expires. Burning one on a typo means
      // going back to the email and requesting another.
      document.getElementById(problems.new_password ? "password" : "confirm")?.focus();
      return;
    }

    setFieldErrors({});
    setBusy(true);
    try {
      await confirmPasswordReset({
        uid,
        token,
        new_password: password,
        new_password_confirm: confirm,
      });
      setDone(true);
      // Every other session was signed out server-side, so send them to log in.
      setTimeout(() => router.push("/login"), 2500);
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.message);
        setLinkDead(Boolean(caught.fieldErrors?.token));
        setFieldErrors(fromApiFieldErrors(caught.fieldErrors));
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <main className="flex min-h-screen items-center justify-center bg-canvas px-4 pt-24 pb-16">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm">
          {done ? (
            <div className="text-center">
              <CheckCircle2 className="mx-auto mb-4 h-12 w-12 text-tone-success" />
              <h1 className="mb-2 text-2xl font-bold text-ink">Password changed</h1>
              <p className="text-body">
                For your safety we signed out every other device. Taking you to sign in…
              </p>
            </div>
          ) : !linkComplete ? (
            <div className="text-center">
              <h1 className="mb-2 text-2xl font-bold text-ink">Incomplete link</h1>
              <p className="mb-6 text-body">
                That reset link is missing part of its address. Copy the whole link from your
                email, or ask for a new one.
              </p>
              <Link href="/forgot-password" className="inline-block rounded-full bg-primary px-6 py-3 font-semibold text-white hover:bg-secondary">
                Request a new link
              </Link>
            </div>
          ) : (
            <>
              <h1 className="mb-2 font-serif text-2xl font-bold text-ink">
                Choose a new password
              </h1>
              <p className="mb-6 text-sm text-body">
                Reset links expire after an hour and work only once.
              </p>

              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-tone-danger/20 bg-tone-danger-bg px-4 py-3 text-sm text-tone-danger"
                >
                  {error}
                  {linkDead && (
                    <Link href="/forgot-password" className="mt-2 block font-semibold underline hover:no-underline">
                      Request a new link
                    </Link>
                  )}
                </div>
              )}

              <form onSubmit={onSubmit} className="space-y-4">
                <div>
                  <label htmlFor="password" className="mb-1 block text-sm font-medium text-ink">
                    New password
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      type={visible ? "text" : "password"}
                      placeholder="Your new password"
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setFieldErrors((current) => ({ ...current, new_password: "" }));
                      }}
                      onBlur={() =>
                        setFieldErrors((current) => ({
                          ...current,
                          new_password: validatePassword(password) ?? "",
                        }))
                      }
                      required
                      // Eight, not ten. The server's MinimumLengthValidator is
                      // set to 8, so `minLength={10}` had the browser silently
                      // blocking passwords the API would have accepted.
                      minLength={8}
                      autoComplete="new-password"
                      aria-invalid={!!fieldErrors.new_password}
                      aria-describedby={fieldErrors.new_password ? "password-error" : undefined}
                      className={`w-full rounded-lg border px-4 py-3 pr-11 focus:ring-1 ${
                        fieldErrors.new_password
                          ? "border-error-border focus:border-error-border focus:ring-error-border"
                          : "border-control focus:border-primary focus:ring-primary"
                      }`}
                    />
                    <PasswordToggle
                      visible={visible}
                      onToggle={() => setVisible((was) => !was)}
                    />
                  </div>
                  {fieldErrors.new_password && (
                    <p id="password-error" role="alert" className="mt-1 text-xs text-error">
                      {fieldErrors.new_password}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-body">
                    At least 8 characters, not all numbers, and not a password everyone uses.
                  </p>
                </div>

                <div>
                  <label htmlFor="confirm" className="mb-1 block text-sm font-medium text-ink">
                    Confirm new password
                  </label>
                  <input
                    id="confirm"
                    type={visible ? "text" : "password"}
                    placeholder="Type that same password again"
                    value={confirm}
                    onChange={(event) => {
                      setConfirm(event.target.value);
                      setFieldErrors((current) => ({ ...current, new_password_confirm: "" }));
                    }}
                    onBlur={() =>
                      setFieldErrors((current) => ({
                        ...current,
                        new_password_confirm: validatePasswordConfirmation(password, confirm) ?? "",
                      }))
                    }
                    required
                    autoComplete="new-password"
                    aria-invalid={!!fieldErrors.new_password_confirm}
                    aria-describedby={
                      fieldErrors.new_password_confirm ? "confirm-error" : undefined
                    }
                    className={`w-full rounded-lg border px-4 py-3 focus:ring-1 ${
                      fieldErrors.new_password_confirm
                        ? "border-error-border focus:border-error-border focus:ring-error-border"
                        : "border-control focus:border-primary focus:ring-primary"
                    }`}
                  />
                  {fieldErrors.new_password_confirm && (
                    <p id="confirm-error" role="alert" className="mt-1 text-xs text-error">
                      {fieldErrors.new_password_confirm}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 font-semibold text-white hover:bg-secondary disabled:opacity-60"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {busy ? "Saving…" : "Change password"}
                </button>
              </form>
            </>
          )}
        </div>
      </main>
    </>
  );
}
