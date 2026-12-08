"use client";

/**
 * Wholesale and distributor applications.
 *
 * Two things the UI has to keep straight, because getting either wrong is a
 * disclosure bug rather than a cosmetic one:
 *
 *  * **A rejection reason is not internal.** The API stores it in
 *    `review_notes`, emails it to the applicant and shows it to them as
 *    `decision_reason`, so the form asks for it once, says the applicant will
 *    read it, and labels it as sent. Only an approval note stays internal.
 *
 *  * **The tier is computed by the server** from the states covered. It is
 *    never sent and the applicant never chose it, so it is displayed and not
 *    editable. The prototype let applicants pick their own.
 */

import { Fragment, useCallback, useEffect, useState } from "react";
import { Check, RefreshCw, UserCheck, X } from "lucide-react";

import { ApiError } from "@/lib/api/client";
import {
  approveApplication,
  claimApplication,
  listStaffApplications,
  rejectApplication,
  type StaffApplication,
} from "@/lib/api/admin";
import type { ApplicationStatus } from "@/lib/api/applications";
import { DataScreen, ScrollableTable } from "@/components/admin/DataScreen";
import { Button } from "@/components/ui/Button";
import { Field, Select, Textarea } from "@/components/ui/Field";
import { StatusPill } from "@/components/ui/StatusPill";
import { statusLabel } from "@/components/ui/status";
import { InlineForm } from "@/components/admin/InlineForm";

const STATUSES = ["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED", "WITHDRAWN"];

/**
 * Semantic green and red, not brand green, and deliberately so: approve and
 * reject are a pair, and the pair has to read as go/stop. Brand green here
 * would make "approve" look like every other button on the page at the one
 * moment where it must not.
 */
const APPROVE =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-pill bg-tone-success px-4 text-small font-semibold text-white transition-opacity hover:opacity-90";
const REJECT =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-pill border border-tone-danger bg-white px-4 text-small font-semibold text-tone-danger transition-colors hover:bg-tone-danger-bg";

/** Which decision is being written, and for which application. */
type Deciding = { id: string; kind: "approve" | "reject" } | null;

export default function ApplicationsClient() {
  const [rows, setRows] = useState<StaffApplication[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [deciding, setDeciding] = useState<Deciding>(null);
  const [answer, setAnswer] = useState("");
  const [answerError, setAnswerError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await listStaffApplications({ status: status || undefined });
      setRows(page.results);
      setError("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load applications.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void load();
  }, [load]);

  async function run(action: () => Promise<unknown>, success: string) {
    setMessage("");
    try {
      await action();
      setMessage(success);
      void load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "That did not work.");
    }
  }

  function openForm(id: string, kind: "approve" | "reject") {
    setDeciding({ id, kind });
    setAnswer("");
    setAnswerError("");
  }

  function closeForm() {
    setDeciding(null);
    setAnswer("");
    setAnswerError("");
  }

  function submit(row: StaffApplication, kind: "approve" | "reject") {
    if (kind === "approve") {
      // Optional, and never shown to the applicant.
      const notes = answer;
      closeForm();
      void run(() => approveApplication(row.id, notes), `${row.business_name} approved.`);
      return;
    }
    const reason = answer.trim();
    if (!reason) {
      setAnswerError("Say why. The applicant is sent this reason.");
      return;
    }
    closeForm();
    void run(() => rejectApplication(row.id, reason), `${row.business_name} rejected.`);
  }

  return (
    <DataScreen
      title="Applications"
      description="Claim one before reviewing it, so two people do not work the same application."
      loading={loading}
      error={error}
      message={message}
      empty={rows.length === 0}
      emptyMessage="No applications match that."
      toolbar={
        <>
          <div className="min-w-44">
            <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status">
              <option value="">All statuses</option>
              {STATUSES.map((value) => (
                <option key={value} value={value}>
                  {statusLabel(value)}
                </option>
              ))}
            </Select>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void load()}>
            <RefreshCw aria-hidden className="h-4 w-4" /> Refresh
          </Button>
        </>
      }
    >
      <ScrollableTable label="Applications">
        <thead className="border-b border-border text-left text-caption font-semibold text-label">
          <tr>
            <th className="px-4 py-2.5">Business</th>
            <th className="px-4 py-2.5">Type</th>
            <th className="px-4 py-2.5">Contact</th>
            <th className="px-4 py-2.5">Tier</th>
            <th className="px-4 py-2.5">Status</th>
            <th className="px-4 py-2.5">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row) => {
            const open = deciding?.id === row.id ? deciding.kind : null;
            return (
              <Fragment key={row.id}>
                <tr className="align-top hover:bg-canvas">
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-ink">{row.business_name}</div>
                    <div className="text-caption text-body">
                      {new Date(row.submitted_at).toLocaleDateString("en-NG")}
                    </div>
                    {row.review_notes && (
                      <div className="mt-1 rounded-input bg-canvas px-2 py-1 text-caption text-body">
                        {row.status === "REJECTED" ? "Reason sent to the applicant: " : "Internal: "}
                        {row.review_notes}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-body">
                    {statusLabel(row.application_type)}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="text-ink">{row.contact_person}</div>
                    <div className="text-caption text-body">{row.contact_email}</div>
                    <div className="text-caption text-body">{row.contact_phone}</div>
                  </td>
                  <td className="px-4 py-2.5 text-body">
                    {/* An object, not a string — rendering it directly would throw
                        "Objects are not valid as a React child". */}
                    {row.computed_tier ? row.computed_tier.name : "—"}
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusPill kind="application" status={row.status as ApplicationStatus} />
                    {row.reviewed_by_email && (
                      <div className="mt-1 text-caption text-body">{row.reviewed_by_email}</div>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void run(() => claimApplication(row.id), "Application claimed.")}
                      >
                        <UserCheck aria-hidden className="h-4 w-4" /> Claim
                      </Button>
                      <button
                        type="button"
                        aria-expanded={open === "approve"}
                        onClick={() => openForm(row.id, "approve")}
                        className={APPROVE}
                      >
                        <Check aria-hidden className="h-4 w-4" /> Approve
                      </button>
                      <button
                        type="button"
                        aria-expanded={open === "reject"}
                        onClick={() => openForm(row.id, "reject")}
                        className={REJECT}
                      >
                        <X aria-hidden className="h-4 w-4" /> Reject
                      </button>
                    </div>
                  </td>
                </tr>
                {open && (
                  <tr>
                    <td colSpan={6} className="bg-canvas px-4 py-3">
                      <InlineForm
                        label={`${open === "approve" ? "Approve" : "Reject"} ${row.business_name}`}
                        submitLabel={open === "approve" ? "Approve application" : "Reject application"}
                        destructive={open === "reject"}
                        onSubmit={() => submit(row, open)}
                        onCancel={closeForm}
                        className="max-w-xl"
                      >
                        {open === "approve" ? (
                          <Field label="Internal note (optional)" hint="Never shown to the applicant.">
                            <Textarea rows={2} value={answer} onChange={(event) => setAnswer(event.target.value)} />
                          </Field>
                        ) : (
                          <Field
                            label="Reason for rejecting"
                            hint="The applicant will be emailed this and will see it."
                            error={answerError || undefined}
                            required
                          >
                            <Textarea
                              rows={3}
                              value={answer}
                              onChange={(event) => setAnswer(event.target.value)}
                            />
                          </Field>
                        )}
                      </InlineForm>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </ScrollableTable>
    </DataScreen>
  );
}
