"use client";

/**
 * Academy bookings and attendance.
 *
 * A seat is finite, so this list is the register: who is coming, who paid, and
 * who actually turned up. Marking attendance is one-way on purpose — the
 * endpoint sets ATTENDED and there is no "un-attend", because the register is
 * a record of what happened rather than an editable field.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Banknote, CheckCircle2, RefreshCw } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import {
  listRegistrations,
  listStaffClasses,
  markAttended,
  recordClassPayment,
  releaseHold,
  type OfflinePayment,
  type StaffAcademyClass,
  type StaffRegistration,
} from "@kuyash/api/admin";
import { cancelRegistration, type RegistrationStatus } from "@kuyash/api/academy";
import { AdminTable } from "../parts/AdminTable";
import { DataScreen } from "../parts/DataScreen";
import { FilterBar } from "../parts/FilterBar";
import { InlineForm } from "../parts/InlineForm";
import { Button } from "@kuyash/ui/Button";
import { ConfirmDialog } from "@kuyash/ui/ConfirmDialog";
import { Field, Input, Select } from "@kuyash/ui/Field";
import { StatusPill } from "@kuyash/ui/StatusPill";
import { cx } from "@kuyash/ui/cx";
import { statusText } from "@kuyash/ui/status";
import { ManageClasses } from "./ManageClasses";
import { ManageTestimonials } from "./ManageTestimonials";
import { useSearchLoad } from "../parts/useSearchLoad";
import { farmToday } from "../driver/offline";

/**
 * Nobody can have turned up to a class still to come, so attendance opens on
 * the day of the class, on the farm's calendar (P8-F-10; the API refuses it
 * before then too).
 */
function beforeClassDay(row: StaffRegistration): boolean {
  const day = new Date(row.scheduled_date);
  return !Number.isNaN(day.getTime()) && farmToday() < farmToday(day);
}

function classDayLabel(row: { scheduled_date: string }): string {
  return new Date(row.scheduled_date).toLocaleDateString("en-GB", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "short",
  });
}

/** Before the class starts: later, a no-show would be refunded in full. */
function canStillCancel(row: StaffRegistration): boolean {
  return new Date(row.scheduled_date).getTime() > Date.now();
}

/** Where a cancelled booking's money is. */
const REFUND_TEXT: Record<string, string> = {
  IN_PROGRESS: "Refund on its way",
  BY_HAND: "Refund by hand",
  REFUNDED: "Refunded",
};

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

const METHODS: { value: OfflinePayment["method"]; label: string }[] = [
  { value: "CASH", label: "Cash" },
  { value: "TRANSFER", label: "Bank transfer" },
  { value: "POS", label: "Card machine (POS)" },
];

/** The booking whose payment form is open, and whether it also checks them in. */
type Paying = { id: string; attend: boolean } | null;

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
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [classes, setClasses] = useState<StaffAcademyClass[]>([]);
  const [classSlug, setClassSlug] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  /** The booking whose held seat is about to be released, while the dialog asks. */
  const [releasing, setReleasing] = useState<StaffRegistration | null>(null);
  /** The student whose booking is about to be cancelled, while the dialog asks. */
  const [cancelling, setCancelling] = useState<StaffRegistration | null>(null);
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState<Paying>(null);
  const [method, setMethod] = useState<OfflinePayment["method"]>("CASH");
  const [paymentRef, setPaymentRef] = useState("");
  const [payBusy, setPayBusy] = useState(false);

  /** Only the newest request's answer counts (A4 FE-30). */
  const newest = useRef(0);
  const load = useCallback(async (pageNumber = 1) => {
    const more = pageNumber > 1;
    const mine = (newest.current += 1);
    setLoading(!more);
    setLoadingMore(more);
    try {
      const found = await listRegistrations({
        status: status || undefined,
        search: search.trim() || undefined,
        classSlug: classSlug || undefined,
        page: pageNumber,
      });
      if (mine !== newest.current) return;
      setRows((shown) => (more ? [...shown, ...found.results] : found.results));
      setCount(found.count);
      setPage(pageNumber);
      setHasMore(Boolean(found.next));
      setError("");
    } catch (caught) {
      if (mine !== newest.current) return;
      setError(caught instanceof ApiError ? caught.message : "Could not load bookings.");
    } finally {
      if (mine === newest.current) (more ? setLoadingMore : setLoading)(false);
    }
  }, [status, search, classSlug]);

  // At once when the screen opens; a search waits for typing to stop.
  useSearchLoad(load);

  // For the class filter. Without it the register still works.
  useEffect(() => {
    listStaffClasses({ pageSize: 100 }).then(
      (found) => setClasses(found.results),
      () => {},
    );
  }, []);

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

  /** The farm cancels one student: the API emails them and refunds them in full. */
  async function cancelBooking(row: StaffRegistration) {
    setMessage("");
    setBusy(true);
    try {
      await cancelRegistration(row.reference);
      setMessage(`${row.full_name}'s booking is cancelled, and they are being emailed.`);
      void load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not cancel that booking.");
    } finally {
      setBusy(false);
      setCancelling(null);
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

  function openPayment(row: StaffRegistration, attend: boolean) {
    setPaying({ id: row.id, attend });
    setMethod("CASH");
    setPaymentRef("");
  }

  /**
   * A guest paid at the farm (spec 18 AP-3): record it, or record it and
   * check them in at once, which is the usual case at the gate.
   */
  async function pay(row: StaffRegistration, attend: boolean) {
    setMessage("");
    setPayBusy(true);
    const payment = { method, reference: paymentRef.trim() };
    try {
      if (attend) {
        await markAttended(row.reference, payment);
        setMessage(`Payment recorded and ${row.full_name} marked as attended.`);
      } else {
        await recordClassPayment(row.reference, payment);
        setMessage(`Payment recorded for ${row.full_name}. The booking is confirmed.`);
      }
      setPaying(null);
      void load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not record that payment.");
    } finally {
      setPayBusy(false);
    }
  }

  if (tab === "manage") {
    return (
      <div className="space-y-6">
        <Tabs tab={tab} onChange={setTab} />
        <ManageClasses />
        <ManageTestimonials />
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
          active={status !== "" || search !== "" || classSlug !== ""}
          onClear={() => {
            setStatus("");
            setSearch("");
            setClassSlug("");
          }}
        >
          <div className="min-w-44">
            <Select value={classSlug} onChange={(event) => setClassSlug(event.target.value)} aria-label="Filter by class">
              <option value="">All classes</option>
              {classes.map((entry) => (
                <option key={entry.id} value={entry.slug}>
                  {entry.title}, {classDayLabel(entry)}
                </option>
              ))}
            </Select>
          </div>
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
            detail={(row) =>
              paying?.id === row.id && row.status === "PENDING_PAYMENT" ? (
                <InlineForm
                  label={`Payment for ${row.reference}`}
                  submitLabel={paying.attend ? "Record payment and mark attended" : "Record payment"}
                  busy={payBusy}
                  onSubmit={() => void pay(row, paying.attend)}
                  onCancel={() => setPaying(null)}
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Paid by">
                      <Select
                        value={method}
                        onChange={(event) => setMethod(event.target.value as OfflinePayment["method"])}
                      >
                        {METHODS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Reference" hint="Transfer or receipt number, if there is one.">
                      <Input
                        value={paymentRef}
                        maxLength={120}
                        onChange={(event) => setPaymentRef(event.target.value)}
                        autoComplete="off"
                      />
                    </Field>
                  </div>
                </InlineForm>
              ) : null
            }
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
                // Only what the API accepts for this booking (AP-3): attendance
                // alone on a confirmed one; payment, or payment and attendance,
                // on one awaiting payment; nothing once cancelled.
                cell: (row) =>
                  row.status === "CANCELLED" && REFUND_TEXT[row.refund_status ?? ""] ? (
                    <span className="text-caption text-body">{REFUND_TEXT[row.refund_status ?? ""]}</span>
                  ) : row.status === "ATTENDED" ? (
                    <span className="text-caption text-body">Attended</span>
                  ) : row.status === "CONFIRMED" ? (
                    <div className="flex flex-wrap items-center justify-end gap-2 md:justify-start">
                      {beforeClassDay(row) ? (
                        <span className="text-caption text-body">Attendance from {classDayLabel(row)}</span>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void attend(row)}
                          aria-label={`Mark attended: ${row.reference}`}
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden /> Mark attended
                        </Button>
                      )}
                      {canStillCancel(row) && (
                        <Button
                          variant="quiet"
                          size="sm"
                          onClick={() => setCancelling(row)}
                          aria-label={`Cancel booking: ${row.reference}`}
                          className="text-tone-danger"
                        >
                          Cancel booking
                        </Button>
                      )}
                    </div>
                  ) : row.status === "PENDING_PAYMENT" ? (
                    <div className="flex flex-wrap justify-end gap-2 md:justify-start">
                      {beforeClassDay(row) ? null : (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openPayment(row, true)}
                          aria-expanded={paying?.id === row.id && paying.attend}
                          aria-label={`Paid and attended: ${row.reference}`}
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden /> Paid and attended
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openPayment(row, false)}
                        aria-expanded={paying?.id === row.id && !paying.attend}
                        aria-label={`Record payment for ${row.reference}`}
                      >
                        <Banknote className="h-4 w-4" aria-hidden /> Record payment
                      </Button>
                      <Button
                        variant="quiet"
                        size="sm"
                        onClick={() => setReleasing(row)}
                        aria-label={`Release seat held by ${row.reference}`}
                        className="text-tone-danger"
                      >
                        Release seat
                      </Button>
                    </div>
                  ) : (
                    <span className="text-caption text-body">—</span>
                  ),
              },
            ]}
          />
        )}
        {rows.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-caption text-body">
              {rows.length} of {count} bookings shown.
            </p>
            {hasMore && (
              <Button variant="secondary" size="sm" disabled={loadingMore} onClick={() => void load(page + 1)}>
                {loadingMore ? "Loading…" : "Show more bookings"}
              </Button>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={cancelling !== null}
        title="Cancel this booking?"
        description={
          cancelling &&
          `Cancel ${cancelling.full_name}'s place on ${cancelling.class_title} (${cancelling.reference})? They are emailed, and refunded in full if they have paid.`
        }
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
        destructive
        busy={busy}
        onConfirm={() => cancelling && void cancelBooking(cancelling)}
        onCancel={() => setCancelling(null)}
      />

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
