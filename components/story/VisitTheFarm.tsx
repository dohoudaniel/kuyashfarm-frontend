/**
 * Come see what we are growing (spec 22, HS-9): DESIGN's closing photo band.
 *
 * DESIGN repeated the heading as an eyebrow and ended on a large faded
 * "KUYASH" wordmark; both are gone. The photograph is decorative, under a
 * shade deep enough for white text on any part of it.
 */

import { SitePhoto } from "@/components/site-photos/SitePhoto";
import { BrandLeaf, Button } from "@/components/ui";

import { Reveal } from "./Reveal";

export function VisitTheFarm() {
  return (
    <section aria-labelledby="visit-heading" className="relative isolate overflow-hidden bg-dark py-section">
      <SitePhoto place="home.visit" decorative fill sizes="100vw" className="-z-20 object-cover" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-dark/80" />
      <div className="content-container">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 id="visit-heading" className="font-serif text-h3 font-bold text-white md:text-h2">
            Come see what we are growing.
            <BrandLeaf className="ml-2 inline-block h-6 w-6 align-baseline text-on-dark-label" />
          </h2>
          <p className="mt-4 text-lead text-white">
            We would love to welcome you to our farm, share our story and explore how we can grow together.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Button href="/contact" size="lg" onDark>
              Visit the farm
            </Button>
            <Button href="/become-distributor" variant="secondary" size="lg" onDark>
              Partner with us
            </Button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
