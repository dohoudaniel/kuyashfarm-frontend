/**
 * Programmes, from the API (AB-2).
 *
 * They used to come from a hardcoded array in `lib/data/academy.ts`, so a
 * programme created in the back office never appeared here. Each card is the
 * shared `ProgramCard`; the filters live on `/academy/programs`.
 */

import { Button, EmptyState, SectionHeader } from "@/components/ui";
import { ProgramCard } from "@/components/academy/ProgramCard";
import type { Program } from "@/lib/api/academy";

export function AcademyPrograms({ programs }: { programs: Program[] }) {
  return (
    <section id="programs" aria-labelledby="programs-heading" className="scroll-mt-24 bg-cream py-section">
      <div className="content-container">
        <SectionHeader
          id="programs-heading"
          eyebrow="What you can study"
          title="Programmes"
          action={
            programs.length > 0 ? (
              <Button href="/academy/programs" variant="secondary">
                All programmes
              </Button>
            ) : undefined
          }
        />
        {programs.length === 0 ? (
          <EmptyState
            className="mt-10"
            title="No programmes are listed right now."
            description="New programmes appear here as soon as the academy publishes them."
          />
        ) : (
          <ul className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {programs.map((program) => (
              <ProgramCard key={program.id} program={program} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
