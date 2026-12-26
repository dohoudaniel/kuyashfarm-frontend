"use client";

/**
 * Scheduling classes and keeping the teaching staff.
 *
 * Django Admin is off in production, so until this existed nobody could put a
 * class on the calendar — and the academy is both transactional and
 * lead-generating (PRD §13 Q6), so the whole thing was frozen at whatever the
 * seed command created.
 *
 * Two rules the server enforces and this screen makes visible, because both
 * are silent otherwise:
 *
 *  * **Seats taken is derived from real bookings.** There is no field for it.
 *    The prototype's was a number in a TypeScript file that never moved, so
 *    four people could book the same last place.
 *  * **The room cannot shrink below what is booked.** Shrinking does not
 *    un-book anybody; it oversubscribes the class with nobody identifiable as
 *    surplus. The seats-left figure beside each class is what makes that
 *    obvious before somebody tries.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, CalendarClock, CalendarX2, Loader2, Pencil, Plus, Trash2 } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import {
  cancelClass,
  checkSeats,
  createClass,
  createInstructor,
  deleteClass,
  deleteInstructor,
  listInstructors,
  listStaffClasses,
  listStaffPrograms,
  updateClass,
  updateInstructor,
  type ClassCancelled,
  type SeatCheck,
  type StaffAcademyClass,
  type StaffInstructor,
  type StaffProgram,
} from "@kuyash/api/admin";
import { ClassPageEditor, InstructorEditor } from "./ContentEditors";
import { CancelClassForm, MoveClassForm, RefundsByHand, cancelledMessage, people } from "./ClassChanges";
import { farmInputInWords, fromFarmInput } from "./farm-time";
import { ManagePrograms } from "./ManagePrograms";
import { PriceComesLater, SetPriceForm, priceText, useSetsPrices } from "./Pricing";
import { FilterBar } from "../parts/FilterBar";
import { useSearchLoad } from "../parts/useSearchLoad";
import { Button, buttonClasses } from "@kuyash/ui/Button";
import { IconButton } from "@kuyash/ui/IconButton";
import { ConfirmDialog } from "@kuyash/ui/ConfirmDialog";
import { Field, Input } from "@kuyash/ui/Field";
import { FormField } from "@kuyash/ui/FormField";
import { FormSelect } from "@kuyash/ui/FormSelect";
import { StatusPill } from "@kuyash/ui/StatusPill";
import { publishedStatus } from "@kuyash/ui/status";

const EMPTY = {
  title: "",
  program: "",
  instructor: "",
  scheduled_date: "",
  location: "Kuyash Integrated Farm",
  price: "",
  total_seats: "20",
  description: "",
};

export function ManageClasses() {
  const setsPrices = useSetsPrices();
  /** Null until the first page of classes has arrived. */
  const [classes, setClasses] = useState<StaffAcademyClass[] | null>(null);
  const [classCount, setClassCount] = useState(0);
  const [classPage, setClassPage] = useState(1);
  const [moreClasses, setMoreClasses] = useState(false);
  const [search, setSearch] = useState("");
  const [instructors, setInstructors] = useState<StaffInstructor[]>([]);
  const [programs, setPrograms] = useState<StaffProgram[]>([]);
  const [seatChecks, setSeatChecks] = useState<Record<string, SeatCheck>>({});
  const [form, setForm] = useState(EMPTY);
  const [newInstructor, setNewInstructor] = useState({ name: "", title: "" });
  /** Which class page or instructor profile is open for editing, if any. */
  const [editingClass, setEditingClass] = useState<string | null>(null);
  const [editingPerson, setEditingPerson] = useState<string | null>(null);
  /** The class whose date, price or cancel form is open. */
  const [changing, setChanging] = useState<{ slug: string; how: "move" | "price" | "cancel" } | null>(null);
  /** The booked class the hide dialog is asking about. */
  const [hiding, setHiding] = useState<StaffAcademyClass | null>(null);
  /** Who paid at the farm for the class just cancelled. */
  const [owed, setOwed] = useState<ClassCancelled["refund_by_hand"]>([]);
  /** The class the delete dialog is asking about. */
  const [deleting, setDeleting] = useState<StaffAcademyClass | null>(null);
  /** The instructor the delete dialog is asking about. */
  const [deletingPerson, setDeletingPerson] = useState<StaffInstructor | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // The result is said at the top; the class it is about may be far below.
  const notices = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!loading && (message || error)) notices.current?.scrollIntoView?.({ block: "nearest" });
  }, [loading, message, error]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [staff, courses] = await Promise.all([listInstructors(), listStaffPrograms()]);
      setInstructors(staff);
      setPrograms(courses);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load the academy.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const loadClasses = useCallback(
    async (page = 1) => {
      try {
        const found = await listStaffClasses({ search: search.trim() || undefined, page });
        setClasses((shown) => (page === 1 ? found.results : [...(shown ?? []), ...found.results]));
        setClassCount(found.count);
        setClassPage(page);
        setMoreClasses(Boolean(found.next));
      } catch (caught) {
        setClasses((shown) => shown ?? []);
        setError(caught instanceof ApiError ? caught.message : "Could not load the classes.");
      }
    },
    [search],
  );
  useSearchLoad(loadClasses);

  async function run(action: () => Promise<unknown>, success: string): Promise<boolean> {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await action();
      if (success) setMessage(success);
      void load();
      void loadClasses();
      return true;
    } catch (caught) {
      // The server's refusals name the alternative — "cancel their bookings
      // first", "seats are already booked" — so they are shown verbatim.
      setError(caught instanceof ApiError ? caught.message : "That did not work.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function setVisible(entry: StaffAcademyClass, is_active: boolean) {
    return run(
      () => updateClass(entry.slug, { is_active }),
      is_active ? "Published." : "Hidden from the site.",
    );
  }

  function refuse(problem: string) {
    setMessage("");
    setError(problem);
  }

  if (loading) {
    return (
      <p role="status" className="py-16 text-center">
        <Loader2 aria-hidden className="mx-auto h-6 w-6 animate-spin text-body" />
        <span className="sr-only">Loading</span>
      </p>
    );
  }

  const dateInWords = farmInputInWords(form.scheduled_date);
  const now = Date.now();
  const toCome = (entry: StaffAcademyClass) => new Date(entry.scheduled_date).getTime() > now;

  return (
    <div className="space-y-6">
      <div ref={notices} className="scroll-mt-24 space-y-6 empty:hidden">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger"
          >
            <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {message && (
          <p role="status" className="rounded-input bg-tone-success-bg px-4 py-3 text-small text-tone-success">
            {message}
          </p>
        )}
        <RefundsByHand owed={owed} />
      </div>

      <section aria-labelledby="schedule-heading" className="rounded-card bg-white p-6 shadow-card">
        <h2 id="schedule-heading" className="mb-4 text-lead font-semibold text-ink">Schedule a class</h2>

        {instructors.length === 0 ? (
          <p className="text-small text-body">Add an instructor first — a class needs one.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Title" name="title" value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })} required />

            <FormSelect label="Programme" name="program" value={form.program}
              onChange={(e) => setForm({ ...form, program: e.target.value })}
              options={[
                { value: "", label: "None" },
                ...programs.map((course) => ({
                  value: course.id,
                  label: course.is_active ? course.title : `${course.title} (hidden)`,
                })),
              ]} />

            <FormSelect label="Instructor" name="instructor" value={form.instructor}
              onChange={(e) => setForm({ ...form, instructor: e.target.value })}
              options={[
                { value: "", label: "Choose an instructor" },
                ...instructors
                  .filter((person) => person.is_active)
                  .map((person) => ({ value: person.id, label: person.name })),
              ]}
              required />

            <Field
              label="Date and time"
              hint={dateInWords ? `${dateInWords}, farm time` : "Farm time"}
              required
            >
              <Input
                type="datetime-local"
                value={form.scheduled_date}
                onChange={(e) => setForm({ ...form, scheduled_date: e.target.value })}
              />
            </Field>

            <FormField label="Location" name="location" value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })} required
              placeholder="e.g. Kuyash Integrated Farm, Uke Karu, Nasarawa State" />

            {setsPrices ? (
              <FormField label="Price (₦, 0 for free)" name="price" value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                placeholder="e.g. 25000.00 (or 0)" required />
            ) : (
              <PriceComesLater />
            )}

            <FormField label="Seats" name="total_seats" type="number" value={form.total_seats}
              onChange={(e) => setForm({ ...form, total_seats: e.target.value })} required
              placeholder="e.g. 30" />
          </div>
        )}

        {instructors.length > 0 && (
          <>
            {setsPrices && (
              <p className="mt-2 text-caption text-body">
                A price of zero makes the class free, which confirms bookings straight away instead
                of holding them for payment.
              </p>
            )}
            <Button size="sm" className="mt-4" disabled={busy}
              onClick={() => {
                const scheduled_date = fromFarmInput(form.scheduled_date);
                if (!scheduled_date) {
                  refuse("Choose the date and time.");
                  return;
                }
                const { price, ...rest } = form;
                void run(async () => {
                  await createClass({
                    ...rest,
                    ...(setsPrices && { price }),
                    program: form.program || null,
                    total_seats: Number(form.total_seats),
                    scheduled_date,
                  });
                  setForm(EMPTY);
                }, setsPrices ? "Class scheduled." : "Class saved. It stays hidden until an administrator sets the price.");
              }}>
              <Plus className="h-4 w-4" aria-hidden /> Schedule
            </Button>
          </>
        )}
      </section>

      <section aria-labelledby="classes-heading" className="rounded-card bg-white p-6 shadow-card">
        <h2 id="classes-heading" className="mb-4 text-lead font-semibold text-ink">Classes</h2>

        <FilterBar
          search={{
            label: "Search classes",
            value: search,
            onChange: setSearch,
            placeholder: "Search: title, place or instructor",
          }}
          active={search !== ""}
          onClear={() => setSearch("")}
        />

        {classes === null ? (
          <p role="status" className="py-6 text-small text-body">Loading classes…</p>
        ) : classes.length === 0 ? (
          <p className="py-6 text-small text-body">
            {search ? "No class matches that." : "Nothing scheduled."}
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-border">
            {classes.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
                    {entry.title}
                    <StatusPill
                      kind="published"
                      status={publishedStatus(entry.is_active)}
                      label={entry.is_active ? undefined : entry.cancelled_at ? "Cancelled" : "Hidden"}
                    />
                  </p>
                  <p className="text-caption text-body">
                    {new Date(entry.scheduled_date).toLocaleString("en-NG", {
                      day: "numeric", month: "short", year: "numeric", hour: "numeric",
                      minute: "2-digit", timeZone: "Africa/Lagos",
                    })}{" "}
                    · {priceText(entry)} ·{" "}
                    {/* The figure that makes "you cannot shrink this" obvious
                        before somebody tries it. */}
                    <strong className="font-semibold text-ink">
                      {entry.seats_taken} of {entry.total_seats} booked
                    </strong>
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {/* A native button: Button has no aria-expanded. */}
                  <button type="button"
                    aria-label={`Edit the page for ${entry.title}`}
                    aria-expanded={editingClass === entry.slug}
                    onClick={() =>
                      setEditingClass((open) => (open === entry.slug ? null : entry.slug))
                    }
                    className={buttonClasses({ variant: "secondary", size: "sm" })}
                  >
                    <Pencil className="h-4 w-4" aria-hidden /> Page
                  </button>
                  {!entry.cancelled_at && (
                    <button type="button"
                      aria-label={`Change the date or place of ${entry.title}`}
                      aria-expanded={changing?.slug === entry.slug && changing.how === "move"}
                      onClick={() => setChanging({ slug: entry.slug, how: "move" })}
                      className={buttonClasses({ variant: "secondary", size: "sm" })}
                    >
                      <CalendarClock className="h-4 w-4" aria-hidden /> Date and place
                    </button>
                  )}
                  {/* Does the counter match the bookings that hold seats? */}
                  <Button variant="secondary" size="sm" disabled={busy}
                    aria-label={`Check seats for ${entry.title}`}
                    onClick={() =>
                      void run(async () => {
                        const result = await checkSeats(entry.slug);
                        setSeatChecks((prev) => ({ ...prev, [entry.slug]: result }));
                      }, "")
                    }
                  >
                    Check seats
                  </Button>
                  {!entry.cancelled_at && entry.price_pending && setsPrices && (
                    <button type="button"
                      aria-label={`Set the price of ${entry.title}`}
                      aria-expanded={changing?.slug === entry.slug && changing.how === "price"}
                      onClick={() => setChanging({ slug: entry.slug, how: "price" })}
                      className={buttonClasses({ variant: "secondary", size: "sm" })}
                    >
                      Set the price
                    </button>
                  )}
                  {!entry.cancelled_at && !entry.price_pending && (
                    <Button variant="secondary" size="sm" disabled={busy}
                      aria-label={`${entry.is_active ? "Hide" : "Publish"} ${entry.title}`}
                      onClick={() =>
                        entry.is_active && entry.seats_taken > 0 && toCome(entry)
                          ? setHiding(entry)
                          : void setVisible(entry, !entry.is_active)
                      }
                    >
                      {entry.is_active ? "Hide" : "Publish"}
                    </Button>
                  )}
                  {!entry.cancelled_at && toCome(entry) && (
                    <button type="button"
                      aria-label={`Cancel the class ${entry.title}`}
                      aria-expanded={changing?.slug === entry.slug && changing.how === "cancel"}
                      onClick={() => setChanging({ slug: entry.slug, how: "cancel" })}
                      className={buttonClasses({ variant: "quiet", size: "sm", className: "text-tone-danger" })}
                    >
                      <CalendarX2 className="h-4 w-4" aria-hidden /> Cancel class
                    </button>
                  )}
                  <IconButton
                    icon={Trash2}
                    label={`Delete ${entry.title}`}
                    tone="danger"
                    disabled={busy}
                    onClick={() => setDeleting(entry)}
                  />
                </div>
                {seatChecks[entry.slug] && (
                  <SeatCheckResult check={seatChecks[entry.slug]!} />
                )}
                {changing?.slug === entry.slug && changing.how === "move" && (
                  <MoveClassForm
                    entry={entry}
                    busy={busy}
                    onClose={() => setChanging(null)}
                    onSave={(changes) =>
                      void run(
                        () => updateClass(entry.slug, changes),
                        entry.seats_taken > 0 && toCome(entry)
                          ? `${entry.title} is moved. ${people(entry.seats_taken)} ${entry.seats_taken === 1 ? "is" : "are"} being emailed.`
                          : `${entry.title} is saved.`,
                      ).then((saved) => saved && setChanging(null))
                    }
                  />
                )}
                {changing?.slug === entry.slug && changing.how === "price" && (
                  <SetPriceForm
                    title={entry.title}
                    busy={busy}
                    onClose={() => setChanging(null)}
                    onSave={(price) =>
                      void run(
                        () => updateClass(entry.slug, { price }),
                        `The price of ${entry.title} is set. You can publish it now.`,
                      ).then((saved) => saved && setChanging(null))
                    }
                  />
                )}
                {changing?.slug === entry.slug && changing.how === "cancel" && (
                  <CancelClassForm
                    entry={entry}
                    busy={busy}
                    onClose={() => setChanging(null)}
                    onConfirm={(reason) =>
                      void run(async () => {
                        const result = await cancelClass(entry.slug, reason);
                        setOwed(result.refund_by_hand);
                        setMessage(cancelledMessage(entry.title, result));
                      }, "").then((saved) => saved && setChanging(null))
                    }
                  />
                )}
                {editingClass === entry.slug && (
                  <ClassPageEditor
                    entry={entry}
                    busy={busy}
                    onInvalid={refuse}
                    onSave={(input, photo) =>
                      void run(
                        () => updateClass(entry.slug, input, photo),
                        `The page for ${entry.title} is saved.`,
                      ).then((saved) => saved && setEditingClass(null))
                    }
                  />
                )}
              </li>
            ))}
          </ul>
        )}
        {moreClasses && classes && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <p className="text-caption text-body">{classes.length} of {classCount} classes shown.</p>
            <Button variant="secondary" size="sm" onClick={() => void loadClasses(classPage + 1)}>
              Show more classes
            </Button>
          </div>
        )}
      </section>

      <ManagePrograms programs={programs} busy={busy} run={run} />

      <section aria-labelledby="instructors-heading" className="rounded-card bg-white p-6 shadow-card">
        <h2 id="instructors-heading" className="mb-4 text-lead font-semibold text-ink">Instructors</h2>

        <ul className="mb-4 divide-y divide-border">
          {instructors.map((person) => (
            <li key={person.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-small">
              <span>
                <strong className="font-semibold text-ink">{person.name}</strong>{" "}
                <span className="text-body">{person.title}</span>
                {!person.is_active && <span className="text-body"> · inactive</span>}
              </span>
              <span className="flex items-center gap-1">
                <IconButton
                  icon={Pencil}
                  label={`Edit ${person.name}`}
                  aria-expanded={editingPerson === person.id}
                  onClick={() => setEditingPerson((open) => (open === person.id ? null : person.id))}
                />
                <IconButton
                  icon={Trash2}
                  label={`Delete ${person.name}`}
                  tone="danger"
                  onClick={() => setDeletingPerson(person)}
                />
              </span>
              {editingPerson === person.id && (
                <InstructorEditor
                  person={person}
                  busy={busy}
                  onInvalid={refuse}
                  onSave={(input, photo) =>
                    void run(
                      () => updateInstructor(person.id, input, photo),
                      `${input.name ?? person.name}'s profile is saved.`,
                    ).then((saved) => saved && setEditingPerson(null))
                  }
                />
              )}
            </li>
          ))}
          {instructors.length === 0 && (
            <li className="py-2 text-small text-body">Nobody yet.</li>
          )}
        </ul>

        <div className="flex flex-wrap items-end gap-3">
          <FormField label="Name" name="instructor_name" value={newInstructor.name}
            onChange={(e) => setNewInstructor({ ...newInstructor, name: e.target.value })}
            placeholder="e.g. Dr. Chukwuemeka Obi" />
          <FormField label="Title" name="instructor_title" value={newInstructor.title}
            onChange={(e) => setNewInstructor({ ...newInstructor, title: e.target.value })}
            placeholder="e.g. Soil scientist" />
          <Button size="sm" disabled={busy || newInstructor.name.trim().length < 2}
            onClick={() =>
              void run(async () => {
                await createInstructor(newInstructor);
                setNewInstructor({ name: "", title: "" });
              }, "Instructor added.")
            }>
            <Plus className="h-4 w-4" aria-hidden /> Add
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={hiding !== null}
        title="Hide this class?"
        description={
          hiding &&
          `${people(hiding.seats_taken)} ${hiding.seats_taken === 1 ? "is" : "are"} booked on ${hiding.title}. Hiding only takes it off the site: nobody is told, and they will still come. To call it off, cancel the class instead.`
        }
        confirmLabel="Hide class"
        busy={busy}
        onConfirm={() => hiding && void setVisible(hiding, false).finally(() => setHiding(null))}
        onCancel={() => setHiding(null)}
      />

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this class?"
        description={deleting && `Delete ${deleting.title}?`}
        confirmLabel="Delete class"
        destructive
        busy={busy}
        onConfirm={() => {
          const target = deleting;
          if (!target) return;
          void run(() => deleteClass(target.slug), "Class deleted.").finally(() => setDeleting(null));
        }}
        onCancel={() => setDeleting(null)}
      />

      <ConfirmDialog
        open={deletingPerson !== null}
        title="Delete this instructor?"
        description={
          deletingPerson &&
          `Delete ${deletingPerson.name}? An instructor named on a class cannot be deleted, so the record of what they taught stays whole.`
        }
        confirmLabel="Delete instructor"
        destructive
        busy={busy}
        onConfirm={() => {
          const target = deletingPerson;
          if (!target) return;
          void run(() => deleteInstructor(target.id), "Instructor removed.").finally(() => setDeletingPerson(null));
        }}
        onCancel={() => setDeletingPerson(null)}
      />
    </div>
  );
}

/** The seat check's answer, under the class it was asked about. */
function SeatCheckResult({ check }: { check: SeatCheck }) {
  if (check.reconciles) {
    return (
      <p className="w-full text-caption text-tone-success">
        {check.seats_taken} seats taken, matching {check.registrations_holding_seats} bookings.
      </p>
    );
  }
  return (
    <p role="alert" className="w-full rounded-input bg-tone-danger-bg px-3 py-2 text-caption text-tone-danger">
      The seat count does not match: {check.seats_taken} seats are counted as taken, but{" "}
      {check.registrations_holding_seats} bookings hold seats. Report this before taking more
      bookings for this class.
    </p>
  );
}
