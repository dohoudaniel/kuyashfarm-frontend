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
} from "@/lib/api/admin";
import { FormField } from "@/components/ui/FormField";
import { FormSelect } from "@/components/ui/FormSelect";
import { formatPrice } from "@/lib/utils";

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
  const [form, setForm] = useState(EMPTY);

  function add() {
    const input: ProgramInput = {
      title: form.title.trim(),
      description: form.description.trim(),
      duration: form.duration.trim(),
      level: form.level as StaffProgram["level"],
      price: form.price.trim() || "0",
      certification: form.certification.trim(),
      // One per line in the box; a list on the server.
      outcomes: form.outcomes.split("\n").map((line) => line.trim()).filter(Boolean),
      category: form.category.trim(),
    };
    void run(async () => {
      await createProgram(input);
      setForm(EMPTY);
    }, "Programme added.");
  }

  return (
    <section aria-labelledby="programmes-heading" className="rounded-2xl bg-white p-6 shadow-sm">
      <h2 id="programmes-heading" className="mb-1 font-semibold text-gray-900">Programmes</h2>
      <p className="mb-4 text-sm text-gray-600">
        Courses of study, listed on the academy pages. Classes belong to one. Hide a programme to
        retire it.
      </p>

      {programs.length === 0 ? (
        <p className="mb-6 text-sm text-gray-600">No programmes yet.</p>
      ) : (
        <ul className="mb-6 divide-y divide-gray-100">
          {programs.map((program) => (
            <li key={program.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-medium text-gray-900">
                  {program.title}
                  {!program.is_active && (
                    <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">hidden</span>
                  )}
                </p>
                <p className="text-xs text-gray-500">
                  {[program.duration, formatPrice(program.price), program.category].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" disabled={busy}
                  aria-label={`${program.is_active ? "Hide" : "Publish"} ${program.title}`}
                  onClick={() =>
                    void run(
                      () => updateProgram(program.slug, { is_active: !program.is_active }),
                      program.is_active ? "Programme hidden from the site." : "Programme published.",
                    )
                  }
                  className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs hover:bg-gray-50">
                  {program.is_active ? "Hide" : "Publish"}
                </button>
                <button type="button" disabled={busy}
                  aria-label={`Delete ${program.title}`}
                  onClick={() => {
                    if (!confirm(`Delete ${program.title}?`)) return;
                    void run(() => deleteProgram(program.slug), "Programme deleted.");
                  }}
                  className="rounded-lg border border-red-300 px-3 py-1.5 text-xs text-red-700 hover:bg-red-50">
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h3 className="mb-3 text-sm font-semibold text-gray-900">Add a programme</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Programme title" name="program_title" value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })} required
          placeholder="e.g. Poultry Production" />
        <FormField label="Duration" name="program_duration" value={form.duration}
          onChange={(e) => setForm({ ...form, duration: e.target.value })}
          placeholder="e.g. 3 months" />
        <FormSelect label="Level" name="program_level" value={form.level}
          onChange={(e) => setForm({ ...form, level: e.target.value })} options={LEVELS} />
        <FormField label="Price (₦)" name="program_price" value={form.price}
          onChange={(e) => setForm({ ...form, price: e.target.value })}
          placeholder="e.g. 100000.00" />
        <FormField label="Category" name="program_category" value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value })}
          placeholder="e.g. Livestock" />
        <FormField label="Certification" name="program_certification" value={form.certification}
          onChange={(e) => setForm({ ...form, certification: e.target.value })}
          placeholder="e.g. Certificate of Completion" />
        <div className="sm:col-span-2">
          <label htmlFor="program_description" className="mb-2 block text-sm font-medium text-gray-700">Description</label>
          <textarea id="program_description" rows={3} value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-transparent focus:ring-2 focus:ring-green-500" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="program_outcomes" className="mb-2 block text-sm font-medium text-gray-700">
            Outcomes (one per line)
          </label>
          <textarea id="program_outcomes" rows={3} value={form.outcomes}
            onChange={(e) => setForm({ ...form, outcomes: e.target.value })}
            placeholder={"e.g. Set up a brooder\nPlan a vaccination schedule"}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-transparent focus:ring-2 focus:ring-green-500" />
        </div>
      </div>
      <button type="button" disabled={busy || form.title.trim().length < 2} onClick={add}
        className="mt-4 flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-secondary disabled:opacity-60">
        <Plus className="h-4 w-4" aria-hidden /> Add programme
      </button>
    </section>
  );
}
