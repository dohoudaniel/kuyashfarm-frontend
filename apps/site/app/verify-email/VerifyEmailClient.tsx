"use client";

/**
 * Email verification landing page.
 *
 * The backend has been emailing this URL since Phase 1 and the page did not
 * exist, so every verification link 404'd. The token arrives as query
 * parameters and is posted straight to the API — it is single-use and dies the
 * moment the address is verified.
 *
 * Opened in a browser other than the one that signed up, the link asks for a
 * password first (audit A4, AUTH-1; owner decision, 23 December 2026). Anyone
 * can sign up with somebody else's address, so the password already on the
 * account may be a stranger's; choosing one here replaces it.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";

import { PasswordToggle } from "@kuyash/ui/PasswordToggle";
import { ApiError } from "@kuyash/api/client";
import { resendVerification } from "@kuyash/api/auth";
import { validateEmail, validatePassword } from "@kuyash/site-kit/lib/validation";
import { useAuth } from "@kuyash/auth/AuthContext";
import { safeNext, withNext } from "@kuyash/auth/safe-redirect";

type State = "working" | "password" | "done" | "retry" | "failed" | "missing";

/** The API never judged the link: too many tries, a fault of ours, or no connection. */
function notCheckedYet(error: unknown): boolean {
  if (error instanceof ApiError) return error.status === 429 || error.status >= 500;
  return error instanceof TypeError; // what `fetch` throws when it cannot connect
}

/**
 * A signed-in customer shops inside the customer area (owner, 16 and
 * 17 December 2026): `/shop` is its market. `/categories` is the public
 * catalogue for visitors who are not signed in.
 */
const SIGNED_IN_MARKET = "/shop";

export default function VerifyEmailClient() {
  const params = useSearchParams();
  const { completeEmailVerification, user } = useAuth();

  const uid = params.get("uid");
  const token = params.get("token");
  // The page the person registered from, carried on the link (spec 17,
  // NV-6). Offered as "Continue", never followed by itself: they see that
  // verification worked first. Home or anything safeNext refuses is ignored.
  const next = safeNext(params.get("next"));
  const hasNext = next !== "/";
  // Derived during render, not set from an effect: whether the link is
  // complete is a pure function of the URL, and setting it in an effect causes
  // a cascading render for something already known on the first pass.
  const linkComplete = Boolean(uid && token);

  const [state, setState] = useState<State>(() => (linkComplete ? "working" : "missing"));
  const [message, setMessage] = useState("");
  // Whether the link also signed us in. A link that has already been used
  // verifies fine but issues no session, and telling that visitor they are
  // signed in when they are not sends them to a page that bounces them back.
  const [signedIn, setSignedIn] = useState(false);
  const attempted = useRef(false);
  // A link that fails for someone already signed in and confirmed is an old
  // one: asking twice and opening the newer link first spends the older
  // (P8-B-2). "Request a new link" would send them after a problem they do
  // not have. Derived during render, so it holds once the session loads.
  const alreadyConfirmed = (state === "failed" || state === "missing") && Boolean(user?.is_email_verified);

  const check = useCallback(() => {
    if (!uid || !token) return;

    completeEmailVerification(uid, token)
      .then((didSignIn) => {
        setSignedIn(didSignIn);
        setState("done");
      })
      .catch((error) => {
        if (error instanceof ApiError && error.code === "password_required") {
          setState("password");
          return;
        }
        if (notCheckedYet(error)) {
          setState("retry");
          setMessage(
            error instanceof ApiError
              ? error.message
              : "We could not reach the farm. Check your connection.",
          );
          return;
        }
        setState("failed");
        setMessage(
          error instanceof ApiError
            ? error.message
            : "We couldn't verify that link. Please request a new one.",
        );
      });
  }, [uid, token, completeEmailVerification]);

  useEffect(() => {
    // React runs effects twice in development; the token is single-use, so a
    // second attempt would report failure on a link that actually worked.
    if (attempted.current) return;
    attempted.current = true;
    check();
  }, [check]);

  return (
    <>
      <main className="flex min-h-screen items-center justify-center bg-canvas px-4 pt-24 pb-16">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          {state === "password" && uid && token && (
            <ChoosePassword
              onSubmit={(password) => completeEmailVerification(uid, token, password)}
              onDone={(didSignIn) => {
                setSignedIn(didSignIn);
                setState("done");
              }}
              onLinkDead={(reason) => {
                setMessage(reason);
                setState("failed");
              }}
            />
          )}

          {state === "working" && (
            <>
              <Loader2 className="mx-auto mb-4 h-10 w-10 animate-spin text-body" />
              <p className="text-body">Verifying your email address…</p>
            </>
          )}

          {state === "retry" && (
            <>
              <h1 className="mb-2 text-2xl font-bold text-ink">Not confirmed yet</h1>
              <p role="alert" className="mb-2 text-body">{message}</p>
              <p className="mb-6 text-sm text-body">Your link has not been used. You can try it again.</p>
              <button
                type="button"
                onClick={() => {
                  setState("working");
                  check();
                }}
                className={SUBMIT}
              >
                Try again
              </button>
            </>
          )}

          {state === "done" && (
            <>
              <CheckCircle2 className="mx-auto mb-4 h-12 w-12 text-tone-success" />
              <h1 className="mb-2 text-2xl font-bold text-ink">
                {signedIn ? "You're all set" : "Email verified"}
              </h1>
              <p className="mb-6 text-body">
                {signedIn
                  ? "Your address is confirmed and you are signed in. We have sent a confirmation to your inbox."
                  : "Your address is already confirmed. Sign in to pick up where you left off."}
              </p>
              <Link
                href={signedIn ? (hasNext ? next : SIGNED_IN_MARKET) : withNext("/login", next)}
                className="inline-block rounded-full bg-primary px-6 py-3 font-semibold text-white hover:bg-secondary"
              >
                {signedIn ? (hasNext ? "Continue" : "Start shopping") : "Sign in"}
              </Link>
            </>
          )}

          {alreadyConfirmed && (
            <>
              <CheckCircle2 className="mx-auto mb-4 h-12 w-12 text-tone-success" />
              <h1 className="mb-2 text-2xl font-bold text-ink">You&apos;re all set</h1>
              <p className="mb-6 text-body">
                Your address is already confirmed and you are signed in, so this link is no longer needed.
              </p>
              <Link
                href={hasNext ? next : SIGNED_IN_MARKET}
                className="inline-block rounded-full bg-primary px-6 py-3 font-semibold text-white hover:bg-secondary"
              >
                {hasNext ? "Continue" : "Start shopping"}
              </Link>
            </>
          )}

          {(state === "failed" || state === "missing") && !alreadyConfirmed && (
            <>
              <XCircle className="mx-auto mb-4 h-12 w-12 text-tone-danger" />
              <h1 className="mb-2 text-2xl font-bold text-ink">
                {state === "missing" ? "Incomplete link" : "Link didn't work"}
              </h1>
              <p className="mb-6 text-body">
                {state === "missing"
                  ? "That link is missing part of its address. Copy it again from your email."
                  : message}
              </p>
              <p className="mb-6 text-sm text-body">
                Verification links expire after three days, and each one works once.
              </p>
              <SendNewLink next={hasNext ? next : undefined} />
            </>
          )}
        </div>
      </main>
    </>
  );
}

const FIELD = "w-full rounded-lg border px-4 py-3 focus:ring-1";
const FIELD_OK = "border-control focus:border-primary focus:ring-primary";
const FIELD_ERROR = "border-error-border focus:border-error-border focus:ring-error-border";
const SUBMIT =
  "flex w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 font-semibold text-white hover:bg-secondary disabled:opacity-60";

/** The one step left when the link is opened somewhere other than where they signed up. */
function ChoosePassword({
  onSubmit,
  onDone,
  onLinkDead,
}: {
  onSubmit: (password: string) => Promise<boolean>;
  onDone: (didSignIn: boolean) => void;
  onLinkDead: (reason: string) => void;
}) {
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const problem = validatePassword(password);
    if (problem) {
      setError(problem);
      document.getElementById("new-password")?.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      onDone(await onSubmit(password));
    } catch (caught) {
      if (caught instanceof ApiError && caught.fieldError("token")) {
        onLinkDead(caught.message);
        return;
      }
      setError(
        caught instanceof ApiError
          ? (caught.fieldError("new_password") ?? caught.message)
          : "We could not save that. Check your connection and try again.",
      );
      setBusy(false);
    }
  }

  return (
    <div className="text-left">
      <h1 className="mb-2 text-2xl font-bold text-ink">Choose your password</h1>
      <p className="mb-6 text-body">
        Your email address is right. You opened this link in a different browser from the one you
        signed up in, so choose the password for your account here.
      </p>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div>
          <label htmlFor="new-password" className="mb-1 block text-sm font-medium text-ink">
            Password
          </label>
          <div className="relative">
            <input
              id="new-password"
              type={visible ? "text" : "password"}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setError("");
              }}
              required
              autoComplete="new-password"
              aria-invalid={!!error}
              aria-describedby={error ? "new-password-error new-password-hint" : "new-password-hint"}
              className={`${FIELD} pr-11 ${error ? FIELD_ERROR : FIELD_OK}`}
            />
            <PasswordToggle visible={visible} onToggle={() => setVisible((was) => !was)} />
          </div>
          {error && (
            <p id="new-password-error" role="alert" className="mt-1 text-sm text-error">
              {error}
            </p>
          )}
          <p id="new-password-hint" className="mt-1 text-sm text-body">
            At least 8 characters, not all numbers. It replaces the one typed at sign-up.
          </p>
        </div>
        <button type="submit" disabled={busy} className={SUBMIT}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {busy ? "Saving…" : "Save and sign in"}
        </button>
      </form>
      <p className="mt-6 text-sm text-body">
        Did not sign up? Close this page. The account cannot be used until someone confirms this
        address.
      </p>
    </div>
  );
}

/**
 * Another link, asked for here.
 *
 * The button used to lead to the profile page, which asks people to sign in,
 * and nobody can sign in before their address is confirmed (A4 AUTH-12).
 */
function SendNewLink({ next }: { next?: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const problem = validateEmail(email);
    if (problem) {
      setError(problem);
      document.getElementById("resend-email")?.focus();
      return;
    }
    setState("sending");
    setError("");
    try {
      await resendVerification(email.trim(), next);
      setState("sent");
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "The link was not sent. Check your connection and try again.",
      );
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <p role="status" className="rounded-lg bg-tone-success-bg px-4 py-3 text-tone-success">
        If that address still needs confirming, a new link is on its way. Use the newest email.
      </p>
    );
  }

  return (
    <form onSubmit={send} noValidate className="space-y-4 text-left">
      <div>
        <label htmlFor="resend-email" className="mb-1 block text-sm font-medium text-ink">
          Email address
        </label>
        <input
          id="resend-email"
          type="email"
          inputMode="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setError("");
          }}
          required
          autoComplete="email"
          aria-invalid={!!error}
          aria-describedby={error ? "resend-email-error" : undefined}
          className={`${FIELD} ${error ? FIELD_ERROR : FIELD_OK}`}
        />
        {error && (
          <p id="resend-email-error" role="alert" className="mt-1 text-sm text-error">
            {error}
          </p>
        )}
      </div>
      <button type="submit" disabled={state === "sending"} className={SUBMIT}>
        {state === "sending" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {state === "sending" ? "Sending…" : "Send a new link"}
      </button>
    </form>
  );
}
