"use client";

/**
 * Academy hero (AB-2): the photograph with a scrim, the `h1`, one sentence,
 * and the two ways in, "See programmes" and "Upcoming classes".
 *
 * It stays a dark full-bleed photo, so the header may sit transparent over it
 * (`opensOnDarkHero` in the Navbar lists `/academy`). The farm is named
 * through the farm facts (HN-5): with a size set it reads "our 56-hectare
 * working farm", without one "our working farm", never a typed number.
 */

import { Button } from "@kuyash/ui";
import { SitePhoto } from "@kuyash/site-kit/site-photos/SitePhoto";
import { useStoreConfig } from "@kuyash/site-kit/contact/StoreConfigContext";
import { farmFacts, sizedFarm } from "@/lib/facts";

export function AcademyHero() {
  const farm = sizedFarm(farmFacts(useStoreConfig()), "working farm");

  return (
    <section className="relative isolate flex min-h-[70vh] items-end overflow-hidden bg-dark2">
      {/* Behind the text, which says everything the photo would. */}
      <SitePhoto place="academy.hero" fill priority decorative sizes="100vw" className="-z-20 object-cover" />
      {/* A top shade keeps the transparent header readable (D-03). */}
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-40 bg-linear-to-b from-dark/70 to-transparent" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-ink/90 via-ink/80 to-ink/55" />
      <div className="content-container pb-section-sm pt-32 md:pb-section">
        <p className="eyebrow mb-4 text-on-dark-label">Kuyash Farm Academy</p>
        <h1 className="max-w-3xl font-serif text-h2 font-bold text-white md:text-h1">
          Learn farming where the farming happens
        </h1>
        <p className="mt-4 max-w-2xl text-lead text-on-dark-body">
          Practical courses on our {farm} in Uke Karu, Nasarawa State, from crop production and
          agribusiness to fish farming and livestock.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button href="#programs" onDark>
            See programmes
          </Button>
          <Button href="#classes" variant="secondary" onDark>
            Upcoming classes
          </Button>
        </div>
      </div>
    </section>
  );
}
