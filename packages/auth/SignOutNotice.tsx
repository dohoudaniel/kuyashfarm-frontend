"use client";

import { CloudOff } from "lucide-react";

import { Button } from "@kuyash/ui/Button";
import { cx } from "@kuyash/ui/cx";
import { TONE_CLASSES } from "@kuyash/ui/tones";

/**
 * Shown while the server has not heard that somebody signed out (A4 AUTH-19).
 * Until it has, this browser can still open their account.
 */
export function SignOutNotice({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className={cx(
        "fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-card p-4 text-small shadow-dropdown",
        TONE_CLASSES.warning,
      )}
    >
      <CloudOff aria-hidden className="h-5 w-5 shrink-0" />
      <p className="min-w-0 flex-1 basis-60">
        Signing out has not finished: we can&apos;t reach the farm. On a shared device, keep this page open until
        this message goes. We&apos;ll keep trying.
      </p>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
