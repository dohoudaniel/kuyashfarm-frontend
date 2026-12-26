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

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Download, RefreshCw, UserCheck, X } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import {
  approveApplication,
  claimApplication,
  downloadApplicationDocument,
  listStaffApplications,
  rejectApplication,
  type StaffApplication,
} from "@kuyash/api/admin";
import type { ApplicationStatus } from "@kuyash/api/applications";
import { AdminTable } from "../parts/AdminTable";
import { DataScreen } from "../parts/DataScreen";
import { Button } from "@kuyash/ui/Button";
import { Field, Select, Textarea } from "@kuyash/ui/Field";
import { StatusPill } from "@kuyash/ui/StatusPill";
import { statusLabel } from "@kuyash/ui/status";
import { InlineForm } from "../parts/InlineForm";
import { useAuth } from "@kuyash/auth/AuthContext";
import { holds } from "@kuyash/auth/abilities";
import { zoneLabel } from "@kuyash/site-kit/lib/zones";

const STATUSES = ["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED", "WITHDRAWN"];

/**
 * Semantic green and red, not brand green, and deliberately so: approve and
 * reject are a pair, and the pair has to read as go/stop. Brand green here
 * would make "approve" look like every other button on the page at the one
 * moment where it must not. Reject is Button's danger outline.
 */
const APPROVE =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-pill bg-tone-success px-4 text-small font-semibold text-white transition-opacity hover:opacity-90";

const DOCUMENT_TYPES: Record<string, string> = {
  CAC_CERTIFICATE: "CAC certificate",
  TAX_CLEARANCE: "Tax clearance",
  UTILITY_BILL: "Utility bill",
  OTHER: "Other document",
};

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** A value the applicant may have left out. */
const given = (value: string | number | null | undefined) =>
  value === null || value === undefined || value === "" ? "Not given" : String(value);

/** Covered states by zone, in the order the API lists them. */
function byZone(states: StaffApplication["states"]): [string, string[]][] {
  const zones = new Map<string, string[]>();
  for (const state of states) {
    zones.set(state.zone, [...(zones.get(state.zone) ?? []), state.name]);
  }
  return [...zones.entries()];
}

/** One line of the detail: a term and its value. */
function Item({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[12rem_1fr]">
      <dt className="text-small font-medium text-body">{term}</dt>
      <dd className="text-small text-ink">{children}</dd>
    </div>
  );
}

/**
 * Everything the applicant entered (spec 18 AR-2). Reviewers approved on the
 * business name alone before this. The CAC number and tax ID are write-only
 * and never reach the browser: only whether each was given.
 */
function ApplicationDetails({ row }: { row: StaffApplication }) {
  const [downloadError, setDownloadError] = useState("");

  async function download(document: StaffApplication["documents"][number]) {
    setDownloadError("");
    try {
      await downloadApplicationDocument(row.id, document.id, document.original_filename);
    } catch (caught) {
      setDownloadError(caught instanceof ApiError ? caught.message : "Could not download that document.");
    }
  }

  return (
    <section aria-label={`${row.business_name} in full`} className="space-y-3">
      <dl className="space-y-3">
        <Item term="Business address">{given(row.business_address)}</Item>
        <Item term="Years trading">
          {row.years_in_business === null ? "Not given" : `${row.years_in_business} years`}
        </Item>
        <Item term="States covered">
          <ul className="space-y-1">
            {byZone(row.states).map(([zone, names]) => (
              <li key={zone}>{`${zoneLabel(zone)}: ${names.join(", ")}`}</li>
            ))}
          </ul>
          <p className="mt-1 text-body">
            {`${row.states.length} state${row.states.length === 1 ? "" : "s"}: ${row.computed_tier ? row.computed_tier.name : "no tier"}`}
          </p>
        </Item>
        <Item term="Product areas">
          {row.specialty_areas.length ? row.specialty_areas.join(", ") : "Not given"}
        </Item>
        <Item term="Monthly volume">{given(row.monthly_volume_capacity)}</Item>
        <Item term="Retail outlets">{given(row.retail_network_size)}</Item>
        <Item term="Storage">{given(row.warehouse_info)}</Item>
        <Item term="Contact">
          {row.contact_person} · {row.contact_email} · {row.contact_phone}
        </Item>
        <Item term="Trade references">{given(row.trade_references)}</Item>
        <Item term="CAC number">{row.has_cac_number ? "Provided" : "Not provided"}</Item>
        <Item term="Tax ID">{row.has_tax_id ? "Provided" : "Not provided"}</Item>
        <Item term="Documents">
          {row.documents.length === 0 ? (
            "None uploaded"
          ) : (
            <ul className="space-y-1">
              {row.documents.map((document) => {
                const label = `${DOCUMENT_TYPES[document.document_type] ?? "Document"} (${document.original_filename || "file"})`;
                return (
                  <li key={document.id}>
                    <button
                      type="button"
                      onClick={() => void download(document)}
                      className="inline-flex min-h-11 items-center gap-2 font-medium text-action hover:underline"
                    >
                      <Download aria-hidden className="h-4 w-4" />
                      {`Download ${label}`}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Item>
      </dl>
      {downloadError && (
        <p role="alert" className="text-small text-tone-danger">
          {downloadError}
        </p>
      )}
    </section>
  );
}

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
  /** The application whose full detail is open. */
  const [expanded, setExpanded] = useState<string | null>(null);
  const { user } = useAuth();
  const me = user?.email ?? "";
  // Staff review (open, claim, read documents); only an administrator
  // approves or rejects (spec 24, decision 2). The API refuses it regardless.
  const decides = holds(user, "applications.decide");

  // The list arrives 20 at a time (P8-F-13, as P8-F-5 on Users): "Show more"
  // appends the next page, so "N of M shown" counts up to every application.
  // A new filter, a refresh and a decision start again from the first page.
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  /** Only the newest request's answer counts (A4 FE-30). */
  const newest = useRef(0);
  const load = useCallback(async (pageNumber = 1) => {
    const more = pageNumber > 1;
    const mine = (newest.current += 1);
    setLoading(!more);
    setLoadingMore(more);
    try {
      const result = await listStaffApplications({ status: status || undefined, page: pageNumber });
      if (mine !== newest.current) return;
      setRows((shown) => (more ? [...shown, ...result.results] : result.results));
      setCount(result.count);
      setHasMore(Boolean(result.next));
      setPage(pageNumber);
      setError("");
    } catch (caught) {
      if (mine !== newest.current) return;
      setError(caught instanceof ApiError ? caught.message : "Could not load applications.");
    } finally {
      if (mine === newest.current) (more ? setLoadingMore : setLoading)(false);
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
      <AdminTable
        label="Applications"
        rows={rows}
        rowKey={(row) => row.id}
        columns={[
          {
            key: "business",
            header: "Business",
            className: "md:align-top",
            cell: (row) => (
              <div className="text-left">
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
              </div>
            ),
          },
          {
            key: "type",
            header: "Type",
            className: "text-body md:align-top",
            cell: (row) => statusLabel(row.application_type),
          },
          {
            key: "contact",
            header: "Contact",
            className: "md:align-top",
            cell: (row) => (
              <div>
                <div className="text-ink">{row.contact_person}</div>
                <div className="text-caption text-body">{row.contact_email}</div>
                <div className="text-caption text-body">{row.contact_phone}</div>
              </div>
            ),
          },
          {
            key: "tier",
            header: "Tier",
            className: "text-body md:align-top",
            // An object, not a string — rendering it directly would throw
            // "Objects are not valid as a React child".
            cell: (row) => (row.computed_tier ? row.computed_tier.name : "—"),
          },
          {
            key: "status",
            header: "Status",
            className: "md:align-top",
            cell: (row) => (
              <div>
                <StatusPill kind="application" status={row.status as ApplicationStatus} />
                {row.reviewed_by_email && (
                  <div className="mt-1 text-caption text-body">{row.reviewed_by_name || row.reviewed_by_email}</div>
                )}
              </div>
            ),
          },
          {
            key: "actions",
            header: "Actions",
            className: "md:align-top",
            // Actions follow the status (AR-3), so nothing is offered that the
            // API would refuse: claim only while pending; decide while pending
            // or once you have claimed it; after a decision, say who and when.
            cell: (row) => {
              const open = deciding?.id === row.id ? deciding.kind : null;
              const mine = row.status === "UNDER_REVIEW" && !!me && row.reviewed_by_email === me;
              const canDecide = row.status === "PENDING" || mine;
              const details = (
                <Button
                  variant="quiet"
                  size="sm"
                  aria-expanded={expanded === row.id}
                  aria-label={`Details for ${row.business_name}`}
                  onClick={() => setExpanded(expanded === row.id ? null : row.id)}
                >
                  Details
                  <ChevronDown
                    aria-hidden
                    className={`h-4 w-4 transition-transform ${expanded === row.id ? "rotate-180" : ""}`}
                  />
                </Button>
              );
              if (!canDecide) {
                return (
                  <div className="flex flex-wrap items-center justify-end gap-2 md:justify-start">
                    <span className="text-caption text-body">{decisionText(row)}</span>
                    {details}
                  </div>
                );
              }
              return (
                <div className="flex flex-wrap justify-end gap-2 md:justify-start">
                  {row.status === "PENDING" && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void run(() => claimApplication(row.id), "Application claimed.")}
                      aria-label={`Claim ${row.business_name}`}
                    >
                      <UserCheck aria-hidden className="h-4 w-4" /> Claim
                    </Button>
                  )}
                  {decides ? (
                    <>
                      <button
                        type="button"
                        aria-expanded={open === "approve"}
                        onClick={() => openForm(row.id, "approve")}
                        aria-label={`Approve ${row.business_name}`}
                        className={APPROVE}
                      >
                        <Check aria-hidden className="h-4 w-4" /> Approve
                      </button>
                      <Button
                        variant="danger-outline"
                        size="sm"
                        className="px-4"
                        aria-expanded={open === "reject"}
                        onClick={() => openForm(row.id, "reject")}
                        aria-label={`Reject ${row.business_name}`}
                      >
                        <X aria-hidden className="h-4 w-4" /> Reject
                      </Button>
                    </>
                  ) : (
                    <span className="self-center text-caption text-body">An administrator approves or rejects</span>
                  )}
                  {details}
                </div>
              );
            },
          },
        ]}
        detail={(row) => {
          const open = deciding?.id === row.id ? deciding.kind : null;
          const showDetails = expanded === row.id;
          if (!open && !showDetails) return null;
          return (
            <div className="space-y-4 rounded-input bg-canvas px-4 py-3">
              {showDetails && <ApplicationDetails row={row} />}
              {open && (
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
                    <Textarea rows={3} value={answer} onChange={(event) => setAnswer(event.target.value)} />
                  </Field>
                )}
              </InlineForm>
              )}
            </div>
          );
        }}
      />

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <p className="text-caption text-body" aria-live="polite">
          {rows.length} of {count} shown.
        </p>
        {hasMore && (
          <Button variant="secondary" size="sm" disabled={loadingMore} onClick={() => void load(page + 1)}>
            {loadingMore ? "Loading…" : "Show more"}
          </Button>
        )}
      </div>
    </DataScreen>
  );
}

/** Who has it, or what was decided, by whom and when. */
function decisionText(row: StaffApplication): string {
  // By name where the account has one (P8-F-12); the address otherwise.
  const by = row.reviewed_by_name || row.reviewed_by_email || "a reviewer";
  const on = row.reviewed_at ? ` on ${shortDate(row.reviewed_at)}` : "";
  switch (row.status) {
    case "UNDER_REVIEW":
      return `Being reviewed by ${by}`;
    case "APPROVED":
      return `Approved by ${by}${on}`;
    case "REJECTED":
      return `Rejected by ${by}${on}`;
    default:
      return statusLabel(row.status);
  }
}
