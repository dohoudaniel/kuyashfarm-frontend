/**
 * How joining works (AB-2): the admission steps from `ADMISSION_STEPS`, in
 * plain sentences. It replaces the methodology diagram.
 *
 * DESIGN's "The Journey" look (owner, 17 December 2026): a dark band with a
 * two-line heading and numbered step cards. The steps and their wording stay
 * ours; DESIGN's extra promises (its call to action and review time) are not
 * copied.
 */

import { SectionHeader } from "@kuyash/ui";
import { ADMISSION_STEPS } from "@/lib/data/academy";

export function HowJoiningWorks() {
  return (
    <section aria-labelledby="joining-heading" className="bg-primary-dark py-section">
      <div className="content-container">
        <SectionHeader
          id="joining-heading"
          onDark
          align="center"
          eyebrow="How joining works"
          title={
            <>
              From application{" "}
              <span className="block text-on-dark-label">to certificate.</span>
            </>
          }
          lead={`${ADMISSION_STEPS.length} steps, from the form you fill in to the certificate you leave with.`}
        />
        <ol className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {ADMISSION_STEPS.map((step) => (
            <li key={step.step} className="rounded-card border border-white/10 bg-white/5 p-6">
              <span
                aria-hidden
                className="flex h-10 w-10 items-center justify-center rounded-icon border border-white/20 bg-white/10 text-small font-semibold text-on-dark-label tabular-nums"
              >
                {step.step}
              </span>
              {/* The number is decoration: the ordered list already gives screen readers the position. */}
              <h3 className="mt-4 text-lead font-semibold text-white">{step.title}</h3>
              <p className="mt-2 text-base text-on-dark-body">{step.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
