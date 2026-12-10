/**
 * Our people (spec 22, HS-6): DESIGN's words and its three-photo collage.
 *
 * DESIGN typed "65+ dedicated people"; the number is the team size staff set
 * under Admin › Settings, and the sentence reads "our team" without it.
 */

import { SitePhoto } from "@/components/site-photos/SitePhoto";
import { BrandLeaf, Button, SectionHeader } from "@/components/ui";
import type { FarmFactPhrases } from "@/lib/facts";

import { Reveal } from "./Reveal";

export function peopleSentence(facts: FarmFactPhrases): string {
  const who = facts.teamSize ? `${facts.teamSize.value} dedicated people show` : "our team shows";
  return `From field managers and agronomists to processors and drivers, ${who} up for the land, and for each other.`;
}

export function OurPeople({ facts }: { facts: FarmFactPhrases }) {
  return (
    <section aria-labelledby="people-heading" className="bg-cream py-section">
      <div className="content-container grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <Reveal className="lg:order-2">
          <SectionHeader
            id="people-heading"
            eyebrow="Our people"
            title={
              <>
                The people behind our harvest.
                <BrandLeaf className="ml-2 inline-block h-6 w-6 align-baseline text-label" />
              </>
            }
          />
          <div className="mt-6 max-w-xl space-y-4 text-base text-body">
            <p>
              A farm is only as strong as the people who care for it. Our team works with passion,
              knowledge and commitment every single day.
            </p>
            <p>{peopleSentence(facts)}</p>
          </div>
          <div className="mt-8">
            <Button href="/about" variant="secondary">
              Meet our team
            </Button>
          </div>
        </Reveal>

        <Reveal className="lg:order-1">
          <div className="grid grid-cols-2 gap-4">
            <div className="relative col-span-2 aspect-[16/9] overflow-hidden rounded-card">
              <SitePhoto place="home.people.1" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
            </div>
            <div className="relative aspect-square overflow-hidden rounded-card">
              <SitePhoto place="home.people.2" fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />
            </div>
            <div className="relative aspect-square overflow-hidden rounded-card">
              <SitePhoto place="home.people.3" fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
