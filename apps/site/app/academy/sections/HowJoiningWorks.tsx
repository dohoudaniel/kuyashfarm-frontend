/**
 * How joining works (AB-2): the admission steps from `ADMISSION_STEPS`, in
 * plain sentences. It replaces the methodology diagram.
 */

import { SectionHeader } from "@/components/ui";
import { ADMISSION_STEPS } from "@/lib/data/academy";

export function HowJoiningWorks() {
  return (
    <section aria-labelledby="joining-heading" className="bg-white py-section">
      <div className="content-container">
        <SectionHeader id="joining-heading" eyebrow="From application to certificate" title="How joining works" />
        <ol className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {ADMISSION_STEPS.map((step, index) => (
            <li key={step.title} className="rounded-card border border-border bg-white p-6">
              <p className="eyebrow text-label">Step {index + 1}</p>
              <h3 className="mt-2 text-h4 font-semibold text-ink">{step.title}</h3>
              <p className="mt-2 text-base text-body">{step.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
