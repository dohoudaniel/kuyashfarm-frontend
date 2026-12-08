"use client";

/**
 * Academy bookings and attendance.
 *
 * A seat is finite, so this list is the register: who is coming, who paid, and
 * who actually turned up. Marking attendance is one-way on purpose — the
 * endpoint sets ATTENDED and there is no "un-attend", because the register is
 * a record of what happened rather than an editable field.
 */

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, RefreshCw } from "lucide-react";

import { ApiError } from "@/lib/api/client";
import { listRegistrations, markAttended, releaseHold, type StaffRegistration } from "@/lib/api/admin";
import type { RegistrationStatus } from "@/lib/api/academy";
import { AdminTable } from "@/components/admin/AdminTable";
import { DataScreen } from "@/components/admin/DataScreen";
import { FilterBar } from "@/components/admin/FilterBar";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Select } from "@/components/ui/Field";
import { StatusPill } from "@/components/ui/StatusPill";
import { cx } from "@/components/ui/cx";
import { statusText } from "@/components/ui/status";
import { ManageClasses } from "./ManageClasses";

/** Switch between the register and the calendar. */
function Tabs({
  tab,
  onChange,
}: {
  tab: "register" | "manage";
  onChange: (next: "register" | "manage") => void;
}) {
  return (
    <div className="inline-flex rounded-pill border border-control bg-white p-0.5 text-small">
      {(["register", "manage"] as const).map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => onChange(value)}
          aria-pressed={tab === value}
          className={cx(
            "min-h-11 rounded-pill px-4 font-medium transition-colors",
            tab === value ? "bg-action text-white" : "text-body hover:text-ink",
          )}
        >
          {value === "register" ? "Register" : "Classes and instructors"}
        </button>
      ))}
    </div>
  );
}

const STATUSES: RegistrationStatus[] = ["PENDING_PAYMENT", "CONFIRMED", "ATTENDED", "CANCELLED", "NO_SHOW"];

export default function AcademyClient() {
  /**
   * Two jobs, one screen.
   *
   * The register — who is coming, who turned up — and the calendar — what is
   * scheduled at all — belong to the same person on the same day. Splitting
   * them across two nav entries buries whichever one is listed second.
   */
  const [tab, setTab] = useState<"register" | "manage">("register");

  const [rows, setRows] = useState<StaffRegistration[]>([]);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  /** The booking whose held seat is about to be released, while the dialog asks. */
  const [releasing, setReleasing] = useState<StaffRegistration | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await listRegistrations({
        status: status || undefined,
        search: search.trim() || undefined,
      });
      setRows(page.results);
      setError("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load bookings.");
    } finally {
      setLoading(false);
    }
  }, [status, search]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 300);
    return () => clearTimeout(timer);
  }, [load]);

  /**
   * Give a held seat back (Phase 1, ACAD-2). A guest or unverified booking of a
   * paid class holds its seat for an hour while they pay; when somebody has
   * said they will not, this frees it now instead. The server refuses (409) if
   * the booking was paid in the meantime, and its message says what to do.
   */
  async function release(row: StaffRegistration) {
    setMessage("");
    setBusy(true);
    try {
      await releaseHold(row.reference);
      setMessage(`Seat released: ${row.reference}.`);
      void load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not release that seat.");
    } finally {
      setBusy(false);
      setReleasing(null);
    }
  }

  async function attend(row: StaffRegistration) {
    setMessage("");
    try {
      await markAttended(row.reference);
      setMessage(`${row.full_name} marked as attended.`);
      void load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not mark that.");
    }
  }

  if (tab === "manage") {
    return (
      <div className="space-y-6">
        <Tabs tab={tab} onChange={setTab} />
        <ManageClasses />
      </div>
    );
  }

  return (
    <DataScreen
      title="Academy"
      description="The register. Paid classes are held as pending until payment is taken on arrival."
      loading={loading}
      error={error}
      message={message}
      toolbar={
        <>
          <Tabs tab={tab} onChange={setTab} />
          <Button variant="secondary" size="sm" onClick={() => void load()}>
            <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FilterBar
          search={{
            label: "Search bookings",
            value: search,
            onChange: setSearch,
            placeholder: "Search: Adaeze, adaeze@gmail.com or KFA-260726-X7K2",
          }}
          active={status !== "" || search !== ""}
          onClear={() => {
            setStatus("");
            setSearch("");
          }}
        >
          <div className="min-w-44">
            <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status">
              <option value="">All statuses</option>
              {STATUSES.map((value) => (
                <option key={value} value={value}>
                  {statusText("registration", value)}
                </option>
              ))}
            </Select>
          </div>
        </FilterBar>

        {/* The filters stay on screen when nothing matches, so a search can be
            cleared; the table says "nothing matches" only when the request
            worked. */}
        {!(error && rows.length === 0) && (
          <AdminTable
            label="Bookings"
            rows={rows}
            rowKey={(row) => row.id}
            emptyMessage="No bookings match that."
            columns={[
              {
                key: "attendee",
                header: "Attendee",
                cell: (row) => (
                  <div>
                    <div className="font-medium text-ink">{row.full_name}</div>
                    <div className="text-caption text-body">{row.email}</div>
                    <div className="text-caption text-body">{row.phone}</div>
                  </div>
                ),
              },
              { key: "class", header: "Class", cell: (row) => row.class_title },
              {
                key: "reference",
                header: "Reference",
                cell: (row) => <span className="font-code text-caption">{row.reference}</span>,
              },
              {
                key: "status",
                header: "Status",
                cell: (row) => <StatusPill kind="registration" status={row.status as RegistrationStatus} />,
              },
              {
                key: "register",
                header: "Register",
                cell: (row) =>
                  row.status === "ATTENDED" ? (
                    <span className="text-caption text-body">Attended</span>
                  ) : (
                    <div className="flex flex-wrap justify-end gap-2 md:justify-start">
                      <Button variant="secondary" size="sm" onClick={() => void attend(row)}>
                        <CheckCircle2 className="h-4 w-4" aria-hidden /> Mark attended
                      </Button>
                      {row.status === "PENDING_PAYMENT" && (
                        <Button
                          variant="quiet"
                          size="sm"
                          onClick={() => setReleasing(row)}
                          aria-label={`Release seat held by ${row.reference}`}
                          className="text-tone-danger"
                        >
                          Release seat
                        </Button>
                      )}
                    </div>
                  ),
              },
            ]}
          />
        )}
      </div>

      <ConfirmDialog
        open={releasing !== null}
        title="Release this seat?"
        description={
          releasing &&
          `Release the seat held by ${releasing.full_name} (${releasing.reference})? Their booking is cancelled.`
        }
        confirmLabel="Release seat"
        destructive
        busy={busy}
        onConfirm={() => releasing && void release(releasing)}
        onCancel={() => setReleasing(null)}
      />
    </DataScreen>
  );
}
