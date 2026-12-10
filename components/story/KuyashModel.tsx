/**
 * The Kuyash model (spec 22, HS-5): DESIGN's orbit of five parts around the
 * farm, kept as a concept diagram by the owner's choice (10 December 2026).
 *
 * DESIGN drew the labels as SVG text, which shrank to 8 or 9 px, and drew 200
 * lines of its own icons. Here the orbit is a drawing, the labels are HTML on
 * top of it at 12 px or more, the icons are lucide's, and the whole diagram is
 * one image with a sentence for screen readers. Phones get the five as cards.
 */

import Link from "next/link";
import { ArrowRight, Beef, Factory, Fish, Flower2, Sprout, type LucideIcon } from "lucide-react";

import { SectionHeader } from "@/components/ui";

import { Reveal } from "./Reveal";

interface Part {
  label: string;
  detail: string;
  icon: LucideIcon;
  /** Degrees clockwise from three o'clock. */
  angle: number;
}

export const MODEL_PARTS: Part[] = [
  { label: "Crops", detail: "Field crops and production", icon: Sprout, angle: -90 },
  { label: "Livestock", detail: "Cattle, sheep and animal rearing", icon: Beef, angle: -18 },
  { label: "Aquaculture", detail: "Catfish production and fish ponds", icon: Fish, angle: 54 },
  { label: "Processing", detail: "Value addition and food processing", icon: Factory, angle: 126 },
  { label: "Horticulture", detail: "Vegetables, fruits and greenhouse farming", icon: Flower2, angle: 198 },
];

// The drawing's own units; everything else is a percentage of them.
const W = 700;
const H = 560;
const CX = 350;
const CY = 280;
const ORBIT = 185;
const NODE = 30;
const CENTRE = 80;

function point(angle: number): { x: number; y: number } {
  const radians = (angle * Math.PI) / 180;
  return { x: CX + ORBIT * Math.cos(radians), y: CY + ORBIT * Math.sin(radians) };
}

const DESCRIPTION = `The Kuyash model: ${MODEL_PARTS.map((p) => p.label.toLowerCase()).join(", ").replace(/, ([^,]*)$/, " and $1")} around Kuyash Integrated Farm, each feeding the next.`;

export function KuyashModel() {
  return (
    <section aria-labelledby="model-heading" className="bg-white py-section">
      <div className="content-container">
        <Reveal>
          <SectionHeader
            id="model-heading"
            eyebrow="The Kuyash model"
            title="An integrated farming system"
            lead="Our operations work together in a sustainable cycle that improves productivity, protects resources and creates lasting value. Every arm of the farm feeds into the next, reducing waste and maximising output."
            action={
              <Link href="#services" className="inline-flex min-h-11 items-center gap-2 font-semibold text-label underline underline-offset-4">
                See our services
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            }
          />
        </Reveal>

        {/* Phones: the parts as cards. */}
        <ul className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 md:hidden">
          {MODEL_PARTS.map(({ label, detail, icon: Icon }) => (
            <li key={label} className="flex items-center gap-4 rounded-card border border-border bg-cream p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-bg text-label">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <span>
                <span className="block text-base font-semibold text-ink">{label}</span>
                <span className="block text-small text-body">{detail}</span>
              </span>
            </li>
          ))}
        </ul>

        {/* Wider screens: the orbit. */}
        <Reveal className="mx-auto mt-12 hidden max-w-3xl md:block">
          <div role="img" aria-label={DESCRIPTION} className="relative" style={{ aspectRatio: `${W} / ${H}` }}>
            <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden>
              <circle cx={CX} cy={CY} r={ORBIT} fill="none" className="stroke-control" strokeWidth={1.5} strokeDasharray="6 8" />
              {MODEL_PARTS.map(({ label, angle }) => {
                const { x, y } = point(angle);
                return <line key={label} x1={CX} y1={CY} x2={x} y2={y} className="stroke-border" strokeWidth={1.5} />;
              })}
              <circle cx={CX} cy={CY} r={CENTRE} className="fill-action" />
              {MODEL_PARTS.map(({ label, angle }) => {
                const { x, y } = point(angle);
                return <circle key={label} cx={x} cy={y} r={NODE} className="fill-white stroke-action" strokeWidth={2} />;
              })}
            </svg>

            {/* The centre's name. */}
            <span
              aria-hidden
              className="absolute -translate-x-1/2 -translate-y-1/2 text-center font-serif text-base font-bold leading-tight text-white"
              style={{ left: `${(CX / W) * 100}%`, top: `${(CY / H) * 100}%`, width: `${((CENTRE * 1.6) / W) * 100}%` }}
            >
              Kuyash Integrated Farm
            </span>

            {MODEL_PARTS.map(({ label, detail, icon: Icon, angle }) => {
              const { x, y } = point(angle);
              const below = y + NODE + 8;
              return (
                <span key={label} aria-hidden>
                  <Icon
                    className="absolute h-[5%] w-[5%] -translate-x-1/2 -translate-y-1/2 text-label"
                    style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }}
                  />
                  <span
                    // A white backing keeps the orbit and the spokes out of the text.
                    className="absolute w-40 -translate-x-1/2 rounded-input bg-white px-2 py-1 text-center"
                    style={{ left: `${(x / W) * 100}%`, top: `${(below / H) * 100}%` }}
                  >
                    <span className="block text-small font-semibold text-ink">{label}</span>
                    <span className="block text-caption text-body">{detail}</span>
                  </span>
                </span>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
