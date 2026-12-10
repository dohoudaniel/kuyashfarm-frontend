/**
 * Our impact (spec 22, HS-8): the farm by the numbers.
 *
 * DESIGN typed 56, 25, 65+, 13 and 6 (against seven divisions elsewhere). The
 * first four are the figures staff set under Admin › Settings; the divisions
 * are counted from the division list. A figure that is not set is left out,
 * and with none set the section is not shown.
 */

import { Button, SectionHeader } from "@/components/ui";
import type { FarmFactPhrases } from "@/lib/facts";

import { Reveal } from "./Reveal";

export interface ImpactFigure {
  value: string;
  unit: string;
  label: string;
}

export function impactFigures(facts: FarmFactPhrases, divisions: number): ImpactFigure[] {
  const figures: (ImpactFigure | null)[] = [
    facts.farmSize && { value: facts.farmSize.value, unit: facts.farmSize.unit, label: "Farm site" },
    facts.areaInUse && { value: facts.areaInUse.value, unit: facts.areaInUse.unit, label: "Currently operational" },
    facts.teamSize && { value: facts.teamSize.value, unit: facts.teamSize.unit, label: "On our team" },
    facts.screenHouses && { value: facts.screenHouses.value, unit: facts.screenHouses.unit, label: "Greenhouse units" },
    divisions > 0 ? { value: String(divisions), unit: divisions === 1 ? "division" : "divisions", label: "Integrated operations" } : null,
  ];
  return figures.filter((figure): figure is ImpactFigure => Boolean(figure));
}

export function OurImpact({ facts, divisions }: { facts: FarmFactPhrases; divisions: number }) {
  const figures = impactFigures(facts, divisions);
  if (figures.length === 0) return null;

  return (
    <section aria-labelledby="impact-heading" className="bg-cream py-section">
      <div className="content-container">
        <Reveal>
          <SectionHeader
            id="impact-heading"
            eyebrow="Our impact"
            title="The farm, by the numbers."
            action={
              <Button href="/about" variant="secondary">
                Learn about us
              </Button>
            }
          />
        </Reveal>
        <dl className="mt-12 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-5">
          {figures.map(({ value, unit, label }) => (
            <div key={label} className="flex flex-col">
              <span aria-hidden className="mb-4 h-0.5 w-8 bg-brand" />
              <dt className="order-2 mt-1 text-small text-body">
                <span className="block font-semibold text-ink first-letter:uppercase">{unit}</span>
                {label}
              </dt>
              <dd className="order-1 font-serif text-h2 font-bold text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
