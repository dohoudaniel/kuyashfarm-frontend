"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, ChevronDown, Leaf } from "lucide-react";

import { ease as EASE } from "@kuyash/theme/tokens";
import { Container, cx } from "@kuyash/ui";

import {
  BENEFITS,
  BREEDS,
  DIFFERENTIATORS,
  GALLERY,
  HERD,
  HUSBANDRY,
  PRODUCTS,
  copy,
} from "../../../data/service-pages/livestock";
import { builtInAt, recordFaqs, recordItems, recordStats, recordSteps } from "../../../lib/showcase";
import { SitePhoto } from "../../../site-photos/SitePhoto";
import type { ServicePageProps } from "../view";

import {
  BackLink,
  ContactStrip,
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
 * Livestock, as Ejiro designed it: a warm pasture panorama with the herd's
 * figures set into it, the breeds in an uneven grid on dark, husbandry as an
 * accordion, and four product cards.
 *
 * A published record replaces the hero's words and picture, every figure, the
 * husbandry steps, the products and the questions; the rest, the breeds
 * included, stays as built (CMS-7).
 */

export function Livestock({ record, view, products: shopProducts }: ServicePageProps) {
  const [openHusbandry, setOpenHusbandry] = useState<number | null>(0);

  const { category } = view;
  const [cattle, ...others] = BREEDS as [(typeof BREEDS)[number], ...typeof BREEDS];
  const herd = recordStats(record, HERD, (stat) => ({ ...stat, detail: "" }));
  const float = recordStats(record, copy.operation.float, (stat) => ({ v: stat.value, l: stat.label })).slice(0, 2);
  const faqs = recordFaqs(record, [], (faq) => ({ q: faq.question, a: faq.answer }));
  const husbandry = recordSteps(record, HUSBANDRY, (step, i) => ({
    phase: String(i + 1).padStart(2, "0"),
    title: step.title,
    week: "",
    description: step.text,
    icon: builtInAt(HUSBANDRY, i)!.icon,
  }));
  const products = recordItems(record, PRODUCTS, (item, i) => ({
    label: item.name,
    sub: "",
    description: item.text,
    specs: [] as { label: string; value: string }[],
    place: builtInAt(PRODUCTS, i)!.place,
    override: item.image,
  }));

  return (
      <main className="min-h-screen bg-cream">

        {/* ══════════════════════════════════════
            HERO — operational panorama
            Earthy warm tones, wide landscape, centre-height anchor.
            Distinct from: Fish (bottom-anchor + stats panel),
                           Poultry (split left/right panel),
                           Palm Oil (amber editorial left-side text)
        ══════════════════════════════════════ */}
        <section className="relative flex flex-col overflow-hidden bg-dark2 min-h-[max(580px,88svh)]">
          <SitePhoto
            place="services.livestock.hero"
            override={view.heroImage}
            overrideAlt=""
            fill
            sizes="100vw"
            className="object-cover object-center"
            priority
          />
          {/* warm earthy overlay — amber-shifted, not pure dark green */}
          <div className="absolute inset-0 bg-gradient-to-b from-dark/15 via-dark/45 via-55% to-dark/88 max-md:bg-dark/35" />
          <div className="absolute inset-0 bg-gradient-to-r from-[color-mix(in_srgb,var(--earth-brown)_12%,var(--dark))]/55 to-transparent to-55%" />

          {/* back nav */}
          <div className="absolute top-24 left-0 right-0 z-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <motion.div {...heroIn(-10, 0, 0.5)}>
                <BackLink onPhoto />
              </motion.div>
            </div>
          </div>

          {/* CENTRE-HEIGHT content — not bottom-anchored */}
          <div className="relative z-10 flex grow flex-col justify-center pb-20 pt-40">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
              <motion.div
                {...heroIn(32, 0.1, 0.9)}
                className="max-w-xl"
              >
                <p className="eyebrow text-white mb-5">
                  {copy.hero.eyebrow}
                </p>
                <h1
                  className="font-serif font-bold text-white leading-[1.03] mb-6"
                  style={{ fontSize: "clamp(2.4rem, 4vw, 3.8rem)" }}
                >
                  {record ? (
                    record.title
                  ) : (
                    <>
                      {copy.hero.title[0]}<br />
                      <span className="text-gold">{copy.hero.title[1]}</span>
                    </>
                  )}
                </h1>
                <p
                  className="font-sans text-white/85 leading-[1.9] max-w-md mb-9"
                  style={{ fontSize: "clamp(0.9rem, 1.1vw, 1.05rem)" }}
                >
                  {record?.summary || copy.hero.lead}
                </p>
                <div className="flex flex-wrap gap-3">
                  <ShopLink category={category} className="inline-flex min-h-11 items-center gap-2 bg-gold hover:bg-gold/90 text-dark font-semibold text-sm px-6 py-3.5 rounded-full transition-colors duration-200">{copy.hero.shop}</ShopLink>
                  <Link
                    href={ENQUIRE_HREF}
                    className="inline-flex min-h-11 items-center gap-2 border border-white/25 bg-white/5 hover:bg-white/10 text-white font-semibold text-sm px-6 py-3.5 rounded-full backdrop-blur-sm transition-colors duration-200"
                  >
                    {copy.hero.enquire}
                  </Link>
                  <HeroVideoLink href={view.heroVideo} />
                </div>
              </motion.div>

              {/* Herd composition strip — inline in hero, horizontal */}
              <motion.div
                {...heroIn(16, 0.45, 0.7)}
                className="mt-14 inline-flex flex-wrap gap-px rounded-2xl overflow-hidden border border-white/10"
              >
                {herd.map((h, i) => (
                  <div key={i} className="bg-white/5 backdrop-blur-sm px-6 py-4 min-w-[120px]">
                    <p className="font-serif font-bold text-white text-xl leading-none mb-1">{h.value}</p>
                    <p className="eyebrow text-on-dark-label">{h.label}</p>
                    {h.detail && <p className="font-sans text-caption text-white/70 mt-0.5">{h.detail}</p>}
                  </div>
                ))}
              </motion.div>
            </div>
          </div>

          {/* scroll cue */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.5 }}
            aria-hidden
            className="absolute bottom-5 right-10 z-10 hidden md:flex flex-col items-center gap-1"
          >
            <motion.div
              animate={{ y: [0, 5, 0] }}
              transition={{ repeat: Infinity, duration: 1.8, ease: "easeInOut" }}
            >
              <ChevronDown aria-hidden className="w-4 h-4 text-white/70" />
            </motion.div>
          </motion.div>
        </section>

        {/* ══════════════════════════════════════
            HERD COMPOSITION STRIP
            Unique to this page — equivalent of water quality strip on fish
        ══════════════════════════════════════ */}
        <section className="bg-dark border-b border-white/5 py-9">
          <Container>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="flex items-center gap-3">
                <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full bg-muted" />
                <p className="eyebrow text-on-dark-label">
                  {copy.herd.title}
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-10">
                {herd.map((item, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 8 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: i * 0.08, ease: EASE }}
                  >
                    <p className="font-serif font-bold text-white text-lg leading-none mb-0.5">{item.value}</p>
                    <p className="eyebrow text-on-dark-label mb-0.5">{item.label}</p>
                    {item.detail && <p className="font-sans text-caption text-white/70">{item.detail}</p>}
                  </motion.div>
                ))}
              </div>
            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            OPERATION OVERVIEW — wide editorial prose
            No portrait split — different from fish and poultry
        ══════════════════════════════════════ */}
        <section className="bg-white py-28 border-b border-border">
          <Container>
            <div className="grid lg:grid-cols-[1fr_1.3fr] gap-20 items-start">

              <motion.div {...FADE_UP}>
                <p className="eyebrow text-label mb-5">{copy.operation.eyebrow}</p>
                <h2
                  className="font-serif font-bold text-dark leading-[1.05] mb-8"
                  style={{ fontSize: "clamp(2rem, 3.2vw, 3rem)" }}
                >
                  {copy.operation.heading[0]}<br />{copy.operation.heading[1]}
                </h2>
                <p className="font-sans text-sm leading-[1.95] text-gray-500 mb-5 max-w-lg">
                  {copy.operation.text[0]}
                </p>
                <p className="font-sans text-sm leading-[1.95] text-gray-500 mb-10 max-w-lg">
                  {copy.operation.text[1]}
                </p>

                <div className="space-y-3">
                  {copy.operation.cards.map((item, i) => {
                    const Icon = item.icon;
                    return (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, x: 16 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.45, delay: i * 0.1 }}
                        className="flex items-start gap-4 p-4 rounded-xl bg-cream border border-border hover:border-brand-border transition-colors"
                      >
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
              </motion.div>

              {/* right — large editorial image with float chip */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.75, ease: EASE }}
                className="relative"
              >
                <div className="relative rounded-3xl overflow-hidden border border-border" style={{ aspectRatio: "4/5" }}>
                  <SitePhoto
                    place="services.livestock.overview"
                    fill
                    className="object-cover"
                    sizes="45vw"
                  />
                  {/* location chip */}
                  <div className="absolute top-5 left-5 inline-flex items-center gap-2 bg-dark/70 backdrop-blur-sm border border-white/10 rounded-full px-4 py-2">
                    <span className="eyebrow text-on-dark-label">
                      {copy.operation.chip}
                    </span>
                  </div>
                </div>

                {/* herd count float */}
                <div className="absolute -bottom-5 -left-5 bg-dark2 border border-white/10 rounded-2xl px-5 py-4 hidden lg:block">
                  <div className="flex items-center gap-4 divide-x divide-white/10">
                    {float.map((s, i) => (
                      <div key={i} className={i > 0 ? "pl-4" : ""}>
                        <p className="font-serif font-bold text-white text-lg leading-none mb-0.5">{s.v}</p>
                        <p className="eyebrow text-on-dark-label">{s.l}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>

            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            BREED PROFILES — asymmetric editorial grid
            One wide cattle image left + two stacked right
            Completely different from poultry's three equal cards
        ══════════════════════════════════════ */}
        <section className="bg-dark relative overflow-hidden py-28">
          <div className="absolute inset-0 bg-gradient-to-br from-dark2/40 via-transparent to-transparent" />

          <div className="relative z-10">
            <Container>
              <motion.div {...FADE_UP} className="mb-14">
                <p className="eyebrow text-on-dark-label mb-4">{copy.breeds.eyebrow}</p>
                <h2
                  className="font-serif font-bold text-white leading-[1.05]"
                  style={{ fontSize: "clamp(1.9rem, 3vw, 2.9rem)" }}
                >
                  {copy.breeds.heading[0]}<br />{copy.breeds.heading[1]}
                </h2>
              </motion.div>

              {/* asymmetric grid: cattle wide left, sheep + goat stacked right */}
              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-5">

                {/* cattle — wide */}
                <motion.div
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.65, ease: EASE }}
                  className="group relative flex w-full flex-col justify-end rounded-3xl overflow-clip border border-white/10"
                  style={{ aspectRatio: "4/5" }}
                >
                  <SitePhoto
                    place={cattle.place}
                    fill
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                    sizes="55vw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-dark via-dark/40 to-transparent max-lg:bg-dark/60" />
                  <div className="relative p-7">
                    <span className="eyebrow text-on-dark-label border border-white/15 rounded-full px-3 py-1 mb-4 inline-block">
                      {cattle.breed}
                    </span>
                    <h3 className="font-serif font-bold text-white text-2xl mb-3">{cattle.name}</h3>
                    <p className="font-sans text-xs text-white/70 leading-[1.85] max-w-sm mb-5">{cattle.description}</p>
                    <div className="grid grid-cols-2 gap-2">
                      {cattle.specs.map((spec, i) => (
                        <div key={i} className="bg-white/8 border border-white/10 rounded-xl px-3 py-2.5">
                          <p className="eyebrow text-on-dark-label mb-0.5">{spec.label}</p>
                          <p className="font-sans text-xs font-semibold text-white">{spec.value}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>

                {/* sheep + goat stacked */}
                <div className="flex flex-col gap-5">
                  {others.map((breed, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, margin: "-40px" }}
                      transition={{ duration: 0.55, delay: i * 0.12, ease: EASE }}
                      className="group relative flex flex-1 flex-col justify-end rounded-3xl overflow-clip border border-white/10"
                      style={{ minHeight: "240px" }}
                    >
                      <SitePhoto
                        place={breed.place}
                        fill
                        className="object-cover transition-transform duration-700 group-hover:scale-105"
                        sizes="40vw"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-dark via-dark/35 to-transparent max-lg:bg-dark/60" />
                      <div className="relative p-5">
                        <span className="eyebrow text-on-dark-label bg-dark/30 border border-white/15 rounded-full px-3 py-1 mb-3 inline-block">
                          {breed.breed}
                        </span>
                        <h3 className="font-serif font-bold text-white text-lg mb-2">{breed.name}</h3>
                        <p className="font-sans text-xs text-white/70 leading-relaxed mb-3 max-w-xs">{breed.description}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {breed.specs.slice(0, 2).map((spec, j) => (
                            <div key={j} className="bg-white/10 border border-white/10 rounded-lg px-2.5 py-1.5">
                              <p className="text-caption text-on-dark-label">{spec.label}: <span className="text-white font-semibold">{spec.value}</span></p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>

              </div>
            </Container>
          </div>
        </section>

        {/* ══════════════════════════════════════
            HUSBANDRY ACCORDION — sticky left panel
            Same pattern as fish but content is entirely livestock
        ══════════════════════════════════════ */}
        <section className="bg-cream py-24 border-b border-border">
          <Container>
            <div className="grid lg:grid-cols-[320px_1fr] gap-16">

              <motion.div {...FADE_UP} className="lg:sticky lg:top-28 lg:self-start">
                <p className="eyebrow text-label mb-5">{copy.husbandry.eyebrow}</p>
                <h2
                  className="font-serif font-bold text-dark leading-[1.06] mb-5"
                  style={{ fontSize: "clamp(1.9rem, 3vw, 2.8rem)" }}
                >
                  {copy.husbandry.heading[0](husbandry.length)}<br />{copy.husbandry.heading[1]}
                </h2>
                <p className="font-sans text-sm text-gray-500 leading-relaxed mb-8">
                  {copy.husbandry.text}
                </p>
                <div className="inline-flex items-center gap-2 bg-white border border-border rounded-xl px-4 py-3">
                  <Leaf aria-hidden className="w-4 h-4 text-brand" />
                  <span className="eyebrow text-label">{copy.husbandry.system}</span>
                </div>
              </motion.div>

              <div className="space-y-3">
                {husbandry.map((phase, i) => {
                  const Icon = phase.icon;
                  const isOpen = openHusbandry === i;
                  return (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 14 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, margin: "-40px" }}
                      transition={{ duration: 0.4, delay: i * 0.07 }}
                      className={`border rounded-2xl overflow-hidden transition duration-200 ${
                        isOpen ? "border-brand-border shadow-sm" : "border-border hover:border-brand-border"
                      }`}
                    >
                      <Disclosure
                        open={isOpen}
                        onToggle={() => setOpenHusbandry(isOpen ? null : i)}
                        buttonClassName={cx("flex items-center gap-5 px-6 py-5", isOpen ? "bg-brand-bg" : "bg-white")}
                        panelClassName="px-6 pb-5 pt-2 border-t border-brand-border bg-brand-bg"
                        header={
                          <>
                            <span
                              className={cx(
                                "shrink-0 w-10 h-10 rounded-xl flex items-center justify-center transition-colors duration-200 border",
                                isOpen ? "bg-brand border-brand" : "bg-cream border-brand-border",
                              )}
                            >
                              <Icon aria-hidden className={cx("w-5 h-5", isOpen ? "text-white" : "text-brand")} />
                            </span>
                            <span className="flex flex-1 min-w-0 items-center gap-3">
                              <span className="text-caption text-muted tracking-[0.15em]">{phase.phase}</span>
                              <span className="font-serif font-bold text-dark text-base leading-tight sm:truncate">{phase.title}</span>
                            </span>
                            <span className="flex items-center gap-4 shrink-0">
                              {phase.week && (
                                <span className="text-right hidden sm:block">
                                  <span className="block eyebrow text-label">{copy.husbandry.cadence}</span>
                                  <span className="block font-sans text-sm font-semibold text-dark">{phase.week}</span>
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
            PRODUCTS — four cards with spec grids
            Reworked from the original template cards
        ══════════════════════════════════════ */}
        <section className="bg-white py-24 border-b border-border">
          <Container>
            <motion.div {...FADE_UP} className="mb-12">
              <p className="eyebrow text-label mb-4">{copy.products.eyebrow}</p>
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <h2
                  className="font-serif font-bold text-dark leading-[1.05]"
                  style={{ fontSize: "clamp(1.9rem, 3vw, 2.9rem)" }}
                >
                  {copy.products.heading[0](products.length)}<br />{copy.products.heading[1]}
                </h2>
                <ShopLink category={category} className="inline-flex min-h-11 items-center gap-2 font-sans text-sm font-semibold text-brand hover:text-dark transition-colors shrink-0">{copy.products.all}</ShopLink>
              </div>
            </motion.div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {products.map((p, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ duration: 0.5, delay: i * 0.09, ease: EASE }}
                  className="group bg-cream border border-border hover:border-brand-border rounded-3xl overflow-hidden transition duration-300 flex flex-col"
                >
                  <div className="relative overflow-hidden" style={{ aspectRatio: "4/3" }}>
                    <SitePhoto
                      place={p.place}
                      override={p.override}
                      overrideAlt={p.label}
                      fill
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                      sizes="(max-width:640px) 100vw, (max-width:1024px) 50vw, 25vw"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-dark/85 via-dark/40 to-transparent" />
                    <div className="absolute bottom-4 left-4">
                      <h3 className="font-serif font-bold text-white text-lg leading-tight">{p.label}</h3>
                      {p.sub && <p className="text-caption italic text-white mt-0.5">{p.sub}</p>}
                    </div>
                  </div>
                  <div className="p-5 flex flex-col flex-1">
                    <p className="font-sans text-xs text-gray-500 leading-relaxed mb-4 flex-1">{p.description}</p>
                    {p.specs.length > 0 && (
                    <div className="grid grid-cols-2 gap-1.5 mb-4">
                      {p.specs.map((spec, j) => (
                        <div key={j} className="bg-white rounded-lg px-3 py-2">
                          <p className="eyebrow text-label mb-0.5">{spec.label}</p>
                          <p className="font-sans text-xs font-semibold text-dark leading-tight">{spec.value}</p>
                        </div>
                      ))}
                    </div>
                    )}
                    <Link href={ENQUIRE_HREF} aria-label={`${copy.products.enquire} about ${p.label}`} className="inline-flex min-h-11 items-center gap-2 bg-brand hover:bg-brand/90 text-white font-semibold text-xs px-5 py-2.5 rounded-full transition-colors w-fit">
                      {copy.products.enquire} <ArrowRight aria-hidden className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </motion.div>
              ))}
            </div>

            <LiveProduce category={category} products={shopProducts} className="mt-14" />
          </Container>
        </section>

        {/* ══════════════════════════════════════
            WHY KUYASH — differentiators + benefits
        ══════════════════════════════════════ */}
        <section className="bg-dark2 py-24">
          <Container>
            <div className="grid lg:grid-cols-[1fr_1fr] gap-16">

              <motion.div {...FADE_UP}>
                <p className="eyebrow text-on-dark-label mb-5">{copy.why.eyebrow}</p>
                <h2
                  className="font-serif font-bold text-white leading-[1.05] mb-10"
                  style={{ fontSize: "clamp(1.9rem, 3vw, 2.8rem)" }}
                >
                  {copy.why.heading[0]}<br />{copy.why.heading[1]}
                </h2>
                <div className="space-y-4">
                  {DIFFERENTIATORS.map((d, i) => {
                    const Icon = d.icon;
                    return (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, y: 12 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.4, delay: i * 0.08, ease: EASE }}
                        className="bg-dark border border-white/8 hover:border-brand-border rounded-2xl p-5 transition-colors"
                      >
                        <div className="flex items-start gap-4">
                          <div className="shrink-0 w-10 h-10 rounded-xl bg-dark2 border border-white/10 flex items-center justify-center">
                            <Icon aria-hidden className="w-5 h-5 text-muted" />
                          </div>
                          <div>
                            <p className="font-serif font-bold text-white text-sm mb-1">{d.title}</p>
                            <p className="font-sans text-xs text-white/70 leading-relaxed">{d.body}</p>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
              >
                <p className="eyebrow text-on-dark-label mb-5">{copy.why.receive}</p>
                <div className="space-y-2.5">
                  {BENEFITS.map((b, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: 10 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.35, delay: i * 0.055, ease: EASE }}
                      className="flex items-start gap-3 bg-dark border border-white/8 hover:border-brand-border rounded-xl px-5 py-4 transition-colors"
                    >
                      <CheckCircle2 aria-hidden className="w-4 h-4 shrink-0 text-brand mt-0.5" />
                      <p className="font-sans text-sm text-white/70 leading-relaxed">{b}</p>
                    </motion.div>
                  ))}
                </div>
              </motion.div>

            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            GALLERY — editorial mosaic
            Different from fish (dark mosaic) and poultry (full-bleed rows)
            Cream background, varied proportions
        ══════════════════════════════════════ */}
        <section className="bg-cream py-24 border-b border-border">
          <Container>
            <div className="flex items-end justify-between mb-12">
              <motion.div {...FADE_UP}>
                <p className="eyebrow text-label mb-3">{copy.gallery.eyebrow}</p>
                <h2
                  className="font-serif font-bold text-dark leading-tight"
                  style={{ fontSize: "clamp(1.9rem, 3vw, 2.8rem)" }}
                >
                  {copy.gallery.heading}
                </h2>
              </motion.div>
            </div>

            {/* mosaic: 3-col with one tall spanning left */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {/* tall left spanning 2 rows */}
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="group relative rounded-2xl overflow-hidden border border-border row-span-2"
                style={{ aspectRatio: "3/5", minHeight: "400px" }}
              >
                <SitePhoto
                  place={GALLERY[0]!}
                  fill
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                  sizes="33vw"
                />
                <div className="absolute inset-0 bg-dark/0 group-hover:bg-dark/20 transition-colors duration-300" />
              </motion.div>

              {/* top right two: 4/3 tiles */}
              {GALLERY.slice(1).map((place, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, scale: 0.97 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.45, delay: 0.06 + i * 0.06 }}
                  className="group relative rounded-2xl overflow-hidden border border-border"
                  style={{ aspectRatio: "4/3" }}
                >
                  <SitePhoto
                    place={place}
                    fill
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                    sizes="(max-width:768px) 50vw, 33vw"
                  />
                  <div className="absolute inset-0 bg-dark/0 group-hover:bg-dark/20 transition-colors duration-300" />
                </motion.div>
              ))}
            </div>
          </Container>
        </section>

        <FaqSection faqs={faqs} />

        {/* ══════════════════════════════════════
            CTA — centred, full-bleed warm image
            Different from fish's two-column split
        ══════════════════════════════════════ */}
        <section className="relative py-32 overflow-hidden">
          <SitePhoto
            place="services.livestock.cta"
            decorative
            fill
            sizes="100vw"
            className="object-cover object-center"
          />
          <div className="absolute inset-0 bg-dark/70" />
          <div className="absolute inset-0 bg-gradient-to-b from-dark/30 via-transparent to-dark/50" />

          <div className="relative z-10">
            <Container>
              <div className="max-w-2xl mx-auto text-center">
                <motion.div {...FADE_UP}>
                  <p className="eyebrow text-on-dark-label mb-5">{copy.closing.eyebrow}</p>
                  <h2
                    className="font-serif font-bold text-white leading-[1.04] mb-6"
                    style={{ fontSize: "clamp(2.4rem, 4.5vw, 3.8rem)" }}
                  >
                    {copy.closing.heading[0]}<br />
                    <span className="text-on-dark-label">{copy.closing.heading[1]}</span>
                  </h2>
                  <p className="font-sans text-white/70 text-sm leading-relaxed mb-10 max-w-lg mx-auto">
                    {copy.closing.text}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3 justify-center mb-14">
                    <ShopLink category={category} className="inline-flex min-h-11 items-center gap-2 bg-brand hover:bg-brand-hover text-white font-semibold text-sm px-7 py-3.5 rounded-full transition-colors duration-200">{copy.closing.shop}</ShopLink>
                    <Link
                      href={ENQUIRE_HREF}
                      className="inline-flex min-h-11 items-center gap-2 border border-white/20 hover:border-white/40 text-white font-semibold text-sm px-7 py-3.5 rounded-full transition-colors duration-200"
                    >
                      {copy.closing.enquire}
                    </Link>
                  </div>

                  {/* contact strip */}
                  <ContactStrip />
                </motion.div>
              </div>
            </Container>
          </div>
        </section>

      </main>
  );
}
