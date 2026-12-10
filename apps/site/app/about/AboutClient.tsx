/**
 * The about page's body (AB-7, D-27), rebuilt and trimmed. Blocks, in order:
 *
 * 1. hero: the light cream split, kept because it is light (the header stays
 *    solid over it; `/about` is not in `opensOnDarkHero`), with the `h1` and
 *    one sentence. The pull-stat row is gone;
 * 2. our story: short, naming the farm through the farm facts;
 * 3. what we do: links to "What we grow" and "What we are building";
 * 4. how we work: three plain steps;
 * 5. visit and contact: the home page's block (HN-7).
 *
 * Purpose, commitments, impact and the partner call to action are gone.
 * No longer a Client Component (the motion went with the old layout); the
 * name stays because the guards and tests address this file.
 */

import { ArrowRight } from "lucide-react";

import { VisitAndContact } from "@/components/home/VisitAndContact";
import { SitePhoto } from "@kuyash/site-kit/site-photos/SitePhoto";
import { Button, SectionHeader } from "@kuyash/ui";
import type { StoreConfig } from "@kuyash/api/types";
import { farmFacts, sizedFarm } from "@/lib/facts";

const STEPS = [
  { title: "Grow", text: "We grow crops and raise livestock, poultry and fish on our own land." },
  { title: "Process", text: "We turn part of the harvest into products such as palm oil." },
  { title: "Sell", text: "We sell what we grow from the farm, online and in bulk, and deliver orders." },
];

export function AboutClient({ config }: { config: StoreConfig | null }) {
  // "56-hectare working farm", or "working farm" without the fact (HN-5).
  const farm = sizedFarm(farmFacts(config), "working farm");

  return (
    <main className="min-h-screen bg-cream">
      {/* 1. Hero: cream text panel and a photograph. */}
      <section className="bg-cream">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.1fr]">
          <div className="flex flex-col justify-center px-6 pb-16 pt-28 sm:px-10 lg:px-16 lg:py-36">
            <p className="eyebrow mb-4 text-label">About us</p>
            <h1 className="font-serif text-h2 font-bold text-ink md:text-h1">
              A working farm in Nasarawa State
            </h1>
            <p className="mt-6 max-w-md text-lead text-body">
              We grow food in Uke Karu, sell it to households and businesses, and teach others to
              farm.
            </p>
          </div>
          <div className="relative min-h-[320px] overflow-hidden lg:min-h-[560px]">
            <SitePhoto
              place="about.hero"
              fill
              priority
              className="object-cover object-center"
              sizes="(max-width:1024px) 100vw, 55vw"
            />
          </div>
        </div>
      </section>

      {/* 2. Our story. */}
      <section aria-labelledby="story-heading" className="bg-white py-section">
        <div className="content-container grid grid-cols-1 items-center gap-12 lg:grid-cols-2">
          <div>
            <SectionHeader id="story-heading" title="Our story" />
            <div className="mt-6 space-y-4 text-base text-body">
              <p>
                We are Kuyash Integrated Farm, and we grow food on our {farm} in Uke Karu, Nasarawa
                State. We started from a simple belief: that farming done well can change lives.
              </p>
              <p>
                Today we grow crops, raise livestock, poultry and fish, and press palm oil. The
                Kuyash Academy teaches farming on the same land.
              </p>
            </div>
          </div>
          <div className="relative aspect-4/3 overflow-hidden rounded-card">
            <SitePhoto
              place="about.story"
              fill
              className="object-cover"
              sizes="(max-width:1024px) 100vw, 50vw"
            />
          </div>
        </div>
      </section>

      {/* 3. What we do. */}
      <section aria-labelledby="what-heading" className="bg-cream py-section">
        <div className="content-container grid grid-cols-1 items-center gap-12 lg:grid-cols-2">
          <div className="relative order-last aspect-4/3 overflow-hidden rounded-card lg:order-first">
            <SitePhoto
              place="about.what-we-do"
              fill
              className="object-cover"
              sizes="(max-width:1024px) 100vw, 50vw"
            />
          </div>
          <div>
            <SectionHeader
              id="what-heading"
              title="What we do"
              lead="We farm, and we are building places to process what we farm."
            />
            <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2">
              <div>
                <h3 className="font-serif text-h4 font-bold text-ink">What we grow</h3>
                <p className="mt-2 text-base text-body">Crops, livestock, poultry, fish and palm oil.</p>
                <Button href="/#services" variant="secondary" className="mt-4">
                  See what we grow <ArrowRight className="h-4 w-4" aria-hidden />
                </Button>
              </div>
              <div>
                <h3 className="font-serif text-h4 font-bold text-ink">What we are building</h3>
                <p className="mt-2 text-base text-body">The projects we are planning and where each stands.</p>
                <Button href="/projects" variant="secondary" className="mt-4">
                  See what we are building <ArrowRight className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. How we work. */}
      <section aria-labelledby="how-heading" className="bg-white py-section">
        <div className="content-container">
          <SectionHeader id="how-heading" title="How we work" />
          <ol className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
            {STEPS.map((step) => (
              <li key={step.title} className="border-t-2 border-brand pt-4">
                <h3 className="font-serif text-h4 font-bold text-ink">{step.title}</h3>
                <p className="mt-1 text-base text-body">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 5. Visit and contact. */}
      <VisitAndContact config={config} />
    </main>
  );
}
