/**
 * Graduate testimonials, from the back office (BE #91; owner, 16 December
 * 2026), in DESIGN's "Student success" layout.
 *
 * Only what staff publish, with the graduate's consent recorded: the
 * invented testimonials this layout first carried (audit D-01) are gone for
 * good, and `no-invented-proof.test.ts` keeps this file a reader of the API.
 * No stars: the API has no ratings. Renders nothing when the list is empty.
 */

import Image from "next/image";

import { SectionHeader } from "@kuyash/ui";
import type { Testimonial } from "@kuyash/api/academy";
import { initials } from "@kuyash/ui/utils";

function byline(entry: Testimonial): string {
  return [entry.role, entry.location].filter(Boolean).join(", ");
}

export function AcademyTestimonials({ testimonials }: { testimonials: Testimonial[] }) {
  if (testimonials.length === 0) return null;

  return (
    <section aria-labelledby="testimonials-heading" className="bg-cream py-section">
      <div className="content-container">
        <SectionHeader
          id="testimonials-heading"
          align="center"
          eyebrow="Student success"
          title={
            <>
              Farmers who transformed{" "}
              <span className="block text-primary">their practice and income.</span>
            </>
          }
        />
        <ul className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {testimonials.map((entry) => (
            <li key={entry.id}>
              <figure className="flex h-full flex-col rounded-card bg-white p-8 shadow-card">
                <blockquote className="flex-1 font-serif text-lead leading-relaxed text-ink">
                  <p>&ldquo;{entry.quote}&rdquo;</p>
                </blockquote>

                {(entry.result || entry.program_title) && (
                  <p className="mt-6 flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-input bg-brand-bg px-4 py-3">
                    {entry.result && <span className="text-small font-semibold text-label">{entry.result}</span>}
                    {entry.program_title && (
                      <span className="text-caption text-body">{entry.program_title}</span>
                    )}
                  </p>
                )}

                <figcaption className="mt-6 flex items-center gap-3 border-t border-border pt-5">
                  <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-pill bg-tone-neutral-bg font-serif text-base font-bold text-ink">
                    {entry.photo ? (
                      <Image src={entry.photo} alt={`Portrait of ${entry.name}`} fill sizes="44px" className="object-cover" />
                    ) : (
                      <span aria-hidden>{initials(entry.name)}</span>
                    )}
                  </span>
                  <span>
                    <span className="block text-small font-semibold text-ink">{entry.name}</span>
                    {byline(entry) && <span className="block text-caption text-body">{byline(entry)}</span>}
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
