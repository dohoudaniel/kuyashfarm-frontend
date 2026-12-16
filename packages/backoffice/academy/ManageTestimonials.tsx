"use client";

/**
 * Graduate testimonials (BE #91; owner, 16 December 2026).
 *
 * The academy page shows what is published here, in DESIGN's "Student
 * success" layout. Each entry is a real graduate's words, name and
 * photograph, so it is published only once their consent is recorded: the
 * server and the database refuse otherwise, and this screen disables the
 * control and says why before anyone tries. New entries start as drafts.
 *
 * Deleting removes an entry for good, which is what a graduate who withdraws
 * consent is owed. Unpublishing keeps it as a draft.
 */

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";

import {
  createTestimonial,
  deleteTestimonial,
  listStaffPrograms,
  listTestimonials,
  updateTestimonial,
  type StaffProgram,
  type StaffTestimonial,
  type TestimonialInput,
} from "@kuyash/api/admin";
import { ApiError } from "@kuyash/api/client";
import { PHOTO_ACCEPT, photoProblem } from "@kuyash/api/photo-upload";
import { Button } from "@kuyash/ui/Button";
import { ConfirmDialog } from "@kuyash/ui/ConfirmDialog";
import { Field, Textarea } from "@kuyash/ui/Field";
import { FileInput } from "@kuyash/ui/FileInput";
import { FormField } from "@kuyash/ui/FormField";
import { FormSelect } from "@kuyash/ui/FormSelect";
import { IconButton } from "@kuyash/ui/IconButton";
import { StatusPill } from "@kuyash/ui/StatusPill";
import { publishedStatus } from "@kuyash/ui/status";

const EMPTY: Required<TestimonialInput> = {
  quote: "",
  name: "",
  role: "",
  location: "",
  result: "",
  program: null,
  consent_confirmed: false,
  consent_note: "",
  is_published: false,
  sort_order: 0,
};

function fromEntry(entry: StaffTestimonial): Required<TestimonialInput> {
  return {
    quote: entry.quote,
    name: entry.name,
    role: entry.role,
    location: entry.location,
    result: entry.result,
    program: entry.program,
    consent_confirmed: entry.consent_confirmed,
    consent_note: entry.consent_note,
    is_published: entry.is_published,
    sort_order: entry.sort_order,
  };
}

function TestimonialForm({
  idPrefix,
  label,
  submitLabel,
  initial,
  programs,
  busy,
  onInvalid,
  onSave,
  onCancel,
}: {
  idPrefix: string;
  label: string;
  submitLabel: string;
  initial: Required<TestimonialInput>;
  programs: StaffProgram[];
  busy: boolean;
  onInvalid: (problem: string) => void;
  onSave: (input: Required<TestimonialInput>, photo?: File) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const [form, setForm] = useState(initial);
  const [photo, setPhoto] = useState<File | undefined>(undefined);

  function set<K extends keyof TestimonialInput>(key: K, value: Required<TestimonialInput>[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.quote.trim() || form.name.trim().length < 2) {
      onInvalid("A testimonial needs a quote and a name.");
      return;
    }
    const problem = photo ? photoProblem(photo) : "";
    if (problem) {
      onInvalid(problem);
      return;
    }
    const saved = await onSave(
      {
        ...form,
        quote: form.quote.trim(),
        name: form.name.trim(),
        role: form.role.trim(),
        location: form.location.trim(),
        result: form.result.trim(),
        consent_note: form.consent_note.trim(),
        // Publishing needs consent; unticking consent unpublishes too.
        is_published: form.consent_confirmed && form.is_published,
      },
      photo,
    );
    if (saved && !onCancel) {
      setForm(EMPTY);
      setPhoto(undefined);
    }
  }

  return (
    <form aria-label={label} onSubmit={(event) => void submit(event)} className="space-y-4">
      <Field label="Quote" id={`${idPrefix}-quote`}>
        <Textarea
          rows={3}
          value={form.quote}
          onChange={(e) => set("quote", e.target.value)}
          placeholder="Their words, as they agreed to them."
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Name" name={`${idPrefix}-name`} value={form.name}
          onChange={(e) => set("name", e.target.value)} required />
        <FormField label="Role" name={`${idPrefix}-role`} value={form.role}
          onChange={(e) => set("role", e.target.value)} placeholder="e.g. Poultry farmer" />
        <FormField label="Location" name={`${idPrefix}-location`} value={form.location}
          onChange={(e) => set("location", e.target.value)} placeholder="e.g. Nasarawa State" />
        <FormField label="Result" name={`${idPrefix}-result`} value={form.result}
          onChange={(e) => set("result", e.target.value)} placeholder="In their words, e.g. Lower feed costs" />
        <FormSelect
          label="Programme"
          name={`${idPrefix}-program`}
          value={form.program ?? ""}
          onChange={(e) => set("program", e.target.value || null)}
          options={[{ value: "", label: "None" }, ...programs.map((p) => ({ value: p.id, label: p.title }))]}
        />
        <FormField label="Order" name={`${idPrefix}-order`} type="number" value={String(form.sort_order)}
          onChange={(e) => set("sort_order", Math.max(0, Number(e.target.value) || 0))} />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-photo`} className="mb-2 block text-small font-medium text-ink">
          Photograph (optional)
        </label>
        <FileInput
          id={`${idPrefix}-photo`}
          buttonLabel="Choose a photograph"
          accept={PHOTO_ACCEPT}
          onChange={(event) => setPhoto(event.target.files?.[0])}
        />
        <p className="mt-1 text-caption text-body">Only one they agreed to. JPEG, PNG, WebP or AVIF, up to 10 MB.</p>
      </div>

      <fieldset className="space-y-2 rounded-card border border-border p-4">
        <legend className="px-1 text-small font-semibold text-ink">Consent</legend>
        <label className="flex min-h-11 items-center gap-2 text-small text-ink">
          <input
            type="checkbox"
            className="h-4 w-4 accent-action"
            checked={form.consent_confirmed}
            onChange={(event) => set("consent_confirmed", event.target.checked)}
          />
          They agreed to their words, name and photograph appearing on the site
        </label>
        <FormField label="How and when they agreed" name={`${idPrefix}-consent-note`} value={form.consent_note}
          onChange={(e) => set("consent_note", e.target.value)} placeholder="e.g. signed consent form, with the date" />
        <label className="flex min-h-11 items-center gap-2 text-small text-ink">
          <input
            type="checkbox"
            className="h-4 w-4 accent-action"
            checked={form.consent_confirmed && form.is_published}
            disabled={!form.consent_confirmed}
            onChange={(event) => set("is_published", event.target.checked)}
          />
          Publish on the academy page
        </label>
        {!form.consent_confirmed && (
          <p className="text-caption text-body">Record their consent first; until then it stays a draft.</p>
        )}
      </fieldset>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" loading={busy}>
          {submitLabel === "Add testimonial" && <Plus className="h-4 w-4" aria-hidden />} {submitLabel}
        </Button>
        {onCancel && (
          <Button variant="secondary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

export function ManageTestimonials() {
  const [entries, setEntries] = useState<StaffTestimonial[]>([]);
  const [programs, setPrograms] = useState<StaffProgram[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<StaffTestimonial | null>(null);

  const load = useCallback(async () => {
    try {
      const [list, courses] = await Promise.all([listTestimonials(), listStaffPrograms()]);
      setEntries(list);
      setPrograms(courses);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load the testimonials.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function run(action: () => Promise<unknown>, success: string): Promise<boolean> {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await action();
      setMessage(success);
      void load();
      return true;
    } catch (caught) {
      // The server's refusals say what to do ("record the person's consent
      // before publishing"), so they are shown as they come.
      setError(caught instanceof ApiError ? caught.message : "That did not work.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function refuse(problem: string) {
    setMessage("");
    setError(problem);
  }

  return (
    <section aria-labelledby="testimonials-heading" className="rounded-card bg-white p-6 shadow-card">
      <h2 id="testimonials-heading" className="mb-1 text-lead font-semibold text-ink">Testimonials</h2>
      <p className="mb-4 text-small text-body">
        Graduates&apos; own words, shown on the academy page under &ldquo;Student success&rdquo;. Publish one only
        with the person&apos;s consent to their words, name and photograph appearing on the site.
      </p>

      {error && (
        <p role="alert" className="mb-4 rounded-input bg-tone-danger-bg px-3 py-2 text-small text-tone-danger">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mb-4 rounded-input bg-tone-success-bg px-3 py-2 text-small text-tone-success">
          {message}
        </p>
      )}

      {loading ? (
        <p className="mb-6 text-small text-body">Loading…</p>
      ) : entries.length === 0 ? (
        <p className="mb-6 text-small text-body">No testimonials yet. The academy page shows none until one is published.</p>
      ) : (
        <ul className="mb-6 divide-y divide-border">
          {entries.map((entry) => (
            <li key={entry.id} className="py-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
                    {entry.name}
                    <StatusPill kind="published" status={publishedStatus(entry.is_published)} />
                  </p>
                  <p className="mt-1 line-clamp-2 text-small text-body">&ldquo;{entry.quote}&rdquo;</p>
                  <p className="mt-1 text-caption text-body">
                    {entry.consent_confirmed
                      ? `Consent recorded${entry.consent_note ? `: ${entry.consent_note}` : ""}`
                      : "No consent recorded. Record their consent to publish."}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busy || (!entry.is_published && !entry.consent_confirmed)}
                    aria-label={`${entry.is_published ? "Unpublish" : "Publish"} ${entry.name}`}
                    onClick={() =>
                      void run(
                        () => updateTestimonial(entry.id, { is_published: !entry.is_published }),
                        entry.is_published ? "Testimonial taken off the site." : "Testimonial published.",
                      )
                    }
                  >
                    {entry.is_published ? "Unpublish" : "Publish"}
                  </Button>
                  <IconButton
                    icon={Pencil}
                    label={`Edit ${entry.name}`}
                    disabled={busy}
                    onClick={() => setEditing(editing === entry.id ? null : entry.id)}
                  />
                  <IconButton
                    icon={Trash2}
                    label={`Delete ${entry.name}`}
                    tone="danger"
                    disabled={busy}
                    onClick={() => setDeleting(entry)}
                  />
                </div>
              </div>
              {editing === entry.id && (
                <div className="mt-3 rounded-card border border-border bg-canvas p-4">
                  <TestimonialForm
                    idPrefix={`testimonial-${entry.id}`}
                    label={`Edit ${entry.name}`}
                    submitLabel="Save changes"
                    initial={fromEntry(entry)}
                    programs={programs}
                    busy={busy}
                    onInvalid={refuse}
                    onCancel={() => setEditing(null)}
                    onSave={async (input, photo) => {
                      const saved = await run(() => updateTestimonial(entry.id, input, photo), "Testimonial saved.");
                      if (saved) setEditing(null);
                      return saved;
                    }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <h3 className="mb-3 text-base font-semibold text-ink">Add a testimonial</h3>
      <TestimonialForm
        idPrefix="testimonial-new"
        label="Add a testimonial"
        submitLabel="Add testimonial"
        initial={EMPTY}
        programs={programs}
        busy={busy}
        onInvalid={refuse}
        onSave={(input, photo) => run(() => createTestimonial(input, photo), "Testimonial added as a draft.")}
      />

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this testimonial?"
        description={
          deleting &&
          `Delete ${deleting.name}'s testimonial for good? To take it off the site but keep it, unpublish it instead.`
        }
        confirmLabel="Delete testimonial"
        destructive
        busy={busy}
        onConfirm={() => {
          const target = deleting;
          if (!target) return;
          void run(() => deleteTestimonial(target.id), "Testimonial deleted.").finally(() => setDeleting(null));
        }}
        onCancel={() => setDeleting(null)}
      />
    </section>
  );
}
