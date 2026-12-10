/**
 * Instructors, from the back office (AB-2).
 *
 * This section rendered a hardcoded array until Phase 6, so an instructor
 * added by staff appeared nowhere. It renders nothing when the list is empty:
 * a heading over no faces reads as broken.
 */

import Image from "next/image";

import { SectionHeader } from "@kuyash/ui";
import type { Instructor } from "@kuyash/api/academy";
import { initials } from "@kuyash/ui/utils";

export function AcademyInstructors({ instructors }: { instructors: Instructor[] }) {
  if (instructors.length === 0) return null;

  return (
    <section aria-labelledby="instructors-heading" className="bg-cream py-section">
      <div className="content-container">
        <SectionHeader id="instructors-heading" eyebrow="Who teaches" title="Instructors" />
        <ul className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {instructors.map((inst) => (
            <li key={inst.id} className="rounded-card border border-border bg-white p-6">
              <div className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-pill bg-tone-neutral-bg font-serif text-h4 font-bold text-ink">
                {inst.photo ? (
                  <Image src={inst.photo} alt={`Portrait of ${inst.name}`} fill sizes="64px" className="object-cover" />
                ) : (
                  <span aria-hidden>{initials(inst.name)}</span>
                )}
              </div>
              <h3 className="mt-4 text-h4 font-semibold text-ink">{inst.name}</h3>
              {inst.title && <p className="mt-1 text-small font-medium text-label">{inst.title}</p>}
              {inst.bio && <p className="mt-3 line-clamp-4 text-small text-body">{inst.bio}</p>}
              {inst.specialties.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {inst.specialties.map((specialty) => (
                    <li key={specialty} className="rounded-pill bg-tone-neutral-bg px-3 py-1 text-caption text-tone-neutral">
                      {specialty}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
