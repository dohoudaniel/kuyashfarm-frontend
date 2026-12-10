"use client";

/**
 * Back-office invitations (PRD §13 Q12).
 *
 * The only supported way to create a staff account — which makes it the only
 * supported way to escalate privilege, and the reason the API restricts it to
 * administrators. Staff cannot invite: if they could, the lowest privilege in
 * the back office could mint the highest, and one phished staff account would
 * be enough.
 *
 * The token never appears here. It goes to the invitee's inbox and nowhere
 * else, because everyone who can read this list would otherwise be able to
 * accept an invitation addressed to somebody else — including one granting
 * administrator.
 *
 * Re-inviting an address withdraws the previous link rather than adding a
 * second, so there is never more than one live invitation per address.
 */

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Send, X } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import { invite, listInvitations, revokeInvitation, type StaffInvitation } from "@kuyash/api/admin";
import { AdminTable } from "@/components/admin/AdminTable";
import { DataScreen, StatusPill } from "@/components/admin/DataScreen";
import { FormSection } from "@/components/admin/FormSection";
import { Button } from "@kuyash/ui/Button";
import { ConfirmDialog } from "@kuyash/ui/ConfirmDialog";
import { Field, Input, Select } from "@kuyash/ui/Field";
import { validateEmail } from "@kuyash/site-kit/lib/validation";

export default function StaffClient() {
  const [rows, setRows] = useState<StaffInvitation[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"STAFF" | "ADMIN">("STAFF");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  /** The invitation the withdraw dialog is asking about. */
  const [withdrawing, setWithdrawing] = useState<StaffInvitation | null>(null);
  const [withdrawBusy, setWithdrawBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await listInvitations());
      setError("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load invitations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setMessage("");

    const problem = validateEmail(email);
    if (problem) {
      setError(problem);
      return;
    }

    setBusy(true);
    setError("");
    try {
      await invite(email.trim(), role);
      setMessage(`Invitation sent to ${email.trim()}.`);
      setEmail("");
      void load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not send that invitation.");
    } finally {
      setBusy(false);
    }
  }

  async function withdraw(row: StaffInvitation) {
    setWithdrawBusy(true);
    try {
      await revokeInvitation(row.id);
      setMessage("Invitation withdrawn. The link no longer works.");
      void load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not withdraw that.");
    } finally {
      setWithdrawBusy(false);
      setWithdrawing(null);
    }
  }

  return (
    <DataScreen
      title="Staff"
      description="Invitations expire after seven days and can be used once."
      loading={loading}
      error={error}
      message={message}
      toolbar={
        <Button variant="secondary" size="sm" onClick={() => void load()}>
          <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
        </Button>
      }
    >
      <div className="space-y-6">
        <form onSubmit={send} aria-label="Invite someone">
          <FormSection
            title="Invite someone"
            description="An administrator can do everything staff can, and can also invite and remove other people. Only invite someone as an administrator if they need that."
          >
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Email address" id="invite-email" className="min-w-[16rem] flex-1">
                <Input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  placeholder="e.g. adaeze@kuyashfarm.com"
                />
              </Field>
              <Field label="Role" id="invite-role">
                <Select value={role} onChange={(event) => setRole(event.target.value as "STAFF" | "ADMIN")}>
                  <option value="STAFF">Staff</option>
                  <option value="ADMIN">Administrator</option>
                </Select>
              </Field>
              <Button type="submit" size="sm" disabled={busy}>
                <Send className="h-4 w-4" aria-hidden /> {busy ? "Sending…" : "Send invitation"}
              </Button>
            </div>
          </FormSection>
        </form>

        <AdminTable
          label="Invitations"
          rows={rows}
          rowKey={(row) => row.id}
          emptyMessage="No invitations yet."
          columns={[
            { key: "email", header: "Email", cell: (row) => row.email },
            {
              key: "role",
              header: "Role",
              cell: (row) => <span className="text-body">{row.role === "ADMIN" ? "Administrator" : "Staff"}</span>,
            },
            { key: "status", header: "Status", cell: (row) => <StatusPill status={row.status} /> },
            {
              key: "invited-by",
              header: "Invited by",
              cell: (row) => <span className="text-body">{row.invited_by_email ?? "—"}</span>,
            },
            {
              key: "expires",
              header: "Expires",
              cell: (row) => <span className="text-body">{new Date(row.expires_at).toLocaleDateString("en-NG")}</span>,
            },
            {
              key: "action",
              header: "Action",
              // Withdrawing works because acceptance reads the row, not just
              // the signature — a purely stateless token could not be
              // recalled once it had been sent.
              cell: (row) =>
                row.status === "PENDING" ? (
                  <Button
                    variant="quiet"
                    size="sm"
                    className="px-3 text-tone-danger"
                    onClick={() => setWithdrawing(row)}
                  >
                    <X className="h-4 w-4" aria-hidden /> Withdraw
                  </Button>
                ) : null,
            },
          ]}
        />
      </div>

      <ConfirmDialog
        open={withdrawing !== null}
        title="Withdraw this invitation?"
        description={withdrawing && `Withdraw the invitation to ${withdrawing.email}? The link stops working.`}
        confirmLabel="Withdraw invitation"
        destructive
        busy={withdrawBusy}
        onConfirm={() => withdrawing && void withdraw(withdrawing)}
        onCancel={() => setWithdrawing(null)}
      />
    </DataScreen>
  );
}
