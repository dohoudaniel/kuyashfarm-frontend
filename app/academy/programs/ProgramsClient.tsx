"use client";

/**
 * The programme grid with its two filters, category and level (AB-3).
 *
 * **The programmes come from the API** (`fetchProgramsPublic()`, read by
 * `page.tsx`). This page used to render its own hardcoded catalogue, with
 * ratings, enrolment counts and "Most Popular" badges staff could not change,
 * while the API held a different set (audit F3). Filter options are built
 * from the data, so a programme in a new category or level is reachable.
 */

import { useMemo, useState } from "react";
import { SearchX } from "lucide-react";

import { EmptyState, Field, Select } from "@/components/ui";
import { ProgramCard } from "@/components/academy/ProgramCard";
import { levelText } from "@/components/academy/format";
import type { Program } from "@/lib/api/academy";

const ANY = "";

/** The distinct, non-empty values of one field, in a stable order. */
function distinct(programs: Program[], pick: (p: Program) => string): string[] {
  return Array.from(new Set(programs.map(pick).filter(Boolean))).sort();
}

export function ProgramsClient({ programs }: { programs: Program[] }) {
  const [category, setCategory] = useState(ANY);
  const [level, setLevel] = useState(ANY);

  const categories = useMemo(() => distinct(programs, (p) => p.category), [programs]);
  const levels = useMemo(() => distinct(programs, (p) => p.level), [programs]);

  const filtered = programs.filter(
    (p) => (category === ANY || p.category === category) && (level === ANY || p.level === level),
  );

  return (
    <>
      <div className="mt-8 flex flex-col gap-4 sm:flex-row">
        <Field label="Category" className="sm:w-64">
          <Select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            options={[{ value: ANY, label: "All categories" }, ...categories.map((c) => ({ value: c, label: c }))]}
          />
        </Field>
        <Field label="Level" className="sm:w-64">
          <Select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            options={[{ value: ANY, label: "All levels" }, ...levels.map((l) => ({ value: l, label: levelText(l) }))]}
          />
        </Field>
      </div>

      <p className="mt-6 text-small text-body" aria-live="polite">
        {filtered.length} {filtered.length === 1 ? "programme" : "programmes"}
      </p>

      {filtered.length === 0 ? (
        <EmptyState
          className="mt-6"
          icon={SearchX}
          title="No programmes match these filters."
          action={{
            label: "Clear filters",
            onClick: () => {
              setCategory(ANY);
              setLevel(ANY);
            },
          }}
        />
      ) : (
        <ul className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((program) => (
            <ProgramCard key={program.id} program={program} headingLevel="h2" />
          ))}
        </ul>
      )}
    </>
  );
}
