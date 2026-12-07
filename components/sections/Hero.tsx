"use client";

import { useState, useEffect, useRef, useCallback, useSyncExternalStore } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import Link from "next/link";
import { ArrowRight, Pause, Play } from "lucide-react";
import { ease as EASE } from "@/lib/tokens";

const SLIDES = [
  {
    url: "/images/backgrounds/hero-kuyash.webp",
    position: "center",
    tagline: "Growing Better. Feeding Tomorrow.",
  },
  {
    url: "/images/backgrounds/hero-transition.webp",
    position: "center",
    tagline: "From Our Farm to Your Table.",
  },
  {
    url: "/images/backgrounds/chinesecarbage.webp",
    position: "center",
    tagline: "Six Divisions. One Ecosystem.",
  },
  {
    url: "/images/backgrounds/sunset.webp",
    position: "top",
    tagline: "Rooted in Nasarawa. Built for Nigeria.",
  },
  {
    url: "/images/backgrounds/dam.webp",
    position: "center",
    tagline: "Integrated Farming at Scale.",
  },
];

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

export function Hero() {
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
              key={slide.url}
              className={`absolute inset-0 h-full w-full transition-opacity duration-1000 ease-in-out ${
                index === current ? "opacity-100" : "opacity-0"
              }`}
            >
              {(pageLoaded || picked.has(index)) && (
              <Image
                src={slide.url}
                alt=""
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

        {/* Directional gradient — dark left where text lives, opens right */}
        <div className="absolute inset-0 bg-linear-to-r from-dark/90 via-dark/55 to-dark/20" />
        {/* Bottom fade for scroll cue area */}
        <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-dark/60 to-transparent" />
      </div>


      {/* ── Content — left aligned ── */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-6 md:px-12 lg:px-16 pt-24 pb-20">
        <div className="max-w-2xl">

          {/* Eyebrow */}
          <motion.p
            key={`eyebrow-${current}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-[11px] font-mono uppercase tracking-[0.28em] text-muted mb-5"
          >
            {SLIDES[current].tagline}
          </motion.p>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE }}
            className="font-serif font-bold text-white leading-[1.04]"
            style={{ fontSize: "clamp(3rem, 6.5vw, 6rem)" }}
          >
            The future of{" "}
            <span className="text-transparent bg-clip-text bg-linear-to-br from-muted to-gold">
              farming
            </span>
            <br />
            starts here.
          </motion.h1>

          {/* Body copy */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mt-6 text-white/60 font-sans leading-relaxed max-w-lg"
            style={{ fontSize: "clamp(0.95rem, 1.2vw, 1.1rem)" }}
          >
            Rooted in Nasarawa, Kuyash grows food with care, develops people
            through agriculture, and works to build a stronger future from the land.
          </motion.p>

          {/* CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.35 }}
            className="mt-10 flex flex-wrap items-center gap-4"
          >
            <Link
              href="/categories"
              className="group inline-flex items-center gap-2.5 bg-brand hover:bg-brand-hover text-white font-semibold px-8 py-4 rounded-full transition-all duration-300"
              style={{ fontSize: "clamp(0.875rem, 1vw, 1rem)" }}
            >
              Explore Products
              <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>

            <a
              href="#about"
              className="inline-flex items-center gap-2 border border-white/20 bg-white/8 hover:bg-white/14 backdrop-blur-sm text-white font-semibold px-8 py-4 rounded-full transition-all duration-300"
              style={{ fontSize: "clamp(0.875rem, 1vw, 1rem)" }}
            >
              Our Story
            </a>
          </motion.div>

          {/* Mobile stats — visible below 640px only */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.45 }}
            className="mt-8 flex sm:hidden items-center gap-6"
          >
            {[
              { value: "56", label: "Hectares" },
              { value: "6", label: "Divisions" },
              { value: "Nasarawa", label: "State" },
            ].map((stat, i) => (
              <div key={i} className="flex flex-col">
                <span className="font-serif text-lg font-bold text-white leading-none">
                  {stat.value}
                </span>
                <span className="text-[9px] font-mono uppercase tracking-[0.15em] text-white/70 mt-0.5">
                  {stat.label}
                </span>
              </div>
            ))}
          </motion.div>

          {/* Slide indicators */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.5 }}
            className="mt-14 flex items-center gap-3"
          >
            {SLIDES.map((_, index) => (
              <button
                key={index}
                onClick={() => goTo(index)}
                className="relative py-2 flex items-center rounded-full focus:outline-none"
                style={{ width: index === current ? 48 : 20 }}
                aria-label={`Go to slide ${index + 1}`}
                aria-current={index === current ? "true" : undefined}
              >
                <span className="relative h-0.5 w-full rounded-full overflow-hidden block">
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
              className="ml-1 flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none"
            >
              {playing ? <Pause className="h-3.5 w-3.5" aria-hidden /> : <Play className="h-3.5 w-3.5" aria-hidden />}
            </button>
          </motion.div>
        </div>
      </div>

      {/* ── Stats strip — bottom left ── */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.55 }}
        className="absolute bottom-10 left-6 md:left-16 z-10 hidden sm:flex items-center gap-8 md:gap-10"
      >
        {[
          { value: "56", label: "Hectares" },
          { value: "6", label: "Divisions" },
          { value: "Nasarawa", label: "State" },
        ].map((stat, i) => (
          <div key={i} className="flex flex-col">
            <span className="font-serif text-2xl font-bold text-white leading-none">
              {stat.value}
            </span>
            <span className="text-[10px] font-mono uppercase tracking-[0.15em] text-white/70 mt-1">
              {stat.label}
            </span>
          </div>
        ))}
      </motion.div>

      {/* ── Scroll cue — bottom right ── */}
      <div className="absolute bottom-10 right-6 md:right-16 z-10 flex flex-col items-center gap-2">
        <div className="w-px h-10 bg-linear-to-b from-transparent to-white/30" />
        <span className="text-white/70 text-[10px] tracking-[0.2em] uppercase font-mono">
          Scroll
        </span>
      </div>
    </section>
  );
}
