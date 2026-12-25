"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { CheckCircle2 } from "lucide-react";

import { ease as EASE } from "@kuyash/theme/tokens";
import { Container } from "@kuyash/ui";

import {
  BENEFITS,
  DIFFERENTIATORS,
  FAQS,
  JOURNEY,
  PRODUCTS,
  STATS,
  copy,
} from "../../../data/service-pages/poultry";
import { builtInAt, recordFaqs, recordItems, recordStats, recordSteps } from "../../../lib/showcase";
import { SitePhoto } from "../../../site-photos/SitePhoto";
import type { ServicePageProps } from "../view";

import {
  BackLink,
  ContactStrip,
  ENQUIRE_HREF,
  FADE_UP,
  FaqSection,
  HeroVideoLink,
  LiveProduce,
  ShopLink,
  heroIn,
} from "./parts";

/**
 * Poultry, as Ejiro designed it: a split hero with its words on dark green
 * and the birds on the right, three product cards, the production journey in
 * alternating rows, the flock health protocol, and the questions.
 *
 * A published record replaces the hero's words and picture, every figure, the
 * products, the journey and the questions; the rest stays as built (CMS-7).
 */

export function Poultry({ record, view, products: shopProducts }: ServicePageProps) {
  const { category } = view;
  const products = recordItems(record, PRODUCTS, (item, i) => ({
    label: item.name,
    scientific: "",
    description: item.text,
    specs: [],
    place: builtInAt(PRODUCTS, i)!.place,
    image: item.image,
  }));
  const stats = recordStats(record, STATS, (stat) => ({ ...stat, sub: "" }));
  const heroStats = recordStats(record, copy.hero.stats, (stat) => ({ v: stat.value, l: stat.label })).slice(0, 3);
  const journey = recordSteps(record, JOURNEY, (step, i) => ({
    stage: `Stage ${String(i + 1).padStart(2, "0")}`,
    title: step.title,
    body: step.text,
    place: builtInAt(JOURNEY, i)!.place,
  }));
  const faqs = recordFaqs(record, FAQS, (faq) => ({ q: faq.question, a: faq.answer }));

  return (
      <main className="min-h-screen bg-cream">

        {/* ══════════════════════════════════════
            HERO — editorial split (image right, text left)
            Different from Fisheries' full-bleed bottom-anchor
        ══════════════════════════════════════ */}
        <section className="relative bg-dark2 overflow-hidden min-h-[92svh] flex items-center">
          {/* full-bleed bg image — warm and low opacity */}
          <div className="absolute inset-0">
            <SitePhoto
              place="services.poultry.hero.background"
              decorative
              fill
              sizes="100vw"
              className="object-cover object-center opacity-20"
              priority
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-r from-dark2 via-dark2/95 to-dark2/40" />

          {/* right-side feature image — tablet and up */}
          <div className="absolute right-0 top-0 bottom-0 w-[46%] hidden md:block overflow-hidden">
            <SitePhoto
              place="services.poultry.hero.feature"
              override={view.heroImage}
            overrideAlt=""
              fill
              sizes="(max-width:1024px) 100vw, 50vw"
              className="object-cover object-center"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-r from-dark2 via-dark2/40 to-transparent" />
          </div>

          {/* text — left side */}
          <div className="relative z-10 w-full">
            <Container>
              <div className="max-w-full md:max-w-[52%] lg:max-w-[48%] py-28 md:py-32">

                {/* back nav */}
                <motion.div
                  {...heroIn(-10, 0, 0.5)}
                  className="mb-10"
                >
                  <BackLink />
                </motion.div>

                <motion.div {...heroIn(32, 0.1, 0.85)}>
                  <p className="eyebrow text-on-dark-label mb-5">
                    {copy.hero.eyebrow}
                  </p>
                  <h1
                    className="font-serif font-bold text-white leading-[1.03] mb-7"
                    style={{ fontSize: "clamp(2.8rem, 5vw, 4.8rem)" }}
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
                    className="font-sans text-white/70 leading-[1.85] mb-10 max-w-md"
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

                {/* quick stats row */}
                <motion.div
                  {...heroIn(16, 0.45, 0.7)}
                  className="mt-16 flex flex-wrap gap-6 border-t border-white/10 pt-8"
                >
                  {heroStats.map((s, i) => (
                    <div key={i}>
                      <p className="font-serif font-bold text-white text-xl leading-none mb-0.5">{s.v}</p>
                      <p className="eyebrow text-on-dark-label">{s.l}</p>
                    </div>
                  ))}
                </motion.div>

              </div>
            </Container>
          </div>
        </section>

        {/* ══════════════════════════════════════
            OVERVIEW — full-width editorial prose
            Different from Fisheries: no portrait image left,
            instead a wide text panel with a secondary inset
        ══════════════════════════════════════ */}
        <section className="bg-white py-24 border-b border-border">
          <Container>
            <div className="grid lg:grid-cols-[1.4fr_1fr] gap-20 items-start">

              <motion.div {...FADE_UP}>
                <p className="eyebrow text-label mb-5">{copy.operation.eyebrow}</p>
                <h2
                  className="font-serif font-bold text-dark leading-[1.05] mb-8"
                  style={{ fontSize: "clamp(2rem, 3.2vw, 3rem)" }}
                >
                  {copy.operation.heading[0]}<br />{copy.operation.heading[1]}
                </h2>
                <p className="font-sans text-sm leading-[1.9] text-gray-500 mb-5 max-w-xl">
                  {copy.operation.text[0]}
                </p>
                <p className="font-sans text-sm leading-[1.9] text-gray-500 mb-10 max-w-xl">
                  {copy.operation.text[1]}
                </p>

                {/* three horizontal feature rows */}
                <div className="space-y-3">
                  {copy.operation.rows.map((item, i) => {
                    const Icon = item.icon;
                    return (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, x: 14 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.4, delay: i * 0.09, ease: EASE }}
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

              {/* right — image + operations at a glance panel */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.7, delay: 0.1, ease: EASE }}
                className="hidden lg:flex flex-col gap-4"
              >
                <div className="relative rounded-3xl overflow-hidden border border-border" style={{ aspectRatio: "4/3" }}>
                  <SitePhoto
                    place="services.poultry.overview"
                    fill
                    sizes="(max-width:1024px) 100vw, 45vw"
                    className="object-cover"
                  />
                </div>
                {/* operations spec panel — poultry-specific */}
                <div className="bg-dark2 border border-white/8 rounded-2xl px-6 py-5">
                  <p className="eyebrow text-on-dark-label mb-4">{copy.operation.glanceTitle}</p>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                    {copy.operation.glance.map((item, i) => (
                      <div key={i} className="border-b border-white/6 pb-2.5">
                        <p className="eyebrow text-on-dark-label mb-0.5">{item.label}</p>
                        <p className="font-sans text-xs font-semibold text-white">{item.value}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>

            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            PRODUCTS — three visible cards, all simultaneously
            Genuinely different from Fisheries tab-switcher
        ══════════════════════════════════════ */}
        <section className="bg-cream py-24 border-b border-border">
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

            <div className="grid sm:grid-cols-3 gap-5">
              {products.map((p, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ duration: 0.5, delay: i * 0.1, ease: EASE }}
                  className="group bg-white border border-border hover:border-brand-border rounded-3xl overflow-hidden transition duration-300 flex flex-col"
                >
                  {/* image */}
                  <div className="relative overflow-hidden" style={{ aspectRatio: "4/3" }}>
                    <SitePhoto
                      place={p.place}
                      override={p.image}
                      overrideAlt={p.label}
                      fill
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                      sizes="(max-width:640px) 100vw, 33vw"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-dark/85 via-dark/40 to-transparent" />
                    <div className="absolute bottom-4 left-4">
                      <h3 className="font-serif font-bold text-white text-lg leading-tight">{p.label}</h3>
                      {p.scientific && <p className="text-caption italic text-white mt-0.5">{p.scientific}</p>}
                    </div>
                  </div>
                  {/* body */}
                  <div className="p-5 flex flex-col flex-1">
                    <p className="font-sans text-xs text-gray-500 leading-relaxed mb-5 flex-1">{p.description}</p>
                    {p.specs.length > 0 && (
                    <div className="grid grid-cols-2 gap-2 mb-5">
                      {p.specs.slice(0, 4).map((spec, j) => (
                        <div key={j} className="bg-cream rounded-lg px-3 py-2.5">
                          <p className="eyebrow text-label mb-0.5">{spec.label}</p>
                          <p className="font-sans text-xs font-semibold text-dark leading-tight">{spec.value}</p>
                        </div>
                      ))}
                    </div>
                    )}
                    <ShopLink category={category} icon="h-3.5 w-3.5" className="inline-flex min-h-11 items-center gap-2 bg-brand hover:bg-brand/90 text-white font-semibold text-xs px-5 py-2.5 rounded-full transition-colors w-fit">{copy.products.order} {p.label}</ShopLink>
                  </div>
                </motion.div>
              ))}
            </div>

            <LiveProduce category={category} products={shopProducts} className="mt-14" />
          </Container>
        </section>

        {/* ══════════════════════════════════════
            OPERATIONS STRIP — compact dark band
            Poultry-specific, not a full section
        ══════════════════════════════════════ */}
        <section className="bg-dark border-b border-white/5 py-9">
          <Container>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <p className="eyebrow text-on-dark-label shrink-0">
                {copy.strip.title}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-10">
                {stats.map((s, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 8 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: i * 0.08, ease: EASE }}
                  >
                    <p className="font-serif font-bold text-white text-lg leading-none mb-1">{s.value}</p>
                    <p className="eyebrow text-on-dark-label">{s.label}</p>
                  </motion.div>
                ))}
              </div>
            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            PRODUCTION JOURNEY — zigzag narrative
            Completely different from Fisheries' horizontal timeline
        ══════════════════════════════════════ */}
        <section className="bg-white py-24 border-b border-border">
          <Container>
            <motion.div {...FADE_UP} className="mb-16">
              <p className="eyebrow text-label mb-4">{copy.journey.eyebrow}</p>
              <h2
                className="font-serif font-bold text-dark leading-[1.05]"
                style={{ fontSize: "clamp(1.9rem, 3vw, 2.8rem)" }}
              >
                {copy.journey.heading[0]}<br />{copy.journey.heading[1]}
              </h2>
            </motion.div>

            <div className="space-y-20">
              {journey.map((step, i) => {
                const isEven = i % 2 === 0;
                return (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 28 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-60px" }}
                    transition={{ duration: 0.65, ease: EASE }}
                    className={`grid lg:grid-cols-2 gap-12 items-center ${!isEven ? "lg:[direction:rtl]" : ""}`}
                  >
                    {/* image */}
                    <div className={`relative rounded-3xl overflow-hidden border border-border ${!isEven ? "lg:[direction:ltr]" : ""}`} style={{ aspectRatio: "16/10" }}>
                      <SitePhoto
                        place={step.place}
                        fill
                        className="object-cover"
                        sizes="(max-width:1024px) 100vw, 50vw"
                      />
                      <div className="absolute top-5 left-5">
                        <span className="eyebrow text-white bg-dark/70 backdrop-blur-sm border border-white/10 rounded-full px-3 py-1.5">
                          {step.stage}
                        </span>
                      </div>
                    </div>

                    {/* text */}
                    <div className={!isEven ? "lg:[direction:ltr]" : ""}>
                      <p className="eyebrow text-label mb-3">{step.stage}</p>
                      <h3
                        className="font-serif font-bold text-dark leading-tight mb-5"
                        style={{ fontSize: "clamp(1.5rem, 2.2vw, 2rem)" }}
                      >
                        {step.title}
                      </h3>
                      <p className="font-sans text-sm text-gray-500 leading-[1.9]">{step.body}</p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            FLOCK HEALTH PROTOCOL
            Uniquely poultry — no other Kuyash service has this
        ══════════════════════════════════════ */}
        <section className="bg-dark2 py-20">
          <Container>
            <div className="grid lg:grid-cols-[1fr_1.6fr] gap-14 items-center">

              <motion.div {...FADE_UP}>
                <p className="eyebrow text-on-dark-label mb-5">{copy.health.eyebrow}</p>
                <h2
                  className="font-serif font-bold text-white leading-[1.05] mb-5"
                  style={{ fontSize: "clamp(1.9rem, 3vw, 2.8rem)" }}
                >
                  {copy.health.heading[0]}<br />{copy.health.heading[1]}<br />{copy.health.heading[2]}
                </h2>
                <p className="font-sans text-sm text-white/70 leading-relaxed max-w-sm">
                  {copy.health.text}
                </p>
              </motion.div>

              <div className="grid grid-cols-2 gap-3">
                {copy.health.parameters.map((item, i) => {
                  const Icon = item.icon;
                  return (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 14 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.4, delay: i * 0.07, ease: EASE }}
                      className="group bg-dark border border-white/8 hover:border-brand-border rounded-2xl p-5 transition duration-200"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                        <div className="w-9 h-9 shrink-0 rounded-xl bg-dark2 border border-white/10 group-hover:bg-brand group-hover:border-brand flex items-center justify-center transition-colors duration-200">
                          <Icon aria-hidden className="w-4 h-4 text-muted group-hover:text-white transition-colors" />
                        </div>
                        <span className="eyebrow text-on-dark-label border border-brand-border rounded-full px-2.5 py-1">
                          {item.value}
                        </span>
                      </div>
                      <p className="font-sans text-xs font-semibold text-white mb-1">{item.label}</p>
                      <p className="text-caption text-white/70 leading-relaxed">{item.detail}</p>
                    </motion.div>
                  );
                })}
              </div>

            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            WHY KUYASH — differentiators + benefits
            Large claim cards (not icon grids)
        ══════════════════════════════════════ */}
        <section className="bg-cream py-24 border-b border-border">
          <Container>
            <div className="grid lg:grid-cols-[1fr_1fr] gap-16">

              <motion.div {...FADE_UP}>
                <p className="eyebrow text-label mb-5">{copy.why.eyebrow}</p>
                <h2
                  className="font-serif font-bold text-dark leading-[1.05] mb-10"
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
                        className="bg-white border border-border hover:border-brand-border rounded-2xl p-5 transition-colors"
                      >
                        <div className="flex items-start gap-4">
                          <div className="shrink-0 w-10 h-10 rounded-xl bg-cream border border-brand-border flex items-center justify-center">
                            <Icon aria-hidden className="w-5 h-5 text-brand" />
                          </div>
                          <div>
                            <p className="font-serif font-bold text-dark text-sm mb-1">{d.title}</p>
                            <p className="font-sans text-xs text-gray-500 leading-relaxed">{d.body}</p>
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
                <p className="eyebrow text-label mb-5">{copy.why.receive}</p>
                <div className="space-y-2.5">
                  {BENEFITS.map((b, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: 10 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.35, delay: i * 0.055, ease: EASE }}
                      className="flex items-start gap-3 bg-white border border-border hover:border-brand-border rounded-xl px-5 py-4 transition-colors duration-150"
                    >
                      <CheckCircle2 aria-hidden className="w-4 h-4 shrink-0 text-brand mt-0.5" />
                      <p className="font-sans text-sm text-gray-600 leading-relaxed">{b}</p>
                    </motion.div>
                  ))}
                </div>
              </motion.div>

            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            GALLERY — editorial full-width strip
            Different from Fisheries' mosaic grid
        ══════════════════════════════════════ */}
        <section className="bg-white py-24 border-b border-border">
          <Container>
            <div className="flex items-end justify-between mb-10">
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
          </Container>

          {/* editorial mosaic — varied ratios, full-bleed */}
          {/* Row 1: one wide landscape spanning 2 cols + one portrait */}
          <div className="grid grid-cols-3 gap-1">
            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="group relative col-span-2 overflow-hidden aspect-[16/9]"
            >
              <SitePhoto
                place="services.poultry.gallery.1"
                fill
                className="object-cover transition-transform duration-700 group-hover:scale-105"
                sizes="66vw"
              />
              <div className="absolute inset-0 bg-dark/0 group-hover:bg-dark/20 transition-colors duration-300" />
            </motion.div>
            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.08 }}
              className="group relative overflow-hidden aspect-[9/16] sm:aspect-auto"
              style={{ aspectRatio: "9/16" }}
            >
              <SitePhoto
                place="services.poultry.gallery.2"
                fill
                className="object-cover transition-transform duration-700 group-hover:scale-105"
                sizes="33vw"
              />
              <div className="absolute inset-0 bg-dark/0 group-hover:bg-dark/20 transition-colors duration-300" />
            </motion.div>
          </div>
          {/* Row 2: one portrait + one square + one portrait */}
          <div className="grid grid-cols-3 gap-1 mt-1">
            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="group relative overflow-hidden aspect-[4/3]"
            >
              <SitePhoto
                place="services.poultry.gallery.3"
                fill
                className="object-cover transition-transform duration-700 group-hover:scale-105"
                sizes="33vw"
              />
              <div className="absolute inset-0 bg-dark/0 group-hover:bg-dark/20 transition-colors duration-300" />
            </motion.div>
            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.14 }}
              className="group relative overflow-hidden aspect-[4/3]"
            >
              <SitePhoto
                place="services.poultry.gallery.4"
                fill
                className="object-cover transition-transform duration-700 group-hover:scale-105"
                sizes="33vw"
              />
              <div className="absolute inset-0 bg-dark/0 group-hover:bg-dark/20 transition-colors duration-300" />
            </motion.div>
            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.18 }}
              className="group relative overflow-hidden aspect-[4/3]"
            >
              <SitePhoto
                place="services.poultry.gallery.5"
                fill
                className="object-cover transition-transform duration-700 group-hover:scale-105"
                sizes="33vw"
              />
              <div className="absolute inset-0 bg-dark/0 group-hover:bg-dark/20 transition-colors duration-300" />
            </motion.div>
          </div>
        </section>

        <FaqSection faqs={faqs} text={record?.faqs.length ? undefined : copy.faq.text} />

        {/* ══════════════════════════════════════
            CTA — centred with full-bleed warm image
            Different from Fisheries' two-column split
        ══════════════════════════════════════ */}
        <section className="relative py-32 overflow-hidden">
          <SitePhoto
            place="services.poultry.cta"
            decorative
            fill
            sizes="100vw"
            className="object-cover object-center"
          />
          <div className="absolute inset-0 bg-dark/80" />
          <div className="absolute inset-0 bg-gradient-to-b from-dark/40 via-transparent to-dark/60" />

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
                    <span className="text-gold">{copy.closing.heading[1]}</span>
                  </h2>
                  <p className="font-sans text-white/70 text-sm leading-relaxed mb-10 max-w-lg mx-auto">
                    {copy.closing.text}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <ShopLink category={category} className="inline-flex min-h-11 items-center gap-2 bg-gold hover:bg-gold/90 text-dark font-semibold text-sm px-7 py-3.5 rounded-full transition-colors duration-200">{copy.closing.shop}</ShopLink>
                    <Link
                      href={ENQUIRE_HREF}
                      className="inline-flex min-h-11 items-center gap-2 border border-white/20 hover:border-white/40 text-white font-semibold text-sm px-7 py-3.5 rounded-full transition-colors duration-200"
                    >
                      {copy.closing.enquire}
                    </Link>
                  </div>

                  {/* contact strip */}
                  <ContactStrip className="mt-14" />
                </motion.div>
              </div>
            </Container>
          </div>
        </section>

      </main>
  );
}
