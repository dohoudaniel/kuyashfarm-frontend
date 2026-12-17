"use client";

/**
 * Sends someone who is already signed in away from the sign-in and
 * create-account pages (owner, 17 December 2026: a signed-in customer opened
 * /login and was shown the form, under their own account menu).
 *
 * They go where a fresh sign-in would send them (`destinationAfterSignIn`):
 * a customer to `?next=` when it is a safe path on this site, else to their
 * Home in the customer area; an administrator, staff member or driver to
 * their own app, by a full page load because it is another origin.
 *
 * The decision is taken once, when the session check first settles. Someone
 * who signs in on the page afterwards is the page's own business (its
 * hand-off card, its two-factor step), so a later sign-in does not trigger
 * this.
 *
 *   "checking"  the session check has not finished: show neither the form
 *               nor anything that suggests they are signed out
 *   "leaving"   signed in: on the way out
 *   "open"      signed out (or signed in on this page): show the page
 */

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { useAuth } from "./AuthContext";
import { configuredAppUrls, destinationAfterSignIn, leavesTheSite } from "./destination";

export type SignedInGate = "checking" | "leaving" | "open";

export function useSignedInAway(): SignedInGate {
  const router = useRouter();
  const rawNext = useSearchParams().get("next");
  const { user, isLoading } = useAuth();
  // Taken when the session check first settles, then kept. Set during render
  // (React's "adjust state when a prop changes" pattern), not in an effect.
  const [decided, setDecided] = useState<"leaving" | "open" | null>(null);
  if (decided === null && !isLoading) setDecided(user ? "leaving" : "open");

  // The destination is fixed by who was signed in when the page settled.
  const [leaveFor, setLeaveFor] = useState<string | null>(null);
  if (decided === null && !isLoading && user) {
    setLeaveFor(destinationAfterSignIn(user, rawNext, configuredAppUrls()));
  }

  const left = useRef(false);
  useEffect(() => {
    if (!leaveFor || left.current) return;
    left.current = true;
    if (leavesTheSite(leaveFor)) window.location.replace(leaveFor);
    else router.replace(leaveFor);
  }, [leaveFor, router]);

  return decided ?? (isLoading ? "checking" : user ? "leaving" : "open");
}
