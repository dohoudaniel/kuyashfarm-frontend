"use client";

/**
 * Your data: download a copy, or delete the account (F3).
 *
 * Deleting removes personal data and switches the account off. Orders and
 * applications are kept, unlinked, as the shop's financial and decision
 * record; the copy says so plainly rather than promising "everything".
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2, Trash2 } from "lucide-react";

import { FormField } from "@kuyash/ui/FormField";
import { showToast } from "@kuyash/ui/Toast";
import { ApiError } from "@kuyash/api/client";
import { deleteMyAccount, exportMyData } from "@kuyash/api/auth";
import { useAuth } from "@kuyash/auth/AuthContext";

function saveAsFile(data: unknown, name: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** `bare`: part of a larger settings card, with no card of its own (part E). */
export function YourDataSection({ bare = false }: { bare?: boolean } = {}) {
  const Heading = bare ? "h3" : "h2";
  const { user, logout } = useAuth();
  const router = useRouter();

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  const [confirming, setConfirming] = useState(false);
  const [withEmail, setWithEmail] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const backOffice = user?.role === "STAFF" || user?.role === "ADMIN";

  async function onExport() {
    setExporting(true);
    setExportError("");
    try {
      const data = await exportMyData();
      saveAsFile(data, `kuyash-my-data-${new Date().toISOString().slice(0, 10)}.json`);
    } catch (caught) {
      setExportError(caught instanceof ApiError ? caught.message : "The download did not work.");
    } finally {
      setExporting(false);
    }
  }

  async function onDelete(event: React.FormEvent) {
    event.preventDefault();
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteMyAccount(withEmail ? { confirm_email: confirmEmail } : { password });
    } catch (caught) {
      if (caught instanceof ApiError) {
        const fields = Object.values(caught.fieldErrors ?? {}).flat();
        setDeleteError(fields[0] ?? caught.message);
      } else {
        setDeleteError("Your account could not be deleted. Please try again.");
      }
      setDeleting(false);
      return;
    }
    // The server has already revoked every session; this clears local state.
    try {
      await logout();
    } catch {
      // Expected: the refresh token is already dead.
    }
    router.replace("/");
    // Signed out on the home page with no word, nothing says it worked
    // (P8-B-6). The site-wide Toaster stays mounted across the move.
    showToast({
      tone: "success",
      title: "Your account has been deleted",
      message: "Your personal details are removed and you are signed out everywhere.",
      duration: 10000,
    });
  }

  return (
    <section
      className={bare ? "border-t border-border pt-4" : "overflow-hidden rounded-2xl border border-edge/60 bg-white shadow-sm"}
      aria-labelledby="your-data-title"
    >
      <div className={bare ? "" : "border-b border-edge/50 px-6 py-4"}>
        <Heading id="your-data-title" className="font-semibold text-ink">Your data</Heading>
        <p className="mt-0.5 text-small text-body">A copy of what we hold about you, or deleting your account.</p>
      </div>

      <div className={bare ? "space-y-6 pt-4" : "space-y-6 p-6"}>
        <div>
          <button
            type="button"
            onClick={() => void onExport()}
            disabled={exporting}
            className="inline-flex items-center gap-2 rounded-input border border-action min-h-11 px-5 py-2.5 text-small font-semibold text-label hover:bg-brand-bg disabled:opacity-60"
          >
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Download my data
          </button>
          <p className="mt-2 text-caption text-body">
            A JSON file with your account, addresses, orders, applications, bookings and more.
          </p>
          {exportError && (
            <p role="alert" className="mt-2 text-small text-tone-danger">{exportError}</p>
          )}
        </div>

        <div className="border-t border-edge/50 pt-6">
          <h3 className="text-small font-semibold text-ink">Delete account</h3>
          {backOffice ? (
            <p className="mt-1 text-small text-body">
              This account has back-office access. Ask an administrator to remove it first.
            </p>
          ) : !confirming ? (
            <>
              <p className="mt-1 text-small text-body">
                Your name, contact details, addresses, business details and saved items are
                removed and you are signed out everywhere. Orders and applications are kept,
                without your account, as our financial records.
              </p>
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="mt-3 inline-flex items-center gap-2 rounded-input border border-tone-danger min-h-11 px-5 py-2.5 text-small font-semibold text-tone-danger hover:bg-tone-danger-bg"
              >
                <Trash2 className="h-4 w-4" /> Delete my account
              </button>
            </>
          ) : (
            <form onSubmit={(event) => void onDelete(event)} className="mt-3 space-y-4">
              {deleteError && (
                <p role="alert" className="rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
                  {deleteError}
                </p>
              )}
              {withEmail ? (
                <FormField
                  label="Type your email address to confirm"
                  name="confirm_email"
                  type="email"
                  value={confirmEmail}
                  onChange={(e) => setConfirmEmail(e.target.value)}
                  required
                  autoComplete="off"
                />
              ) : (
                <FormField
                  label="Your password"
                  name="delete_password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              )}
              <button
                type="button"
                onClick={() => setWithEmail((value) => !value)}
                className="text-caption font-medium text-label hover:underline"
              >
                {withEmail
                  ? "I have a password"
                  : "I sign in with Google and have no password"}
              </button>
              <p className="text-small text-body">This cannot be undone.</p>
              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={deleting}
                  className="rounded-input bg-tone-danger min-h-11 px-5 py-2.5 text-small font-semibold text-white hover:opacity-90 disabled:opacity-60"
                >
                  {deleting ? "Deleting…" : "Delete my account permanently"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirming(false);
                    setDeleteError("");
                  }}
                  className="rounded-input min-h-11 px-5 py-2.5 text-small text-body hover:bg-brand-bg"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
