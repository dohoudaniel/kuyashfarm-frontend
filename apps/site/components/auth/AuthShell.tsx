"use client";

/**
 * The frame around signing in and signing up.
 *
 * **A split page, with no card (owner, 17 December 2026).** The page itself
 * is the layout: a farm photograph down one side, full height, and the form
 * set straight on the cream page on the other. There is no box, border or
 * shadow around the form. The card that was here before put a white panel on
 * a cream page inside a frame, which made the front door look like a dialog.
 *
 * The photograph is a place staff can change (`sign-in.photo`, CMS-8). It is
 * decorative: the words over it are also on the marketing pages, and they
 * are only shown where there is room for them.
 *
 * **Phones.** The photograph is a short band above the form, not a screenful:
 * on a phone the form *is* the page, and pushing the email field below the
 * fold is the commonest way this layout is got wrong.
 *
 * **Wide screens.** The photograph sticks beside the form at the height of
 * the window below the header, so the longer sign-up form scrolls past it
 * rather than stretching it.
 */

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";

import { useStoreConfig } from "@kuyash/site-kit/contact/StoreConfigContext";
import { SitePhoto } from "@kuyash/site-kit/site-photos/SitePhoto";
import { PasswordToggle } from "@kuyash/ui/PasswordToggle";
import { farmFacts, sizedFarm } from "@/lib/facts";

interface AuthShellProps {
  /** Small caps line above the headline on the photograph. */
  eyebrow: string;
  /** Headline on the photograph. The last word is picked out in wheat. */
  headline: string;
  /** The word in wheat, rendered after `headline`. */
  highlight: string;
  /** Three or four short reasons. Not features — reasons. */
  points: string[];
  children: React.ReactNode;
}

export function AuthShell({ eyebrow, headline, highlight, points, children }: AuthShellProps) {
  // The farm's size from the facts staff fill in (HN-5); without it, no number.
  const farm = sizedFarm(farmFacts(useStoreConfig()), "working farm");
  return (
    // `pt-16` clears the fixed header, which stays: this is a page of the site.
    <main className="bg-cream pt-16 lg:grid lg:min-h-svh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* ── Photograph ───────────────────────────────────────────────── */}
      <div className="relative h-32 sm:h-44 lg:sticky lg:top-16 lg:h-[calc(100svh-4rem)]">
        <SitePhoto
          place="sign-in.photo"
          decorative
          fill
          priority
          sizes="(min-width: 1024px) 45vw, 100vw"
          className="object-cover"
        />
        {/* A scrim from the foot, so the words on wide screens stay legible
            on whatever photograph staff choose. The phone band has no words,
            so it keeps the photograph as it is. */}
        <div className="absolute inset-0 hidden bg-linear-to-t from-dark/95 via-dark/55 to-dark/10 lg:block" />

        <div className="relative hidden h-full flex-col justify-end p-10 lg:flex xl:p-14">
          <p className="mb-4 eyebrow text-on-dark-label">{eyebrow}</p>
          <p className="max-w-md font-serif text-4xl font-bold leading-[1.1] text-white">
            {headline}{" "}
            {/* Plain wheat, not the old green-to-wheat gradient: on a
                photograph the green end sank into the leaves behind it. */}
            <span className="text-wheat">
              {highlight}
            </span>
          </p>

          {points.length > 0 && (
            <ul className="mt-6 max-w-md space-y-3">
              {points.map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm text-white/85">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/60 text-white">
                    <Check className="h-3 w-3" />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          )}

          <p className="mt-8 text-xs text-white/75">
            A {farm} in Uke Karu, Nasarawa State. Produce, wholesale supply and the academy.
          </p>
        </div>
      </div>

      {/* ── Form, on the page itself ─────────────────────────────────── */}
      <div className="flex justify-center px-5 pt-8 pb-16 sm:px-8 sm:pt-12 lg:items-center lg:px-16 lg:py-16">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </main>
  );
}

/**
 * What the form's place shows while `useSignedInAway` decides (owner,
 * 17 December 2026): nothing while the session check runs, so a signed-in
 * visitor never sees a sign-in form; a short status while they are sent on.
 * The same height as a heading and a field or two, so the page does not jump
 * when the form arrives.
 */
export function AuthPending({ state }: { state: "checking" | "leaving" }) {
  if (state === "checking") {
    return <div aria-busy="true" className="min-h-64" />;
  }
  return (
    <div className="flex min-h-64 items-center">
      <p role="status" className="flex items-center gap-3 text-base text-body">
        <Loader2 className="h-5 w-5 animate-spin text-primary motion-reduce:animate-none" aria-hidden />
        You are signed in. Taking you to your account.
      </p>
    </div>
  );
}

/**
 * The heading above a form inside the shell.
 *
 * Its own component because the sign-in page renders it in three different
 * states — password, two-factor challenge, and the "check your email"
 * confirmation on sign-up — and three hand-written copies drifted last time.
 */
export function AuthHeading({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="font-serif text-3xl font-bold text-ink">{title}</h1>
      {children && <p className="mt-2 text-sm text-body">{children}</p>}
    </div>
  );
}

/**
 * A labelled text input with an optional leading icon.
 *
 * `packages/ui/FormField` exists and is used on the account page, but it has
 * no slot for the "Forgot password?" link that has to sit on the password
 * field's label row — so the two auth pages had the whole input hand-written,
 * twice, and the copies had already drifted in their focus ring. This adds the
 * slot rather than adding a second styling vocabulary.
 */
export function AuthField({
  id,
  label,
  error,
  icon: Icon,
  action,
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  error?: string;
  icon?: React.ComponentType<{ className?: string }>;
  action?: React.ReactNode;
}) {
  /*
   * Sign-in and sign-up get the same show/hide control as everywhere else.
   *
   * It matters most here. Typing a password blind is the commonest reason a
   * sign-in fails on a phone, and the natural response — try again, slowly —
   * is precisely what the login throttle punishes at five attempts a minute.
   */
  const [revealed, setRevealed] = useState(false);
  const isPassword = input.type === "password";

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="block text-sm font-medium text-ink">
          {label}
        </label>
        {action}
      </div>
      <div className="relative">
        {Icon && (
          <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-body" />
        )}
        <input
          id={id}
          {...input}
          // After the spread, so a password field renders as text when
          // revealed while `input.type` — and therefore the password
          // manager's understanding of the field — stays "password".
          type={isPassword && revealed ? "text" : input.type}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`block w-full rounded-xl border bg-white py-3 text-base transition-colors duration-200 focus:border-transparent focus:ring-2 focus:outline-none ${
            Icon ? "pl-11" : "pl-4"
          } ${isPassword ? "pr-11" : "pr-4"} ${
            error
              ? "border-error-border focus:ring-error-border"
              : "border-control hover:border-accent focus:ring-primary"
          }`}
        />
        {isPassword && (
          <PasswordToggle visible={revealed} onToggle={() => setRevealed((was) => !was)} />
        )}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}
