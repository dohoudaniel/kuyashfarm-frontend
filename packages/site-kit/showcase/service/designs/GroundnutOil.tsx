"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";

import { fadeUp } from "@kuyash/theme/tokens";
import { Button, Container, SectionLabel } from "@kuyash/ui";

import { PROCESS_STEPS, SPECS, copy } from "../../../data/service-pages/groundnut-oil-production";
import { builtInAt, recordFaqs, recordItems, recordStats, recordSteps } from "../../../lib/showcase";
import { SitePhoto } from "../../../site-photos/SitePhoto";
import type { ServicePageProps } from "../view";

import { ENQUIRE_HREF, FaqSection, HeroVideoLink, LiveProduce, heroIn } from "./parts";

/**
 * Groundnut oil, as Ejiro designed it: a dark, product-first hero with the
 * oil's specification under it, the four steps on a line, and the quality
 * standards beside the certificate and packaging cards. Sold by enquiry, not
 * in the shop, unless a record gives the page a shop category.
 *
 * A published record replaces the hero's words and picture, the specification,
 * the steps, the packaging list and the questions; the rest stays as built
 * (CMS-7).
 */

export function GroundnutOil({ record, view, products: shopProducts }: ServicePageProps) {
  const { category } = view;
  const specs = recordStats(record, SPECS, (stat) => ({ label: stat.label, value: stat.value }));
  const sizes = recordItems(record, copy.packaging.sizes, (item) => ({ size: item.name, use: item.text }));
  const faqs = recordFaqs(record, [], (faq) => ({ q: faq.question, a: faq.answer }));
  const processSteps = recordSteps(record, PROCESS_STEPS, (step, i) => ({
    num: String(i + 1).padStart(2, "0"),
    label: step.title,
    icon: builtInAt(PROCESS_STEPS, i)!.icon,
    desc: step.text,
  }));

  return (
      <main>

        {/* ══ HERO — dark, editorial, product-first ══════════════════ */}
        <section className="relative min-h-[85svh] flex items-end overflow-hidden bg-dark">

          {/* background image — farm field at golden hour */}
          <SitePhoto
            place="services.groundnut-oil.hero"
            override={view.heroImage}
            decorative
            fill
            sizes="100vw"
            className="object-cover object-center opacity-30"
            priority
          />

          {/* left-side vertical label */}
          <div className="absolute left-6 top-1/2 -translate-y-1/2 hidden lg:flex flex-col items-center gap-3">
            <div className="w-px h-16 bg-white/20" />
            <p className="eyebrow text-on-dark-label [writing-mode:vertical-rl] rotate-180">
              {copy.hero.side}
            </p>
            <div className="w-px h-16 bg-white/20" />
          </div>

          <Container className="relative pb-20 pt-32">
            <div className="max-w-2xl">
              <motion.div {...heroIn(24, 0, 0.7)}>
                <SectionLabel tone="dark" className="border-white/15">{copy.hero.eyebrow}</SectionLabel>
                <h1
                  className="mt-5 mb-6 font-serif font-bold text-white leading-[1.03]"
                  style={{ fontSize: "clamp(3rem, 6vw, 5rem)" }}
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
                <p className="mb-10 font-sans text-sm leading-relaxed max-w-md text-white/70">
                  {record?.summary || copy.hero.lead}
                </p>
              </motion.div>

              <motion.div
                {...heroIn(16, 0.2, 0.6)}
                className="flex flex-wrap gap-3"
              >
                <Button href={ENQUIRE_HREF} variant="gold" size="sm">
                  {copy.hero.enquire} <ArrowRight aria-hidden className="h-4 w-4" />
                </Button>
                <a
                  href="#process"
                  className="inline-flex min-h-11 items-center gap-2 font-sans text-sm font-semibold text-white/70 border border-white/20 rounded-full px-5 py-2.5 hover:border-white/40 hover:text-white transition duration-200"
                >
                  {copy.hero.process}
                </a>
                <HeroVideoLink href={view.heroVideo} />
              </motion.div>
            </div>

            {/* product spec strip */}
            <motion.div
              {...fadeUp(0.35)}
              className="mt-16 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-none lg:grid-flow-col lg:auto-cols-fr gap-px border border-white/10 rounded-2xl overflow-hidden"
            >
              {specs.map((s, i) => (
                <div key={`${s.label}-${i}`} className="bg-white/5 backdrop-blur-sm px-4 py-4">
                  <p className="eyebrow text-on-dark-label mb-1">{s.label}</p>
                  <p className="font-sans text-sm font-semibold text-white">{s.value}</p>
                </div>
              ))}
            </motion.div>
          </Container>
        </section>

        {/* ══ SECTION 2: PROCESS ════════════════════════════════════ */}
        <section id="process" className="bg-cream py-28 border-b border-border">
          <Container>
            <div className="mb-16 max-w-xl">
              <motion.div {...fadeUp(0)}>
                <SectionLabel>{copy.process.eyebrow}</SectionLabel>
                <h2
                  className="mt-4 font-serif font-bold text-dark leading-[1.05]"
                  style={{ fontSize: "clamp(2rem, 3.5vw, 3rem)" }}
                >
                  {copy.process.heading[0](processSteps.length)}<br />{copy.process.heading[1]}
                </h2>
              </motion.div>
            </div>

            {/* Process steps — horizontal timeline with icon, no photos */}
            <div className="relative">
              {/* connector line */}
              <div className="hidden lg:block absolute top-9 left-9 right-9 h-px bg-border" aria-hidden />

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                {processSteps.map((step, i) => {
                  const Icon = step.icon;
                  return (
                    <motion.div key={step.num} {...fadeUp(i * 0.09)}>
                      <div className="relative flex items-center justify-center w-[72px] h-[72px] rounded-2xl bg-dark mb-6 border border-dark2 z-10">
                        <Icon aria-hidden className="w-6 h-6 text-gold" />
                        <span aria-hidden className="absolute -top-2.5 -right-2.5 text-caption font-bold bg-brand text-white rounded-full w-5 h-5 flex items-center justify-center">
                          {i + 1}
                        </span>
                      </div>
                      <h3 className="font-serif font-bold text-dark text-base mb-2">{step.label}</h3>
                      <p className="font-sans text-xs text-gray-500 leading-relaxed">{step.desc}</p>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </Container>
        </section>

        {/* ══ SECTION 3: PRODUCT SHOT + CLAIMS ═════════════════════ */}
        <section className="bg-white border-b border-border overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-2">

            {/* left — product image */}
            <div className="relative min-h-[480px] lg:min-h-0 bg-dark2">
              <SitePhoto
                place="services.groundnut-oil.product"
                fill
                sizes="(max-width:1024px) 100vw, 50vw"
                className="object-cover object-center"
              />
              {/* overlay badge */}
              <div className="absolute bottom-6 left-6">
                <div className="inline-flex items-center gap-2 bg-dark/70 backdrop-blur-md border border-white/10 rounded-xl px-4 py-3">
                  <div className="w-2 h-2 rounded-full bg-gold shrink-0" />
                  <p className="eyebrow text-on-dark-label">
                    {copy.product.badge}
                  </p>
                </div>
              </div>
            </div>

            {/* right — narrative */}
            <div className="flex flex-col justify-center px-8 py-16 md:px-14 lg:px-16 bg-white">
              <motion.div {...fadeUp(0)}>
                <SectionLabel>{copy.product.eyebrow}</SectionLabel>
                <h2
                  className="mt-4 mb-5 font-serif font-bold text-dark leading-[1.04]"
                  style={{ fontSize: "clamp(2rem, 3vw, 2.6rem)" }}
                >
                  {copy.product.heading[0]}<br />{copy.product.heading[1]}
                </h2>
                <p className="mb-8 font-sans text-sm leading-relaxed text-gray-600 max-w-sm">
                  {copy.product.text[0]}
                </p>
                <p className="mb-10 font-sans text-sm leading-relaxed text-gray-600 max-w-sm">
                  {copy.product.text[1]}
                </p>

                {/* differentiation checklist */}
                <div className="space-y-3">
                  {copy.product.checklist.map((item, i) => (
                    <motion.div key={i} {...fadeUp(0.06 + i * 0.05)} className="flex items-start gap-3">
                      <div className="mt-0.5 w-4 h-4 shrink-0 rounded-full bg-brand-bg border border-brand-border flex items-center justify-center">
                        <div className="w-1.5 h-1.5 rounded-full bg-brand" />
                      </div>
                      <p className="font-sans text-sm text-dark">{item}</p>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            </div>

          </div>
        </section>

        {/* ══ SECTION 4: QUALITY STANDARDS ════════════════════════ */}
        <section className="bg-cream py-24 border-b border-border">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-16 items-start">

              <div>
                <motion.div {...fadeUp(0)} className="mb-10">
                  <SectionLabel>{copy.quality.eyebrow}</SectionLabel>
                  <h2
                    className="mt-4 font-serif font-bold text-dark leading-[1.05]"
                    style={{ fontSize: "clamp(1.8rem, 3vw, 2.4rem)" }}
                  >
                    {copy.quality.heading}
                  </h2>
                </motion.div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {copy.quality.cards.map((item, i) => (
                    <motion.div
                      key={item.badge}
                      {...fadeUp(i * 0.06)}
                      className="rounded-2xl border border-border p-5 bg-white hover:border-brand-border hover:shadow-sm transition duration-200"
                    >
                      <span className="inline-block mb-3 rounded-full bg-brand-bg px-3 py-1 text-caption font-semibold uppercase tracking-widest text-brand">
                        {item.badge}
                      </span>
                      <p className="font-serif font-semibold text-dark text-sm mb-1.5">{item.title}</p>
                      <p className="font-sans text-xs text-gray-500 leading-relaxed">{item.desc}</p>
                    </motion.div>
                  ))}
                </div>
              </div>

              {/* right — CoA CTA card */}
              <div className="lg:sticky lg:top-24">
                <motion.div {...fadeUp(0.1)}>
                  <div className="rounded-2xl bg-dark2 border border-white/5 p-8 mb-5">
                    <p className="eyebrow text-on-dark-label mb-3">{copy.certificate.eyebrow}</p>
                    <p className="font-serif font-bold text-white text-lg mb-3 leading-snug">
                      {copy.certificate.heading}
                    </p>
                    <p className="font-sans text-white/70 text-sm leading-relaxed mb-6">
                      {copy.certificate.text}
                    </p>
                    <Button href={ENQUIRE_HREF} variant="gold" size="sm" className="w-full justify-center">
                      {copy.certificate.request} <ArrowRight aria-hidden className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="rounded-2xl border border-border p-6 bg-white">
                    <p className="eyebrow text-label mb-3">{copy.packaging.title}</p>
                    <div className="space-y-2.5">
                      {sizes.map((p) => (
                        <div key={p.size} className="flex items-center justify-between gap-4 py-2 border-b border-border last:border-0">
                          <span className="font-serif font-bold text-dark text-sm">{p.size}</span>
                          <span className="font-sans text-xs text-gray-500">{p.use}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              </div>

            </div>
          </Container>
        </section>

        {category && (
          <section className="bg-white py-20 border-b border-border">
            <Container>
              <LiveProduce category={category} products={shopProducts} />
            </Container>
          </section>
        )}

        <FaqSection faqs={faqs} />

        {/* ══ SECTION 5: PARTNER CTA ═══════════════════════════════ */}
        <section className="relative py-28 overflow-hidden bg-dark">
          <SitePhoto
            place="services.groundnut-oil.cta"
            decorative
            fill
            sizes="100vw"
            className="object-cover object-center opacity-20"
          />
          <Container className="relative">
            <div className="max-w-2xl">
              <motion.div {...fadeUp(0)}>
                <SectionLabel tone="dark" className="border-white/15">{copy.closing.eyebrow}</SectionLabel>
                <h2
                  className="mt-5 mb-5 font-serif font-bold text-white leading-[1.04]"
                  style={{ fontSize: "clamp(2.2rem, 4vw, 3.5rem)" }}
                >
                  {copy.closing.heading[0]}<br />{copy.closing.heading[1]}
                </h2>
                <p className="mb-8 font-sans text-sm leading-relaxed text-white/70 max-w-md">
                  {copy.closing.text}
                </p>
                <div className="flex flex-wrap gap-3">
                  <Button href={ENQUIRE_HREF} variant="gold" size="sm">
                    {copy.closing.enquire} <ArrowRight aria-hidden className="h-4 w-4" />
                  </Button>
                  <Link
                    href={category ? `/shop/${category.slug}` : "/shop"}
                    className="inline-flex min-h-11 items-center gap-2 font-sans text-sm font-semibold text-white/70 border border-white/20 rounded-full px-5 py-2.5 hover:border-white/40 hover:text-white transition duration-200"
                  >
                    {copy.closing.shop}
                  </Link>
                </div>
              </motion.div>
            </div>
          </Container>
        </section>

      </main>
  );
}
