"use client";

/**
 * Programmes: the courses of study that dated classes belong to.
 *
 * `staff/academy/programs/` had no screen (A1 section 8). The public
 * programme list reads this table, so without one nobody could add a
 * programme, retire one, or correct its price.
 *
 * Hiding is the normal way to retire a programme. Deleting is refused while
 * classes belong to it, and the refusal says so; it is shown as-is.
 */

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import {
  createProgram,
  deleteProgram,
  updateProgram,
  type ProgramInput,
  type StaffProgram,
} from "@kuyash/api/admin";
import { Button, buttonClasses } from "@kuyash/ui/Button";
import { IconButton } from "@kuyash/ui/IconButton";
import { ConfirmDialog } from "@kuyash/ui/ConfirmDialog";
import { Field, Textarea } from "@kuyash/ui/Field";
import { FormField } from "@kuyash/ui/FormField";
import { FormSelect } from "@kuyash/ui/FormSelect";
import { StatusPill } from "@kuyash/ui/StatusPill";
import { publishedStatus } from "@kuyash/ui/status";
import { PriceComesLater, SetPriceForm, priceText, useSetsPrices } from "./Pricing";

const LEVELS = [
  { value: "ALL_LEVELS", label: "All levels" },
  { value: "BEGINNER", label: "Beginner" },
  { value: "INTERMEDIATE", label: "Intermediate" },
  { value: "ADVANCED", label: "Advanced" },
];

const EMPTY = {
  title: "",
  description: "",
  duration: "",
  level: "ALL_LEVELS",
  price: "",
  certification: "",
  outcomes: "",
  category: "",
};

interface Props {
  programs: StaffProgram[];
  busy: boolean;
  run: (action: () => Promise<unknown>, success: string) => Promise<unknown>;
}

export function ManagePrograms({ programs, busy, run }: Props) {
  const setsPrices = useSetsPrices();
  const [form, setForm] = useState(EMPTY);
  /** The programme whose price form is open. */
  const [pricing, setPricing] = useState<string | null>(null);
  /** The programme the delete dialog is asking about. */
  const [deleting, setDeleting] = useState<StaffProgram | null>(null);

  function add() {
    const input: ProgramInput = {
      title: form.title.trim(),
      description: form.description.trim(),
      duration: form.duration.trim(),
      level: form.level as StaffProgram["level"],
      ...(setsPrices && { price: form.price.trim() || "0" }),
      certification: form.certification.trim(),
      // One per line in the box; a list on the server.
      outcomes: form.outcomes.split("\n").map((line) => line.trim()).filter(Boolean),
      category: form.category.trim(),
    };
    void run(async () => {
      await createProgram(input);
      setForm(EMPTY);
    }, setsPrices ? "Programme added." : "Programme saved. It stays hidden until an administrator sets the price.");
  }

  return (
    <section aria-labelledby="programmes-heading" className="rounded-card bg-white p-6 shadow-card">
      <h2 id="programmes-heading" className="mb-1 text-lead font-semibold text-ink">Programmes</h2>
      <p className="mb-4 text-small text-body">
        Courses of study, listed on the academy pages. Classes belong to one. Hide a programme to
        retire it.
      </p>

      {programs.length === 0 ? (
        <p className="mb-6 text-small text-body">No programmes yet.</p>
      ) : (
        <ul className="mb-6 divide-y divide-border">
          {programs.map((program) => (
            <li key={program.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
                  {program.title}
                  <StatusPill
                    kind="published"
                    status={publishedStatus(program.is_active)}
                    label={program.is_active ? undefined : "Hidden"}
                  />
                </p>
                <p className="text-caption text-body">
                  {[program.duration, priceText(program), program.category].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="flex gap-2">
                {program.price_pending && setsPrices && (
                  <button type="button"
                    aria-label={`Set the price of ${program.title}`}
                    aria-expanded={pricing === program.slug}
                    onClick={() => setPricing(program.slug)}
                    className={buttonClasses({ variant: "secondary", size: "sm" })}
                  >
                    Set the price
                  </button>
                )}
                {!program.price_pending && (
                  <Button variant="secondary" size="sm" disabled={busy}
                    aria-label={`${program.is_active ? "Hide" : "Publish"} ${program.title}`}
                    onClick={() =>
                      void run(
                        () => updateProgram(program.slug, { is_active: !program.is_active }),
                        program.is_active ? "Programme hidden from the site." : "Programme published.",
                      )
                    }>
                    {program.is_active ? "Hide" : "Publish"}
                  </Button>
                )}
                <IconButton
                  icon={Trash2}
                  label={`Delete ${program.title}`}
                  tone="danger"
                  disabled={busy}
                  onClick={() => setDeleting(program)}
                />
              </div>
              {pricing === program.slug && (
                <SetPriceForm
                  title={program.title}
                  busy={busy}
                  onClose={() => setPricing(null)}
                  onSave={(price) =>
                    void run(
                      () => updateProgram(program.slug, { price }),
                      `The price of ${program.title} is set. You can publish it now.`,
                    ).then((saved) => saved && setPricing(null))
                  }
                />
              )}
            </li>
          ))}
        </ul>
      )}

      <h3 className="mb-3 text-base font-semibold text-ink">Add a programme</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Programme title" name="program_title" value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })} required
          placeholder="e.g. Poultry production" />
        <FormField label="Duration" name="program_duration" value={form.duration}
          onChange={(e) => setForm({ ...form, duration: e.target.value })}
          placeholder="e.g. 3 months" />
        <FormSelect label="Level" name="program_level" value={form.level}
          onChange={(e) => setForm({ ...form, level: e.target.value })} options={LEVELS} />
        {setsPrices ? (
          <FormField label="Price (₦)" name="program_price" value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
            placeholder="e.g. 100000.00" />
        ) : (
          <PriceComesLater />
        )}
        <FormField label="Category" name="program_category" value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value })}
          placeholder="e.g. Livestock" />
        <FormField label="Certification" name="program_certification" value={form.certification}
          onChange={(e) => setForm({ ...form, certification: e.target.value })}
          placeholder="e.g. Certificate of completion" />
        <Field label="Description" id="program_description" className="sm:col-span-2">
          <Textarea rows={3} value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <Field label="Outcomes (one per line)" id="program_outcomes" className="sm:col-span-2">
          <Textarea rows={3} value={form.outcomes}
            onChange={(e) => setForm({ ...form, outcomes: e.target.value })}
            placeholder={"e.g. Set up a brooder\nPlan a vaccination schedule"} />
        </Field>
      </div>
      <Button size="sm" className="mt-4" disabled={busy || form.title.trim().length < 2} onClick={add}>
        <Plus className="h-4 w-4" aria-hidden /> Add programme
      </Button>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this programme?"
        description={
          deleting &&
          `Delete ${deleting.title}? A programme that still has classes cannot be deleted; hide it instead.`
        }
        confirmLabel="Delete programme"
        destructive
        busy={busy}
        onConfirm={() => {
          const target = deleting;
          if (!target) return;
          void run(() => deleteProgram(target.slug), "Programme deleted.").finally(() => setDeleting(null));
        }}
        onCancel={() => setDeleting(null)}
      />
    </section>
  );
}
