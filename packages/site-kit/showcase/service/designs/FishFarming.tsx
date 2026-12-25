"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useInView } from "framer-motion";
import { Activity, ArrowRight, CheckCircle2, ChevronDown, MapPin } from "lucide-react";

import { ease as EASE } from "@kuyash/theme/tokens";
import { Container, Tabs, cx, tabPanelProps } from "@kuyash/ui";

import { EmailLink, PhoneLink } from "../../../contact/ContactLink";
import { useStoreConfig } from "../../../contact/StoreConfigContext";
import {
  BENEFITS,
  FARMING_PROCESS,
  GALLERY,
  PHASE_WEEKS,
  SPECIES,
  TECHNOLOGY,
  WATER_PARAMS,
  copy,
} from "../../../data/service-pages/fish-farming";
import { mailtoHref, telHref } from "../../../lib/contact";
import { builtInAt, recordFaqs, recordItems, recordStats, recordSteps } from "../../../lib/showcase";
import { SitePhoto } from "../../../site-photos/SitePhoto";
import type { ServicePageProps } from "../view";

import {
  BackLink,
  Disclosure,
  ENQUIRE_HREF,
  FADE_UP,
  FaqSection,
  HeroVideoLink,
  LiveProduce,
  ShopLink,
  heroIn,
} from "./parts";

/**
 * Fish farming, as Ejiro designed it: a full-screen water hero anchored at
 * the bottom beside a panel of figures, the species over a photograph that
 * changes with the choice, the farming stages as an accordion, and the
 * technology in a bento grid.
 *
 * Ejiro's page showed fixed numbers as live readings, with a pulsing dot. The
 * panels keep their look and values here, but the dot is still and the titles
 * do not claim a live status.
 *
 * A published record replaces the hero's words and picture, every figure, the
 * species, the stages and the questions; the rest stays as built (CMS-7).
 */

/**
 * A figure that counts up when it comes into view. The real figure is in the
 * HTML from the start, and stays put for a visitor who asked for less motion;
 * a screen reader hears only the final value.
 */
function Counter({ to, suffix = "" }: { to: number; suffix?: string }) {
  const [count, setCount] = useState(to);
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });

  useEffect(() => {
    const still = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still || !inView) return;
    let start = 0;
    let frame = 0;
    const duration = 1400;
    const step = (timestamp: number) => {
      if (!start) start = timestamp;
      const progress = Math.min((timestamp - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(eased * to));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [inView, to]);

  return (
    <>
      <span className="sr-only">
        {to.toLocaleString("en-NG")}
        {suffix}
      </span>
      <span ref={ref} aria-hidden>
        {count.toLocaleString("en-NG")}
        {suffix}
      </span>
    </>
  );
}

export function FishFarming({ record, view, products: shopProducts }: ServicePageProps) {
  const { category } = view;
  const config = useStoreConfig();
  const [openProcess, setOpenProcess] = useState<number | null>(0);
  const [activeSpecies, setActiveSpecies] = useState("0");

  const figures = record?.stats ?? [];
  const panel = recordStats(record, copy.hero.panel, (stat, i) => ({
    icon: builtInAt(copy.hero.panel, i)!.icon,
    value: stat.value,
    label: stat.label,
  })).slice(0, 4);
  const species = recordItems(record, SPECIES, (item, i) => ({
    ...builtInAt(SPECIES, i)!,
    name: item.name,
    scientific: "",
    description: item.text,
    specs: [],
    image: item.image,
  }));
  const current = species[Number(activeSpecies)] ?? species[0]!;
  const farmingProcess = recordSteps(record, FARMING_PROCESS, (step, i) => ({
    phase: String(i + 1).padStart(2, "0"),
    title: step.title,
    description: step.text,
    icon: builtInAt(FARMING_PROCESS, i)!.icon,
    duration: "",
  }));
  // The built-in timeline belongs to the built-in phases only.
  const phaseWeeks = farmingProcess === FARMING_PROCESS ? PHASE_WEEKS : [];
  const faqs = recordFaqs(record, [], (faq) => ({ q: faq.question, a: faq.answer }));

  return (
      <main className="min-h-screen bg-cream">

        {/* ══════════════════════════════════════
            HERO — full-bleed, bottom-anchored
        ══════════════════════════════════════ */}
        <section className="relative flex flex-col justify-end min-h-[max(640px,100svh)] overflow-hidden bg-dark2">
          <SitePhoto
            place="services.fish-farming.hero"
            override={view.heroImage}
            overrideAlt=""
            fill
            sizes="100vw"
            className="object-cover scale-105"
            priority
          />

          {/* layered gradient: show water image above, dark below for text */}
          <div className="absolute inset-0 bg-gradient-to-t from-dark via-dark/55 to-transparent" />
          {/* subtle vignette on sides */}
          <div className="absolute inset-0 bg-gradient-to-r from-dark/45 via-transparent to-dark/30 max-md:via-dark/45 max-md:to-dark/45" />

          {/* back nav */}
          <div className="absolute top-24 left-0 right-0 z-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <BackLink onPhoto />
            </div>
          </div>

          {/* hero body — bottom anchored, two columns */}
          <div className="relative z-10 pb-14 pt-40">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid md:grid-cols-[1fr_280px] lg:grid-cols-[1fr_380px] gap-8 lg:gap-10 items-end">

                {/* headline */}
                <motion.div {...heroIn(36, 0.1, 0.85)}>
                  <p className="eyebrow text-white mb-5">
                    {copy.hero.eyebrow}
                  </p>
                  <h1 className="font-serif font-bold text-white leading-[1.03] mb-6"
                    style={{ fontSize: "clamp(2.6rem, 5.5vw, 5rem)" }}>
                    {record ? (
                      record.title
                    ) : (
                      <>
                        {copy.hero.title[0]}<br />
                        <span className="text-white/75">{copy.hero.title[1]}</span>
                      </>
                    )}
                  </h1>
                  <p className="font-sans text-white/85 leading-relaxed max-w-lg mb-8"
                    style={{ fontSize: "clamp(0.9rem, 1.1vw, 1.05rem)" }}>
                    {record?.summary || copy.hero.lead}
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <ShopLink category={category} className="inline-flex min-h-11 items-center gap-2 bg-brand hover:bg-brand-hover text-white font-semibold text-sm px-6 py-3.5 rounded-full transition-colors duration-200">{copy.hero.shop}</ShopLink>
                    <Link href={ENQUIRE_HREF}
                      className="inline-flex min-h-11 items-center gap-2 border border-white/25 bg-white/8 hover:bg-white/14 text-white font-semibold text-sm px-6 py-3.5 rounded-full backdrop-blur-sm transition-colors duration-200">
                      {copy.hero.enquire}
                    </Link>
                    <HeroVideoLink href={view.heroVideo} />
                  </div>
                </motion.div>

                {/* stats panel */}
                <motion.div {...heroIn(24, 0.35, 0.85)}
                  className="bg-dark/55 backdrop-blur-md border border-white/10 rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-white/8">
                    <div className="flex items-center gap-2">
                      <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-green-400" />
                      <p className="eyebrow text-on-dark-label">
                        {copy.hero.panelTitle}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 divide-x divide-y divide-white/8">
                    {panel.map((item, i) => {
                      const Icon = item.icon;
                      return (
                        <div key={i} className="px-5 py-5">
                          <Icon aria-hidden className="w-4 h-4 text-muted mb-2.5" />
                          <p className="font-serif font-bold text-white text-lg leading-none mb-1">{item.value}</p>
                          <p className="eyebrow text-on-dark-label">{item.label}</p>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>

              </div>
            </div>
          </div>

          {/* scroll cue */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4 }}
            aria-hidden
            className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 hidden md:flex flex-col items-center gap-1">
            <span className="eyebrow text-on-dark-label">{copy.hero.scroll}</span>
            <motion.div animate={{ y: [0, 5, 0] }} transition={{ repeat: Infinity, duration: 1.8, ease: "easeInOut" }}>
              <ChevronDown aria-hidden className="w-4 h-4 text-white/70" />
            </motion.div>
          </motion.div>
        </section>

        {/* ══════════════════════════════════════
            WATER QUALITY PARAMETERS
            Unique to this page — no other service has this
        ══════════════════════════════════════ */}
        <section className="bg-dark border-b border-white/5 py-10">
          <Container>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="flex items-center gap-3">
                <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full bg-green-400" />
                <p className="eyebrow text-on-dark-label">
                  {copy.water.title}
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-8">
                {WATER_PARAMS.map((param, i) => (
                  <motion.div key={i}
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: i * 0.08 }}
                    className="text-center sm:text-left">
                    <p className="eyebrow text-on-dark-label mb-1">{param.label}</p>
                    <p className="font-sans font-semibold text-white text-sm mb-1.5">{param.value}</p>
                    <div className="h-1 bg-white/10 rounded-full overflow-hidden w-20 mx-auto sm:mx-0">
                      <motion.div
                        initial={{ width: 0 }}
                        whileInView={{ width: `${param.bar}%` }}
                        viewport={{ once: true }}
                        transition={{ duration: 1, delay: 0.3 + i * 0.1, ease: EASE }}
                        className={`h-full rounded-full ${param.status === "optimal" ? "bg-green-400" : "bg-muted"}`}
                      />
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            OPERATION OVERVIEW — editorial split
        ══════════════════════════════════════ */}
        <section className="bg-white py-28 border-b border-border">
          <Container>
            <div className="grid lg:grid-cols-[1fr_1.15fr] gap-20 items-center">

              <motion.div
                initial={{ opacity: 0, x: -28 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.75, ease: EASE }}
                className="relative rounded-3xl overflow-hidden border border-border"
                style={{ aspectRatio: "3/4" }}>
                <SitePhoto place="services.fish-farming.operation"
                  fill sizes="(max-width:1024px) 100vw, 45vw" className="object-cover" />
                {/* location chip */}
                <div className="absolute top-5 left-5 inline-flex items-center gap-2 bg-dark/75 backdrop-blur-sm border border-white/10 rounded-full px-4 py-2">
                  <MapPin aria-hidden className="w-3 h-3 text-muted" />
                  <span className="eyebrow text-on-dark-label">{copy.operation.place}</span>
                </div>
                {/* production count chip */}
                <div className="absolute bottom-5 left-3 right-3 sm:left-5 sm:right-5 bg-dark/80 backdrop-blur-sm border border-white/10 rounded-2xl px-3 sm:px-5 py-4">
                  <div className="grid grid-cols-3 gap-2 sm:gap-4 divide-x divide-white/10">
                    {figures.length > 0
                      ? figures.slice(0, 3).map((item, i) => (
                          <div key={i} className={i > 0 ? "pl-2 sm:pl-4" : ""}>
                            <p className="font-serif font-bold text-white text-lg leading-none mb-0.5">{item.value}</p>
                            <p className="eyebrow text-on-dark-label">{item.label}</p>
                          </div>
                        ))
                      : copy.operation.counters.map((item, i) => (
                          <div key={i} className={i > 0 ? "pl-2 sm:pl-4" : ""}>
                            <p className="font-serif font-bold text-white text-lg leading-none mb-0.5">
                              <Counter to={item.num} suffix={item.suffix} />
                            </p>
                            <p className="eyebrow text-on-dark-label">{item.label}</p>
                          </div>
                        ))}
                  </div>
                </div>
              </motion.div>

              <motion.div {...FADE_UP}>
                <p className="eyebrow text-label mb-5">{copy.operation.eyebrow}</p>
                <h2 className="font-serif font-bold text-dark leading-[1.06] mb-7"
                  style={{ fontSize: "clamp(2rem, 3.2vw, 3rem)" }}>
                  {copy.operation.heading[0]}<br />{copy.operation.heading[1]}
                </h2>
                <p className="font-sans text-sm leading-[1.85] text-gray-500 mb-5 max-w-lg">
                  {copy.operation.text[0]}
                </p>
                <p className="font-sans text-sm leading-[1.85] text-gray-500 mb-8 max-w-lg">
                  {copy.operation.text[1]}
                </p>
                {/* distinguishing pillars */}
                <div className="space-y-4 mb-10">
                  {copy.operation.pillars.map((item, i) => {
                    const Icon = item.icon;
                    return (
                      <motion.div key={i}
                        initial={{ opacity: 0, x: 16 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.45, delay: i * 0.1 }}
                        className="flex items-start gap-4 p-4 rounded-xl bg-cream border border-border hover:border-brand-border transition-colors">
                        <div className="shrink-0 w-9 h-9 rounded-lg bg-white border border-brand-border flex items-center justify-center">
                          <Icon aria-hidden className="w-4 h-4 text-brand" />
                        </div>
                        <div>
                          <p className="font-sans text-sm font-semibold text-dark mb-0.5">{item.title}</p>
                          <p className="font-sans text-xs text-gray-500 leading-relaxed">{item.sub}</p>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
                <Link href={ENQUIRE_HREF}
                  className="inline-flex min-h-11 items-center gap-2 font-sans text-sm font-semibold text-brand hover:text-dark transition-colors">
                  {copy.operation.enquire} <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
              </motion.div>

            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            SPECIES — full-bleed tab-switcher
        ══════════════════════════════════════ */}
        <section className="bg-dark relative overflow-hidden">
          {/* background image fades per species */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={activeSpecies} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.7 }} className="absolute inset-0">
              <SitePhoto
                place={current.backdropPlace}
                override={"image" in current ? (current.image as string | null) : null}
                decorative
                fill
                sizes="100vw"
                className="object-cover opacity-25"
              />
            </motion.div>
          </AnimatePresence>
          <div className="absolute inset-0 bg-gradient-to-r from-dark via-dark/90 to-dark/50" />

          <div className="relative z-10 py-28">
            <Container>
              <div className="grid lg:grid-cols-[1fr_1fr] gap-16 items-center">

                {/* left — species selector + detail */}
                <motion.div {...FADE_UP}>
                  <p className="eyebrow text-on-dark-label mb-6">{copy.species.eyebrow}</p>
                  <h2 className="font-serif font-bold text-white leading-tight mb-10"
                    style={{ fontSize: "clamp(1.9rem, 3vw, 2.9rem)" }}>
                    {copy.species.heading[0](species.length)}<br />{copy.species.heading[1]}
                  </h2>

                  {/* tab buttons */}
                  <Tabs
                    items={species.map((s, i) => ({ id: String(i), label: s.name }))}
                    value={activeSpecies}
                    onChange={setActiveSpecies}
                    idPrefix="species"
                    label={copy.species.eyebrow}
                    className="flex flex-wrap gap-3 mb-10"
                    tabClassName={(selected) =>
                      cx(
                        "min-h-11 font-sans font-semibold text-sm px-5 py-2.5 rounded-full border transition duration-200",
                        selected
                          ? "bg-brand border-brand text-white"
                          : "border-white/20 text-white/70 hover:text-white hover:border-white/35",
                      )
                    }
                  />

                  <div {...tabPanelProps("species", activeSpecies)}>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div key={activeSpecies}
                      initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.35, ease: EASE }}>
                      {current.scientific && (
                        <p className="text-caption italic text-on-dark-label mb-3 tracking-wide">{current.scientific}</p>
                      )}
                      <p className="font-sans text-sm text-white/70 leading-[1.9] mb-8 max-w-lg">
                        {current.description}
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        {current.specs.map((spec, i) => (
                          <div key={i} className="bg-white/5 border border-white/8 rounded-xl px-4 py-3.5">
                            <p className="eyebrow text-on-dark-label mb-1">{spec.label}</p>
                            <p className="font-sans text-sm font-semibold text-white">{spec.value}</p>
                          </div>
                        ))}
                      </div>
                      <div className="mt-8">
                        <ShopLink category={category} className="inline-flex min-h-11 items-center gap-2 bg-brand hover:bg-brand-hover text-white font-semibold text-sm px-6 py-3 rounded-full transition-colors">{copy.species.order} {current.name}</ShopLink>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                  </div>
                </motion.div>

                {/* right — species image */}
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={activeSpecies}
                    initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                    transition={{ duration: 0.5, ease: EASE }}
                    className="relative rounded-3xl overflow-hidden border border-white/10 hidden lg:block"
                    style={{ aspectRatio: "4/5" }}>
                    <SitePhoto
                      place={current.place}
                      override={"image" in current ? (current.image as string | null) : null}
                      overrideAlt={current.name}
                      fill
                      className="object-cover"
                      sizes="45vw"
                    />
                    <div className={`absolute inset-0 bg-gradient-to-t ${current.accent} to-transparent opacity-60`} />
                    <div className="absolute bottom-6 left-6">
                      <p className="font-serif font-bold text-white text-2xl">{current.name}</p>
                      <p className="text-caption italic text-white/70 mt-0.5">{current.scientific}</p>
                    </div>
                  </motion.div>
                </AnimatePresence>

              </div>
            </Container>
          </div>
        </section>

        {/* What the shop has today: ours, in the page's cream band */}
        {category && (
          <section className="bg-cream py-16 border-b border-border">
            <Container>
              <LiveProduce category={category} products={shopProducts} />
            </Container>
          </section>
        )}

        {/* ══════════════════════════════════════
            FARMING PROCESS — sticky accordion
        ══════════════════════════════════════ */}
        <section className="bg-white py-24 border-b border-border">
          <Container>
            <div className="grid lg:grid-cols-[320px_1fr] gap-16">

              <motion.div {...FADE_UP} className="lg:sticky lg:top-28 lg:self-start">
                <p className="eyebrow text-label mb-5">{copy.process.eyebrow}</p>
                <h2 className="font-serif font-bold text-dark leading-[1.06] mb-5"
                  style={{ fontSize: "clamp(1.9rem, 3vw, 2.8rem)" }}>
                  {copy.process.heading[0](farmingProcess.length)}<br />{copy.process.heading[1]}
                </h2>
                <p className="font-sans text-sm text-gray-500 leading-relaxed mb-8">
                  {copy.process.text}
                </p>
                {phaseWeeks.length > 0 && (
                  <div className="inline-flex items-center gap-2 bg-cream border border-border rounded-xl px-4 py-3">
                    <Activity className="w-4 h-4 text-brand" aria-hidden />
                    <span className="eyebrow text-label">{copy.process.cycle}</span>
                  </div>
                )}
              </motion.div>

              <div className="space-y-3">
                {farmingProcess.map((phase, i) => {
                  const Icon = phase.icon;
                  const isOpen = openProcess === i;
                  return (
                    <motion.div key={i}
                      initial={{ opacity: 0, y: 14 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, margin: "-40px" }}
                      transition={{ duration: 0.4, delay: i * 0.07 }}
                      className={`border rounded-2xl overflow-hidden transition duration-200 ${
                        isOpen ? "border-brand-border shadow-sm" : "border-border hover:border-brand-border"
                      }`}>
                      <Disclosure
                        open={isOpen}
                        onToggle={() => setOpenProcess(isOpen ? null : i)}
                        buttonClassName={cx("flex items-center gap-5 px-6 py-5", isOpen ? "bg-brand-bg" : "bg-cream")}
                        panelClassName="px-6 pb-5 pt-2 border-t border-brand-border bg-brand-bg"
                        header={
                          <>
                            <span
                              className={cx(
                                "shrink-0 w-10 h-10 rounded-xl flex items-center justify-center transition-colors duration-200 border",
                                isOpen ? "bg-brand border-brand" : "bg-white border-brand-border",
                              )}
                            >
                              <Icon aria-hidden className={cx("w-5 h-5", isOpen ? "text-white" : "text-brand")} />
                            </span>
                            <span className="flex flex-1 min-w-0 items-center gap-3">
                              <span className="text-caption text-muted tracking-[0.15em]">{phase.phase}</span>
                              <span className="font-serif font-bold text-dark text-base leading-tight sm:truncate">{phase.title}</span>
                            </span>
                            <span className="flex items-center gap-4 shrink-0">
                              {phaseWeeks[i] && (
                                <span className="text-right hidden sm:block">
                                  <span className="block eyebrow text-label">{copy.process.timeline}</span>
                                  <span className="block font-sans text-sm font-semibold text-dark">{phaseWeeks[i]}</span>
                                </span>
                              )}
                              <ChevronDown
                                aria-hidden
                                className={cx("w-4 h-4 text-muted transition-transform duration-200", isOpen && "rotate-180")}
                              />
                            </span>
                          </>
                        }
                      >
                        <p className="font-sans text-sm text-gray-600 leading-relaxed">{phase.description}</p>
                      </Disclosure>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            TECHNOLOGY — bento grid
        ══════════════════════════════════════ */}
        <section className="bg-dark2 py-24">
          <Container>
            <div className="grid lg:grid-cols-2 gap-12 items-end mb-14">
              <motion.div {...FADE_UP}>
                <p className="eyebrow text-on-dark-label mb-4">{copy.technology.eyebrow}</p>
                <h2 className="font-serif font-bold text-white leading-tight"
                  style={{ fontSize: "clamp(1.9rem, 3vw, 2.8rem)" }}>
                  {copy.technology.heading[0]}<br />{copy.technology.heading[1]}
                </h2>
              </motion.div>
              <motion.p {...FADE_UP} className="font-sans text-sm text-white/70 leading-relaxed max-w-md lg:ml-auto">
                {copy.technology.text}
              </motion.p>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {TECHNOLOGY.map((tech, i) => {
                const Icon = tech.icon;
                const isLarge = i === 0;
                return (
                  <motion.div key={i}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ duration: 0.5, delay: i * 0.09, ease: EASE }}
                    className={`group bg-dark border border-white/8 hover:border-brand-border rounded-2xl p-7 transition duration-300 ${isLarge ? "lg:col-span-2" : ""}`}>
                    <div className="flex items-start justify-between gap-2 mb-5">
                      <div className="w-11 h-11 shrink-0 rounded-xl bg-brand-bg border border-brand-border group-hover:bg-brand group-hover:border-brand flex items-center justify-center transition-colors duration-200">
                        <Icon aria-hidden className="w-5 h-5 text-brand group-hover:text-white transition-colors" />
                      </div>
                      {tech.metrics && (
                        <span className="eyebrow text-on-dark-label border border-brand-border rounded-full px-3 py-1">
                          {tech.metrics}
                        </span>
                      )}
                    </div>
                    <h3 className="font-serif font-bold text-white text-lg mb-2">{tech.title}</h3>
                    <p className="font-sans text-sm text-white/70 leading-relaxed">{tech.description}</p>
                  </motion.div>
                );
              })}
            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            CREDIBILITY — why kuyash + benefits
        ══════════════════════════════════════ */}
        <section className="bg-white py-24 border-b border-border">
          <Container>
            <div className="grid lg:grid-cols-[1.1fr_1fr] gap-16">

              <motion.div {...FADE_UP}>
                <p className="eyebrow text-label mb-5">{copy.why.eyebrow}</p>
                <h2 className="font-serif font-bold text-dark leading-[1.06] mb-10"
                  style={{ fontSize: "clamp(1.9rem, 3vw, 2.8rem)" }}>
                  {copy.why.heading[0]}<br />{copy.why.heading[1]}
                </h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  {copy.why.cards.map((feature, i) => {
                    const Icon = feature.icon;
                    return (
                      <motion.div key={i}
                        initial={{ opacity: 0, y: 14 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.4, delay: i * 0.08 }}
                        className="group bg-cream border border-border hover:border-brand-border rounded-2xl p-5 transition duration-200">
                        <div className="w-9 h-9 rounded-xl bg-white border border-brand-border group-hover:bg-brand group-hover:border-brand flex items-center justify-center mb-4 transition-colors duration-200">
                          <Icon aria-hidden className="w-4 h-4 text-brand group-hover:text-white transition-colors" />
                        </div>
                        <h3 className="font-serif font-bold text-dark text-sm mb-1.5">{feature.title}</h3>
                        <p className="font-sans text-xs text-gray-500 leading-relaxed">{feature.description}</p>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.1, ease: EASE }}>
                <p className="eyebrow text-label mb-5">{copy.why.receive}</p>
                <div className="space-y-2.5">
                  {BENEFITS.map((benefit, i) => (
                    <motion.div key={i}
                      initial={{ opacity: 0, x: 10 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.35, delay: i * 0.055 }}
                      className="flex items-start gap-3 bg-cream border border-border hover:border-brand-border rounded-xl px-5 py-4 transition-colors duration-150">
                      <CheckCircle2 aria-hidden className="w-4 h-4 shrink-0 text-brand mt-0.5" />
                      <p className="font-sans text-sm text-gray-600 leading-relaxed">{benefit}</p>
                    </motion.div>
                  ))}
                </div>
              </motion.div>

            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            GALLERY — editorial mosaic
        ══════════════════════════════════════ */}
        <section className="bg-cream py-24 border-b border-border">
          <Container>
            <div className="flex items-end justify-between mb-12">
              <motion.div {...FADE_UP}>
                <p className="eyebrow text-label mb-3">{copy.gallery.eyebrow}</p>
                <h2 className="font-serif font-bold text-dark leading-tight"
                  style={{ fontSize: "clamp(1.9rem, 3vw, 2.8rem)" }}>
                  {copy.gallery.heading}
                </h2>
              </motion.div>
            </div>

            {/* mosaic: 2 large + 4 small */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 auto-rows-[220px]">
              {GALLERY.map((place, i) => {
                const isLarge = i === 0 || i === 3;
                return (
                  <motion.div key={i}
                    initial={{ opacity: 0, scale: 0.96 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.45, delay: i * 0.06 }}
                    className={`group relative overflow-hidden rounded-2xl border border-border hover:border-brand-border transition duration-300 ${
                      isLarge ? "sm:col-span-2 sm:row-span-2" : "col-span-1"
                    }`}>
                    <SitePhoto place={place} fill
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                      sizes="(max-width:640px) 50vw,(max-width:1024px) 33vw,25vw" />
                    <div className="absolute inset-0 bg-dark/0 group-hover:bg-dark/25 transition-colors duration-300" />
                    <div aria-hidden className="absolute bottom-3 left-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                      <span className="text-caption text-white/80 bg-dark/60 backdrop-blur-sm px-2.5 py-1 rounded-full">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </Container>
        </section>

        <FaqSection faqs={faqs} />

        {/* ══════════════════════════════════════
            CTA — editorial close with sub-CTAs
        ══════════════════════════════════════ */}
        <section className="bg-dark py-32 relative overflow-hidden">
          <div className="absolute inset-0">
            <SitePhoto place="services.fish-farming.cta"
              decorative fill sizes="100vw" className="object-cover opacity-15" />
          </div>
          <div className="absolute inset-0 bg-gradient-to-br from-dark2/60 via-transparent to-transparent" />

          <div className="relative z-10">
            <Container>
              <div className="grid lg:grid-cols-[1fr_auto] gap-12 items-end">

                <motion.div {...FADE_UP} className="max-w-2xl">
                  <p className="eyebrow text-on-dark-label mb-5">{copy.closing.eyebrow}</p>
                  <h2 className="font-serif font-bold text-white leading-[1.04] mb-6"
                    style={{ fontSize: "clamp(2.4rem, 4.5vw, 3.8rem)" }}>
                    {copy.closing.heading[0]}<br />
                    {copy.closing.heading[1]}
                  </h2>
                  <p className="font-sans text-white/70 text-sm leading-relaxed max-w-lg mb-10">
                    {copy.closing.text}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <ShopLink category={category} className="inline-flex min-h-11 items-center gap-2 bg-brand hover:bg-brand-hover text-white font-semibold text-sm px-7 py-3.5 rounded-full transition-colors duration-200">{copy.closing.shop}</ShopLink>
                    <Link href={ENQUIRE_HREF}
                      className="inline-flex min-h-11 items-center gap-2 border border-white/20 hover:border-white/40 text-white font-semibold text-sm px-7 py-3.5 rounded-full transition-colors duration-200">
                      {copy.closing.enquire}
                    </Link>
                  </div>
                </motion.div>

                {/* side info panel */}
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: 0.2, ease: EASE }}
                  className="bg-white/5 border border-white/10 rounded-2xl p-6 min-w-[220px] hidden lg:block">
                  <p className="eyebrow text-on-dark-label mb-5">{copy.closing.contact.title}</p>
                  <div className="space-y-4">
                    {telHref(config?.support_phone) && (
                      <div>
                        <p className="eyebrow text-on-dark-label mb-0.5">{copy.closing.contact.phone}</p>
                        <PhoneLink value={config?.support_phone} className="inline-flex min-h-11 items-center font-sans text-sm font-semibold text-white hover:text-gold transition-colors" />
                      </div>
                    )}
                    {mailtoHref(config?.support_email) && (
                      <div>
                        <p className="eyebrow text-on-dark-label mb-0.5">{copy.closing.contact.email}</p>
                        <EmailLink value={config?.support_email} className="inline-flex min-h-11 items-center font-sans text-sm font-semibold text-white hover:text-gold transition-colors break-all" />
                      </div>
                    )}
                    <div>
                      <p className="eyebrow text-on-dark-label mb-0.5">{copy.closing.contact.location}</p>
                      <p className="font-sans text-sm font-semibold text-white">{copy.closing.contact.place}</p>
                    </div>
                    <div>
                      <p className="eyebrow text-on-dark-label mb-0.5">{copy.closing.contact.response}</p>
                      <p className="font-sans text-sm font-semibold text-white">{copy.closing.contact.responseTime}</p>
                    </div>
                  </div>
                </motion.div>

              </div>
            </Container>
          </div>
        </section>

      </main>
  );
}
