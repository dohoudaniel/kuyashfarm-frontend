"use client";

import { useState } from "react";
import { CloudOff } from "lucide-react";

import { Button } from "@kuyash/ui/Button";
import { cx } from "@kuyash/ui/cx";
import { TONE_CLASSES } from "@kuyash/ui/tones";

import { useAuth } from "./AuthContext";

/**
 * Shown while it is not known whether somebody is still signed in, because the
 * API is busy or cannot be reached (A4 AUTH-4). It is asked again by itself;
 * the button is for people who would rather not wait. Nothing otherwise.
 */
export function SessionNotice({ className }: { className?: string }) {
  const { sessionUnconfirmed, checkSession } = useAuth();
  const [checking, setChecking] = useState(false);
  if (!sessionUnconfirmed) return null;

  const check = async () => {
    setChecking(true);
    await checkSession();
    setChecking(false);
  };

  return (
    <div
      role="status"
      className={cx("flex flex-wrap items-center gap-3 rounded-card p-4 text-small", TONE_CLASSES.warning, className)}
    >
      <CloudOff aria-hidden className="h-5 w-5 shrink-0" />
      <p className="min-w-0 flex-1 basis-60">
        We can&apos;t check your sign-in right now. You haven&apos;t been signed out, and we&apos;ll keep trying.
      </p>
      <Button variant="secondary" size="sm" onClick={() => void check()} disabled={checking}>
        {checking ? "Checking…" : "Try again"}
      </Button>
    </div>
  );
}
