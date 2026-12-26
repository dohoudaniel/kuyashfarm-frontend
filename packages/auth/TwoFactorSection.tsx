"use client";

/**
 * Turning two-factor authentication on and off.
 *
 * Three states, and the middle one is the whole reason enrolment is not a
 * single button:
 *
 *  1. **Off** — offer to set it up.
 *  2. **Scanning** — a QR code is on screen and a device row exists, but
 *     two-factor is *not* on. It only switches on once a code from the app is
 *     accepted. Skipping that step locks people out at their next sign-in with
 *     a secret they never successfully scanned, and the resulting support call
 *     cannot be safely resolved — the person asking to be let back in is
 *     indistinguishable from an attacker.
 *  3. **On** — show how many recovery codes are left, and offer to replace
 *     them or turn the whole thing off.
 *
 * Recovery codes are shown exactly once, at the moment they are generated.
 * They are stored hashed, so there is no second chance and no "show them
 * again" — the UI has to make that obvious before the user navigates away.
 */

import { useCallback, useEffect, useState, useRef } from "react";
import Image from "next/image";
import { AlertTriangle, Check, Copy, Download, Loader2, ShieldCheck, ShieldOff } from "lucide-react";

import { PasswordToggle } from "@kuyash/ui/PasswordToggle";
import { ApiError } from "@kuyash/api/client";
import {
  beginTwoFactorEnrolment,
  confirmTwoFactor,
  disableTwoFactor,
  getTwoFactorStatus,
  regenerateRecoveryCodes,
  type TwoFactorEnrolment,
  type TwoFactorStatus,
} from "@kuyash/api/auth";

/**
 * Save the recovery codes as a text file (RC-1). Made in the browser from
 * what is already on screen: nothing is sent anywhere.
 */
function downloadCodes(codes: string[]) {
  const text = [
    "Kuyash Farms: two-factor recovery codes",
    "",
    "Each code works once, in place of a code from your app, if you lose your phone.",
    "Keep this file somewhere safe and private.",
    "",
    ...codes,
    "",
  ].join("\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "kuyash-recovery-codes.txt";
  link.click();
  // Released after the browser has started the download.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

const CODE_ACTION =
  "flex min-h-11 items-center gap-1.5 rounded-full px-4 text-caption font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tone-warning focus-visible:ring-offset-2";

export function TwoFactorSection({
  onStatus,
  bare = false,
}: {
  /** Told each time the status is (re)loaded: the admin gate waits on it. */
  onStatus?: (status: TwoFactorStatus) => void;
  /**
   * Drawn as a part of a larger settings card (the customer's Sign-in and
   * security): no card of its own, an h3, and the customer-facing name.
   */
  bare?: boolean;
} = {}) {
  const Heading = bare ? "h3" : "h2";
  const [status, setStatus] = useState<TwoFactorStatus | null>(null);
  const [pwVisible, setPwVisible] = useState(false);
  const [enrolment, setEnrolment] = useState<TwoFactorEnrolment | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);

  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  // The password asked for before setup starts, kept apart from the one that
  // guards new codes and turning it off.
  const [starting, setStarting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  // Held in a ref so a parent passing a new function each render does not
  // reload the status each render.
  const onStatusRef = useRef(onStatus);
  useEffect(() => {
    onStatusRef.current = onStatus;
  }, [onStatus]);

  const load = useCallback(async () => {
    try {
      const next = await getTwoFactorStatus();
      setStatus(next);
      onStatusRef.current?.(next);
    } catch {
      /* the section simply does not render its detail */
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function start(event?: React.FormEvent) {
    event?.preventDefault();
    // An account that only signs in with Google has no password to ask for.
    if (!starting && status?.has_password !== false) {
      setError("");
      setStarting(true);
      return;
    }
    setBusy(true);
    setError("");
    try {
      setEnrolment(await beginTwoFactorEnrolment(password));
      setStarting(false);
      setPassword("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not start setup.");
    } finally {
      setBusy(false);
    }
  }

  async function confirm(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await confirmTwoFactor(code);
      setCodes(result.recovery_codes);
      setEnrolment(null);
      setCode("");
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "That code is not right.");
    } finally {
      setBusy(false);
    }
  }

  async function turnOff(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await disableTwoFactor(password);
      setPassword("");
      setCodes(null);
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not turn that off.");
    } finally {
      setBusy(false);
    }
  }

  async function replaceCodes(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await regenerateRecoveryCodes(password);
      setCodes(result.recovery_codes);
      setPassword("");
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not issue new codes.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="two-factor-title"
      className={bare ? "border-t border-border pt-4" : "rounded-2xl bg-white p-6 shadow-sm"}
    >
      <div className="mb-4 flex items-start gap-3">
        {status?.enabled ? (
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-tone-success" />
        ) : (
          <ShieldOff className="mt-0.5 h-5 w-5 shrink-0 text-body" />
        )}
        <div>
          <Heading id="two-factor-title" className="font-semibold text-ink">
            {bare ? "Two-step sign-in" : "Two-factor authentication"}
          </Heading>
          <p className="mt-1 text-small text-body">
            {status?.enabled
              ? "On. You will be asked for a code from your app each time you sign in."
              : "A code from an app on your phone, as well as your password."}
          </p>
          {status?.recommended && !status.enabled && (
            <p className="mt-2 rounded-input bg-tone-warning-bg px-3 py-2 text-caption text-tone-warning">
              Strongly recommended for back-office accounts.
            </p>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-input border border-tone-danger bg-tone-danger-bg px-4 py-3 text-small text-tone-danger"
        >
          {error}
        </div>
      )}

      {/* Shown once, immediately after generation. Stored hashed, so there is
          no way to show them again — which the copy has to say plainly. */}
      {codes && (
        <div className="mb-4 rounded-input border border-tone-warning bg-tone-warning-bg p-4">
          <div className="mb-2 flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-tone-warning" />
            <p className="text-small font-semibold text-tone-warning">
              Save these now. They are not shown again.
            </p>
          </div>
          <p className="mb-3 text-caption text-tone-warning">
            Each works once, in place of a code from your app, if you lose your phone.
          </p>
          <ul className="mb-3 grid grid-cols-2 gap-1 font-code text-small text-tone-warning">
            {codes.map((recovery) => (
              <li key={recovery}>{recovery}</li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(codes.join("\n"));
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className={`${CODE_ACTION} bg-tone-warning text-white`}
            >
              {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
              {copied ? "Copied" : "Copy all"}
            </button>
            <button
              type="button"
              onClick={() => downloadCodes(codes)}
              className={`${CODE_ACTION} border border-tone-warning bg-white text-tone-warning`}
            >
              <Download className="h-3.5 w-3.5" aria-hidden />
              Download
            </button>
          </div>
        </div>
      )}

      {enrolment ? (
        <div className="space-y-4">
          <p className="text-small text-body">
            Scan this with Google Authenticator, 1Password, Authy or similar.
          </p>
          {/* A data URI, so nothing is fetched from a third party to render a
              QR code that encodes a shared secret. */}
          <Image
            src={enrolment.qr_code}
            alt="QR code for two-factor setup"
            width={180}
            height={180}
            unoptimized
            className="rounded-input border border-border bg-white p-2"
          />
          <details className="text-small">
            <summary className="cursor-pointer text-body">Can&apos;t scan it?</summary>
            <p className="mt-2 break-all rounded-input bg-cream p-3 font-code text-caption">
              {enrolment.secret}
            </p>
          </details>

          <form onSubmit={confirm} className="space-y-3">
            <label htmlFor="totp" className="block text-small font-medium text-body">
              Enter the six-digit code from your app
            </label>
            <input
              id="totp"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              className="w-full max-w-[12rem] rounded-input border border-control px-4 py-2.5 text-center tracking-[0.3em] focus:border-transparent focus:ring-2 focus:ring-action"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="flex items-center gap-2 rounded-full bg-action min-h-11 px-5 py-2.5 text-small font-semibold text-white hover:bg-action-hover disabled:opacity-60"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                Turn on
              </button>
              <button
                type="button"
                onClick={() => setEnrolment(null)}
                className="rounded-full min-h-11 px-5 py-2.5 text-small font-medium text-body hover:text-ink"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      ) : status?.enabled ? (
        <div className="space-y-4">
          <p className="text-small text-body">
            {status.recovery_codes_remaining} recovery code
            {status.recovery_codes_remaining === 1 ? "" : "s"} left.
            {status.recovery_codes_remaining <= 2 && (
              <span className="font-semibold text-tone-warning"> Consider issuing new ones.</span>
            )}
          </p>

          {status.has_password === false ? (
            // Signed up with Google: asking for a password they never had left
            // no way to renew codes or turn this off (A4 AUTH-28).
            <p className="text-small text-body">
              New recovery codes and turning this off both ask for a password, and you sign in with Google.{" "}
              <a
                href={`${process.env.SITE_URL ?? ""}/forgot-password`}
                className="font-semibold text-action underline hover:no-underline"
              >
                Set a password
              </a>{" "}
              with a link we email you, then come back. Google sign-in keeps working.
            </p>
          ) : (
          <form onSubmit={replaceCodes} className="flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor="pw-2fa" className="mb-1 block text-small font-medium text-body">
                Confirm your password
              </label>
              <div className="relative">
                <input
                  id="pw-2fa"
                  type={pwVisible ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  autoComplete="current-password"
                  className="w-full rounded-input border border-control py-2.5 pl-4 pr-11 focus:border-transparent focus:ring-2 focus:ring-action"
                />
                <PasswordToggle
                  visible={pwVisible}
                  onToggle={() => setPwVisible((was) => !was)}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="rounded-full border border-border min-h-11 px-5 py-2.5 text-small font-semibold hover:bg-brand-bg disabled:opacity-60"
            >
              New recovery codes
            </button>
            {/* The password is required again on purpose: a stolen access
                token is exactly what a second factor exists to survive. */}
            <button
              type="button"
              onClick={turnOff}
              disabled={busy || !password}
              className="rounded-full min-h-11 px-5 py-2.5 text-small font-semibold text-tone-danger hover:bg-tone-danger-bg disabled:opacity-50"
            >
              Turn off
            </button>
          </form>
          )}
        </div>
      ) : starting ? (
        <form onSubmit={start} className="space-y-3">
          <div className="max-w-sm">
            <label htmlFor="pw-2fa-start" className="mb-1 block text-small font-medium text-body">
              Enter your password to continue
            </label>
            <div className="relative">
              <input
                id="pw-2fa-start"
                type={pwVisible ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                autoFocus
                autoComplete="current-password"
                className="w-full rounded-input border border-control py-2.5 pl-4 pr-11 focus:border-transparent focus:ring-2 focus:ring-action"
              />
              <PasswordToggle visible={pwVisible} onToggle={() => setPwVisible((was) => !was)} />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="flex items-center gap-2 rounded-full bg-action min-h-11 px-5 py-2.5 text-small font-semibold text-white hover:bg-action-hover disabled:opacity-60"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Continue
            </button>
            <button
              type="button"
              onClick={() => {
                setStarting(false);
                setPassword("");
                setError("");
              }}
              className="rounded-full min-h-11 px-5 py-2.5 text-small font-medium text-body hover:text-ink"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => void start()}
          disabled={busy}
          className="flex items-center gap-2 rounded-full bg-action min-h-11 px-5 py-2.5 text-small font-semibold text-white hover:bg-action-hover disabled:opacity-60"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Set up two-factor authentication
        </button>
      )}
    </section>
  );
}
