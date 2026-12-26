"use client";

import { useState, useEffect, useRef, useCallback, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Pause, Play } from "lucide-react";
import { ease as EASE } from "@kuyash/theme/tokens";
import { SitePhoto } from "@kuyash/site-kit/site-photos/SitePhoto";
import { Button } from "@kuyash/ui";
import { divisionsPhrase, type FarmFactPhrases } from "@/lib/facts";

/**
 * The slideshow's photographs (site photo places, CMS-8). One sentence and two
 * actions sit over all of them (HN-6).
 */
const SLIDES = [
  { place: "home.hero.1", position: "center" },
  { place: "home.hero.2", position: "center" },
  { place: "home.hero.3", position: "center" },
  { place: "home.hero.4", position: "top" },
  { place: "home.hero.5", position: "center" },
];

/**
 * The original intro, back by the owner's decision (spec 19, 9 December 2026),
 * in place of HN-6's draft sentence. Plain white throughout: the old gold
 * gradient on "farming" would fail the text-on-photo contrast check.
 */
export const HERO_SENTENCE = "The future of farming starts here.";
export const HERO_INTRO =
  "Rooted in Nasarawa, Kuyash grows food with care, develops people through agriculture, and works to build a stronger future from the land.";

/**
 * DESIGN's slogans, one per slide, back as a small line over the heading
 * (spec 22, HS-1). The divisions slogan used to type its number, against a
 * different number elsewhere (audit D-02); it is counted now, and left out
 * with no count. Its "One ecosystem." is "One farm." under the house
 * vocabulary (tests/house-vocabulary.test.ts).
 */
export function heroTaglines(divisions: number): string[] {
  const counted = divisionsPhrase(divisions);
  return [
    "Growing better. Feeding tomorrow.",
    "From our farm to your table.",
    counted ? `${counted.charAt(0).toUpperCase()}${counted.slice(1)}. One farm.` : null,
    "Rooted in Nasarawa. Built for Nigeria.",
    "Integrated farming at scale.",
  ].filter((line): line is string => line !== null);
}

/** The figures under the actions: size, divisions and place, each when known. */
export function heroStats(facts: FarmFactPhrases, divisions: number): { value: string; label: string }[] {
  return [
    facts.farmSize ? { value: facts.farmSize.value, label: facts.farmSize.unit } : null,
    divisions > 0 ? { value: String(divisions), label: divisions === 1 ? "division" : "divisions" } : null,
    { value: "Nasarawa", label: "State, Nigeria" },
  ].filter((stat): stat is { value: string; label: string } => stat !== null);
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * The visitor's reduced-motion setting, without a hydration mismatch.
 *
 * The server cannot know it, so it renders "no preference" and React swaps in
 * the browser's answer straight after hydrating. Framer Motion's own hook
 * reads the browser's answer during hydration, which would give the Pause and
 * Play button a different label from the server's HTML.
 */
function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia?.(REDUCED_MOTION);
      query?.addEventListener("change", onChange);
      return () => query?.removeEventListener("change", onChange);
    },
    () => window.matchMedia?.(REDUCED_MOTION).matches ?? false,
    () => false,
  );
}

/**
 * Whether the page has finished loading, without a hydration mismatch.
 *
 * Slides after the first wait for this. They are full-size layers in view,
 * only transparent, so lazy loading fetches them at once; on a slow phone
 * connection that was a third of the first visit, competing with the scripts
 * the page needs before it answers a tap (launch checklist F, slow 3G).
 */
function usePageLoaded(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("load", onChange);
      return () => window.removeEventListener("load", onChange);
    },
    () => document.readyState === "complete",
    () => false,
  );
}

export function Hero({ facts, divisions }: { facts: FarmFactPhrases; divisions: number }) {
  const taglines = heroTaglines(divisions);
  const stats = heroStats(facts, divisions);
  const [current, setCurrent] = useState(0);
  const [progress, setProgress] = useState(0);
  // WCAG 2.2.2: a slideshow that moves by itself must be able to stop. It
  // starts still for a visitor whose system asks for reduced motion; their
  // own Pause or Play choice overrides that.
  const reducedMotion = usePrefersReducedMotion();
  const [choice, setChoice] = useState<"play" | "pause" | null>(null);
  const playing = choice ? choice === "play" : !reducedMotion;
  const pageLoaded = usePageLoaded();
  // A slide is fetched once the page has loaded, or as soon as it is shown.
  const [picked, setPicked] = useState<ReadonlySet<number>>(() => new Set([0]));
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const progressRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const DURATION = 6000;
  const TICK = 50;

  /**
   * Start the timers. Deliberately does *not* reset progress itself.
   *
   * It used to open with `setProgress(0)`, which made it unusable from an
   * effect: setting state synchronously inside one is a documented cause of
   * cascading renders and the linter rejects it. Progress already starts at
   * zero from `useState`, so the mount path needs no reset at all, and the
   * only case that does — a viewer tapping a different slide — resets it in
   * the event handler below, which is the right place for it.
   */
  const startCycle = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (progressRef.current) clearInterval(progressRef.current);

    progressRef.current = setInterval(() => {
      setProgress((p) => Math.min(p + (TICK / DURATION) * 100, 100));
    }, TICK);

    intervalRef.current = setInterval(() => {
      setCurrent((c) => (c + 1) % SLIDES.length);
      setProgress(0);
    }, DURATION);
  }, []);

  useEffect(() => {
    // It moves on by itself only once every slide can be fetched.
    if (!playing || !pageLoaded) return;
    startCycle();
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (progressRef.current) clearInterval(progressRef.current);
    };
  }, [playing, pageLoaded, startCycle]);

  const goTo = (index: number) => {
    setPicked((seen) => (seen.has(index) ? seen : new Set(seen).add(index)));
    setCurrent(index);
    setProgress(0);
    if (playing && pageLoaded) startCycle();
  };

  // The next slide's photograph is fetched while this one shows, not all five
  // at once: most visitors scroll on before the third.
  const next = (current + 1) % SLIDES.length;
  if (pageLoaded && playing && !(picked.has(current) && picked.has(next))) {
    setPicked(new Set(picked).add(current).add(next));
  }

  return (
    <section
      id="home"
      className="relative flex min-h-screen items-center overflow-hidden bg-dark"
    >
      {/* ── Background slides ── */}
      <div className="absolute inset-0 z-0">
          {/*
            **`next/image`, not a CSS background.**

            These were `backgroundImage: url(...)`, which is invisible to the
            image pipeline — no WebP, no per-viewport resizing, no lazy
            loading. Four images bypassed optimisation that way and accounted
            for 2.2 MB of a 3 MB homepage, while the eight that *did* use
            `next/image` came to 0.20 MB between them. On the mobile
            connections most of this market browses on, that gap is the page.

            The crossfade is unchanged: opacity still animates on the wrapper,
            so the design is identical and only the delivery moved.
          */}
          {SLIDES.map((slide, index) => (
            <div
              key={slide.place}
              className={`absolute inset-0 h-full w-full transition-opacity duration-1000 ease-in-out ${
                index === current ? "opacity-100" : "opacity-0"
              }`}
            >
              {picked.has(index) && (
              <SitePhoto
                place={slide.place}
                decorative
                fill
                // Full-bleed, so the browser fetches a viewport-width variant
                // rather than the largest one available.
                sizes="100vw"
                // Only the first slide is the LCP element. Marking them all
                // priority would have them compete for bandwidth on load and
                // delay the one the visitor can actually see.
                priority={index === 0}
                className="object-cover"
                style={{ objectPosition: slide.position }}
              />
              )}
            </div>
          ))}

        {/* Directional gradient — dark left where text lives, opens right.
            On a phone the text spans the whole width, so the shade stays deep
            across it: the intro paragraph measured 3.73:1 on slide 4 at 390 px
            under the lighter shade (spec 19). */}
        <div className="absolute inset-0 bg-linear-to-r from-dark/90 via-dark/75 to-dark/65 md:via-dark/55 md:to-dark/20" />
        {/* Bottom fade for scroll cue area */}
        <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-dark/60 to-transparent" />
      </div>


      {/* ── Content — left aligned ── */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-6 md:px-12 lg:px-16 pt-24 pb-20">
        <div className="max-w-3xl">
          {/* Decorative repetition of the story: hidden from screen readers,
              which would otherwise hear a new line every six seconds. */}
          <p aria-hidden className="eyebrow mb-4 h-5 text-on-dark-label">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={current % taglines.length}
                className="block"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
              >
                {taglines[current % taglines.length]}
              </motion.span>
            </AnimatePresence>
          </p>

          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
            className="font-serif text-h1 font-bold text-white md:text-display"
          >
            {HERO_SENTENCE}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: 0.05, ease: EASE }}
            // White, like the heading: the softer on-dark body colour measured
            // 3.92:1 on the first slide at 390 px, under the 4.5:1 needed.
            className="mt-6 max-w-xl text-lead text-white"
          >
            {HERO_INTRO}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: 0.1, ease: EASE }}
            className="mt-10 flex flex-wrap items-center gap-4"
          >
            <Button href="/shop" size="lg" onDark>
              Explore products
            </Button>
            <Button href="#our-beginning" variant="secondary" size="lg" onDark>
              Our story
            </Button>
          </motion.div>

          <dl className="mt-12 flex flex-wrap gap-x-10 gap-y-6">
            {stats.map(({ value, label }) => (
              <div key={label} className="flex flex-col">
                <dt className="order-2 text-small text-white">{label}</dt>
                <dd className="order-1 font-serif text-h3 font-bold text-white">{value}</dd>
              </div>
            ))}
          </dl>

          {/* Slide indicators */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.5 }}
            className="mt-10 flex items-center gap-1"
          >
            {SLIDES.map((_, index) => (
              <button
                key={index}
                onClick={() => goTo(index)}
                // A 44 px target around a thin bar (VR-7): the bar alone was
                // 20 x 18 px. The ring shows where keyboard focus is.
                className="relative flex min-h-11 min-w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                aria-label={`Go to slide ${index + 1}`}
                aria-current={index === current ? "true" : undefined}
              >
                <span
                  className="relative block h-0.5 overflow-hidden rounded-full"
                  style={{ width: index === current ? 48 : 20 }}
                >
                  <div className="absolute inset-0 bg-white/25 rounded-full" />
                  {index === current && (
                    <div
                      className="absolute inset-y-0 left-0 bg-white rounded-full"
                      style={{ width: `${progress}%` }}
                    />
                  )}
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setChoice(playing ? "pause" : "play")}
              aria-label={playing ? "Pause slideshow" : "Play slideshow"}
              className="flex h-11 w-11 items-center justify-center rounded-full text-white/70 transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none"
            >
              {playing ? <Pause className="h-3.5 w-3.5" aria-hidden /> : <Play className="h-3.5 w-3.5" aria-hidden />}
            </button>
          </motion.div>
        </div>
      </div>

      {/* ── Scroll cue — bottom right ── */}
      <div className="absolute bottom-10 right-6 md:right-16 z-10 flex flex-col items-center gap-2">
        <div className="w-px h-10 bg-linear-to-b from-transparent to-white/30" />
        <span className="eyebrow text-on-dark-label">
          Scroll
        </span>
      </div>
    </section>
  );
}
