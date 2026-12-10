/**
 * Our beginning (spec 22, HS-2): DESIGN's story section, the anchor the hero's
 * "Our story" button scrolls to.
 *
 * DESIGN's play button is gone (there is no video), and so is its glass
 * caption: the place and the farm's size sit under the photograph as a plain
 * caption, the size only when it is set.
 */

import { SitePhoto } from "@/components/site-photos/SitePhoto";
import { BrandLeaf, Button, SectionHeader } from "@/components/ui";
import type { FarmFactPhrases } from "@/lib/facts";

import { Reveal } from "./Reveal";

export function OriginStory({ facts }: { facts: FarmFactPhrases }) {
  return (
    <section id="our-beginning" aria-labelledby="beginning-heading" className="scroll-mt-24 bg-white py-section">
      <div className="content-container grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <Reveal>
          <SectionHeader
            id="beginning-heading"
            eyebrow="Our beginning"
            title={
              <>
                Every farm has a beginning.
                <BrandLeaf className="ml-2 inline-block h-6 w-6 align-baseline text-label" />
              </>
            }
          />
          <div className="mt-6 max-w-xl space-y-4 text-base text-body">
            <p>
              Kuyash began with a simple belief that agriculture can do more: feed people, create
              opportunities and strengthen communities.
            </p>
            <p>
              From a small piece of land in Nasarawa State, that belief has grown into an
              integrated farm touching lives and building a better future.
            </p>
          </div>
          <div className="mt-8">
            <Button href="/about" variant="secondary">
              Read our story
            </Button>
          </div>
        </Reveal>

        <Reveal>
          <figure>
            <div className="relative aspect-[4/3] overflow-hidden rounded-card">
              <SitePhoto place="home.origin" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
            </div>
            <figcaption className="mt-3 text-small text-body">
              <span className="font-semibold text-ink">Nasarawa State, Nigeria</span>
              {facts.farmSize && <> · {facts.farmSize.amount} of integrated farmland</>}
            </figcaption>
          </figure>
        </Reveal>
      </div>
    </section>
  );
}
