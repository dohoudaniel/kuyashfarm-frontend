"use client";

/**
 * "Sign out everywhere" in the profile's Security tab (owner decision, 15
 * December 2026).
 *
 * Changing or resetting a password already ends every other session; this is
 * for someone who suspects another device is signed in but has no reason to
 * change the password. The API revokes every refresh token, emails the owner
 * and keeps this device signed in. A page already open on another device
 * keeps working until its short-lived access token runs out (15 minutes by
 * default), so the message does not promise "at once".
 */

import { useState } from "react";

import { Button } from "@kuyash/ui/Button";
import { Card } from "@kuyash/ui/Card";
import { ActionMessage, type Notice } from "@kuyash/ui/ActionMessage";
import { ApiError } from "@kuyash/api/client";
import { signOutEverywhere } from "@kuyash/api/auth";

export function SignOutEverywhereSection() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  async function onClick() {
    setBusy(true);
    setNotice(null);
    try {
      await signOutEverywhere();
      setNotice({
        at: "everywhere",
        tone: "success",
        text: "Your other devices are signed out. A page already open on one may keep working for a few minutes.",
      });
    } catch (caught) {
      setNotice({
        at: "everywhere",
        tone: "danger",
        text: caught instanceof ApiError ? caught.message : "That did not work. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="signed-in-devices-title">
      <Card className="overflow-hidden">
        <header className="border-b border-border bg-cream px-6 py-5">
          <h2 id="signed-in-devices-title" className="text-h4 font-semibold text-ink">
            Signed-in devices
          </h2>
          <p className="mt-1 text-small text-body">
            Sign out on every other phone and computer. This device stays signed in, and we email you
            that it happened.
          </p>
        </header>
        <div className="space-y-3 p-6">
          <ActionMessage notice={notice} at="everywhere" />
          <Button variant="secondary" loading={busy} onClick={() => void onClick()}>
            Sign out everywhere else
          </Button>
        </div>
      </Card>
    </section>
  );
}
