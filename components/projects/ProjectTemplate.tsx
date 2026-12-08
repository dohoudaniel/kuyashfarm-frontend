/**
 * One template for every project page (SP-6, spec 12; audit §6.2).
 *
 * Blocks, in order: hero (photo with a bottom scrim, status pill, target,
 * h1, one sentence) → breadcrumb → the record's stats, if any → what it is
 * (and what it will make, from the record) → the plan → why it matters →
 * questions → "Talk to us about this project".
 *
 * A project that is not open is a plan: no product links and no customer
 * claims. "Visit the shop" appears only once the status is Open.
 *
 * Used by `app/projects/[slug]/page.tsx` and by the back office's preview,
 * so it takes its data as props and reads no server-only module.
 */

import { Breadcrumb, StatusPill } from "@/components/ui";

import type { ProjectView } from "./content";
import { ProjectContact } from "./ProjectContact";
import { ProjectFaq } from "./ProjectFaq";
import { ProjectPhoto } from "./ProjectPhoto";

const H2 = "font-serif text-h3 font-bold text-ink md:text-h2";

export function ProjectTemplate({ view }: { view: ProjectView }) {
  const open = view.status === "OPEN";

  return (
    <main className="bg-cream">
      {/* Hero: a dark full-bleed photo, so the header may sit transparent over it. */}
      <section className="relative isolate flex min-h-[70vh] items-end overflow-hidden bg-dark2">
        <ProjectPhoto
          place={view.heroPlace}
          override={view.heroImage}
          decorative
          priority
          sizes="100vw"
          className="-z-20 object-cover"
        />
        {/* A top shade keeps the transparent header readable over a pale photo (D-03), as on the service pages. */}
        <div
          aria-hidden
          data-hero-shade="top"
          className="absolute inset-x-0 top-0 -z-10 h-40 bg-linear-to-b from-dark/70 to-transparent"
        />
        <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-ink/85 via-ink/50 to-ink/20" />
        <div className="content-container pb-section-sm pt-32 md:pb-section">
          {(view.status || view.target) && (
            <div className="mb-4 flex flex-wrap items-center gap-3">
              {view.status && <StatusPill kind="project" status={view.status} />}
              {view.target && <span className="text-small font-medium text-white">Target: {view.target}</span>}
            </div>
          )}
          <h1 className="max-w-3xl font-serif text-h2 font-bold text-white md:text-h1">{view.title}</h1>
          {view.summary && <p className="mt-4 max-w-2xl text-lead text-on-dark-body">{view.summary}</p>}
        </div>
      </section>

      <div className="content-container pt-4">
        <Breadcrumb items={[{ label: "What we are building", href: "/projects" }, { label: view.title }]} />
      </div>

      {view.stats.length > 0 && (
        <section aria-label="In figures" className="content-container pt-section-sm">
          <dl className="grid grid-cols-2 gap-6 rounded-card border border-border bg-white p-6 md:grid-cols-4">
            {view.stats.map((stat, index) => (
              <div key={`${stat.label}-${index}`} className="flex flex-col-reverse gap-1">
                <dt className="text-small text-body">{stat.label}</dt>
                <dd className="font-serif text-h3 font-bold text-ink">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {view.whatItIs.length > 0 && (
        <section aria-labelledby="project-what" className="content-container pt-section">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <h2 id="project-what" className={H2}>
                What it is
              </h2>
              <div className="mt-6 space-y-4 text-base text-body">
                {view.whatItIs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </div>
            {view.whatItIsPlace && (
              <div className="relative aspect-4/3 overflow-hidden rounded-card bg-tone-neutral-bg">
                <ProjectPhoto place={view.whatItIsPlace} sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
              </div>
            )}
          </div>
        </section>
      )}

      {view.items.length > 0 && (
        <section aria-labelledby="project-items" className="content-container pt-section">
          <h2 id="project-items" className={H2}>
            {open ? "What it makes" : "What it will make"}
          </h2>
          <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {view.items.map((item, index) => (
              <li key={`${item.name}-${index}`} className="overflow-hidden rounded-card border border-border bg-white">
                {item.image && (
                  <div className="relative aspect-4/3 bg-tone-neutral-bg">
                    <ProjectPhoto override={item.image} sizes="(max-width: 640px) 100vw, 33vw" className="object-cover" />
                  </div>
                )}
                <div className="p-5">
                  <h3 className="text-h4 font-semibold text-ink">{item.name}</h3>
                  {item.text && <p className="mt-2 text-small text-body">{item.text}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {view.steps.length > 0 && (
        <section aria-labelledby="project-plan" className="content-container pt-section">
          <h2 id="project-plan" className={H2}>
            The plan
          </h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {view.steps.map((step, index) => (
              <li key={`${step.title}-${index}`} className="rounded-card border border-border bg-white p-6">
                <p className="eyebrow text-label">Step {index + 1}</p>
                <h3 className="mt-2 text-h4 font-semibold text-ink">{step.title}</h3>
                <p className="mt-2 text-base text-body">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {view.whyItMatters.length > 0 && (
        <section aria-labelledby="project-why" className="content-container pt-section">
          <h2 id="project-why" className={H2}>
            Why it matters
          </h2>
          <ul className="mt-6 max-w-3xl list-disc space-y-3 pl-5 text-base text-body marker:text-label">
            {view.whyItMatters.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </section>
      )}

      {view.faqs.length > 0 && (
        <section aria-labelledby="project-faq" className="content-container pt-section">
          <h2 id="project-faq" className={H2}>
            Questions
          </h2>
          <div className="mt-8 max-w-3xl">
            <ProjectFaq faqs={view.faqs} />
          </div>
        </section>
      )}

      <div className="pt-section">
        <ProjectContact open={open} />
      </div>
    </main>
  );
}
