"use client";

import Link from "next/link";
import { m as motion } from "framer-motion";
import { ArrowRight, Recycle } from "lucide-react";

import { ease as EASE } from "@kuyash/theme/tokens";
import { Container } from "@kuyash/ui";

import {
  PROCESS_STEPS,
  PRODUCTS,
  SERVE_SEGMENTS,
  WHY_VALUES,
  copy,
} from "../../../data/service-pages/paper-crate-manufacturing";
import { builtInAt, recordFaqs, recordItems, recordStats, recordSteps } from "../../../lib/showcase";
import { SitePhoto } from "../../../site-photos/SitePhoto";
import { useSitePhotos } from "../../../site-photos/SitePhotosContext";
import type { ServicePageProps } from "../view";

import { BackLink, ENQUIRE_HREF, FADE_UP, FaqSection, HeroVideoLink, LiveProduce, heroIn } from "./parts";

/**
 * Paper crates, as Ejiro designed it: the product photograph beside a dark
 * text panel, the process as a strip of round pictures, and four product
 * thumbnails. Sold by enquiry, not in the shop, unless a record gives the page
 * a shop category.
 *
 * A published record replaces the hero's words and picture, the badge's
 * figure, the process, the products and the questions; the rest stays as
 * built (CMS-7).
 */

export function PaperCrate({ record, view, products: shopProducts }: ServicePageProps) {
  const { category } = view;
  const photo = useSitePhotos();
  const processSteps = recordSteps(record, PROCESS_STEPS, (step, i) => ({
    num: String(i + 1),
    label: step.title,
    place: builtInAt(PROCESS_STEPS, i)!.place,
    text: step.text,
  }));
  const badge = recordStats(record, [copy.hero.badge], (stat) => ({ value: stat.value, label: stat.label }))[0]!;
  const faqs = recordFaqs(record, [], (faq) => ({ q: faq.question, a: faq.answer }));
  const products = recordItems(record, PRODUCTS, (item, i) => ({
    label: item.name,
    sub: item.text,
    place: builtInAt(PRODUCTS, i)!.place,
    image: item.image,
  }));

  return (
      <main className="min-h-screen bg-cream">

        {/* ══════════════════════════════════════
            HERO — industrial product showcase
            The product is the centrepiece — stacked egg trays visible.
            Cream background, dark content column right, product photo left.
            Character: manufacturing precision, eco/natural material warmth.
            Distinct from: Poultry (dark split), Livestock (panorama),
                           Palm Oil (amber panel), Fish (bottom-anchor).
        ══════════════════════════════════════ */}
        <section className="relative overflow-hidden bg-cream min-h-[580px]">
          <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] min-h-[580px]">

            {/* LEFT — product photography (prominent) */}
            <div
              className="relative min-h-[360px] lg:min-h-0 overflow-hidden order-2 lg:order-1"
            >
              <SitePhoto
                place="services.paper-crate.hero"
                override={view.heroImage}
                overrideAlt=""
                fill
                priority
                className="object-cover object-center"
                sizes="(max-width:1024px) 100vw, 54vw"
              />
              {/* right-edge blend into dark panel */}
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-cream/60 lg:to-cream/40" />
              {/* subtle bottom fade */}
              <div className="absolute inset-0 bg-gradient-to-t from-dark/20 via-transparent to-transparent" />
              {/* product spec badge */}
              <motion.div
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.65, ease: EASE }}
                className="absolute top-1/2 -translate-y-1/2 left-6 z-10 hidden lg:block"
              >
                <div className="bg-dark/85 backdrop-blur-sm border border-white/10 rounded-2xl px-5 py-4">
                  <p className="font-serif font-bold text-gold text-xl leading-none mb-0.5">{badge.value}</p>
                  <p className="eyebrow text-on-dark-label">{badge.label}</p>
                </div>
              </motion.div>
              {/* recycled label */}
              <div className="absolute bottom-6 left-6 z-10">
                <span className="inline-flex items-center gap-1.5 eyebrow text-on-dark-label bg-dark/70 backdrop-blur-sm px-3 py-1.5 rounded-full border border-white/10">
                  <Recycle aria-hidden className="w-3 h-3" /> {copy.hero.chip}
                </span>
              </div>
            </div>

            {/* RIGHT — dark editorial text column */}
            <div
              className="relative z-10 flex flex-col justify-center px-6 sm:px-10 lg:px-12 py-28 lg:py-20 order-1 lg:order-2"
              style={{
                background:
                  "linear-gradient(160deg, var(--dark2) 0%, color-mix(in srgb, var(--dark2) 25%, var(--dark)) 50%, var(--dark) 100%)",
              }}
            >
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
                  className="font-serif font-bold text-white leading-[1.03] mb-6"
                  style={{ fontSize: "clamp(2.2rem, 3.8vw, 3.6rem)" }}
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
                  className="font-sans text-white/70 leading-[1.85] mb-10 max-w-sm"
                  style={{ fontSize: "clamp(0.875rem, 1.1vw, 1rem)" }}
                >
                  {record?.summary || copy.hero.lead}
                </p>
                <div className="flex flex-wrap gap-3">
                  <a href="#products"
                    className="inline-flex min-h-11 items-center gap-2 bg-brand hover:bg-brand/90 text-white font-semibold text-sm px-6 py-3.5 rounded-full transition-colors duration-200"
                  >
                    {copy.hero.explore} <ArrowRight aria-hidden className="h-4 w-4" />
                  </a>
                  <Link
                    href={ENQUIRE_HREF}
                    className="inline-flex min-h-11 items-center gap-2 border border-white/25 bg-white/5 hover:bg-white/10 text-white font-semibold text-sm px-6 py-3.5 rounded-full backdrop-blur-sm transition-colors duration-200"
                  >
                    {copy.hero.quote}
                  </Link>
                  <HeroVideoLink href={view.heroVideo} />
                </div>

                {/* specific trust claims replacing generic badges */}
                <motion.div
                  {...heroIn(16, 0.5, 0.6)}
                  className="mt-10 flex flex-wrap gap-5 border-t border-white/10 pt-8"
                >
                  {copy.hero.trust.map((badge, i) => {
                      const Icon = badge.icon;
                      return (
                        <div key={i} className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-white/8 border border-white/15 flex items-center justify-center">
                            <Icon aria-hidden className="w-3.5 h-3.5 text-gold" />
                          </div>
                          <span className="font-sans text-xs font-medium text-white/70">{badge.label}</span>
                        </div>
                      );
                    })}
                </motion.div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ══════════════════════════════════════
            ABOUT — 3-column: image | text | sustainability card
        ══════════════════════════════════════ */}
        <section className="bg-white py-20 border-b border-border">
          <Container>
            <div className="grid grid-cols-1 md:grid-cols-[1fr_1.4fr_0.85fr] gap-8 items-stretch">

              {/* Col 1 — factory image */}
              <motion.div
                initial={{ opacity: 0, x: -16 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.6, ease: EASE }}
                className="relative rounded-2xl overflow-hidden min-h-[260px]"
              >
                <SitePhoto
                  place="services.paper-crate.about"
                  fill
                  className="object-cover"
                  sizes="(max-width:768px) 100vw, 25vw"
                />
              </motion.div>

              {/* Col 2 — text */}
              <motion.div
                {...FADE_UP}
                className="flex flex-col justify-center"
              >
                <p className="eyebrow text-label mb-3">
                  {copy.about.eyebrow}
                </p>
                <h2
                  className="font-serif font-bold text-dark leading-[1.07] mb-5"
                  style={{ fontSize: "clamp(1.6rem, 2.5vw, 2.2rem)" }}
                >
                  {copy.about.heading}
                </h2>
                <p className="font-sans text-sm text-body leading-relaxed mb-6 max-w-prose">
                  {copy.about.text}
                </p>
                <Link
                  href="/about"
                  className="inline-flex min-h-11 items-center gap-2 bg-brand hover:bg-brand/90 text-white font-semibold text-sm px-5 py-3 rounded-full w-fit transition-colors duration-200"
                >
                  {copy.about.more} <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
              </motion.div>

              {/* Col 3 — sustainability card */}
              <motion.div
                initial={{ opacity: 0, x: 16 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
                className="bg-brand-bg border border-brand-border rounded-2xl p-6 flex flex-col items-start justify-between"
              >
                <div className="w-12 h-12 rounded-full bg-brand/10 border border-brand-border flex items-center justify-center mb-5">
                  <Recycle aria-hidden className="w-6 h-6 text-brand" />
                </div>
                <div>
                  <p className="font-serif font-bold text-dark text-lg mb-2">{copy.about.card.title}</p>
                  <p className="font-sans text-sm text-body leading-relaxed">
                    {copy.about.card.text}
                  </p>
                </div>
              </motion.div>

            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            PROCESS — left: text | right: 5-step horizontal flow
        ══════════════════════════════════════ */}
        <section className="bg-cream py-20 border-b border-border">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.8fr] gap-14 items-center">

              {/* Left — text */}
              <motion.div {...FADE_UP}>
                <p className="eyebrow text-label mb-3">
                  {copy.process.eyebrow}
                </p>
                <h2
                  className="font-serif font-bold text-dark leading-[1.06] mb-5"
                  style={{ fontSize: "clamp(1.7rem, 2.8vw, 2.4rem)" }}
                >
                  {copy.process.heading}
                </h2>
                <p className="font-sans text-sm text-body leading-relaxed mb-8 max-w-sm">
                  {copy.process.text}
                </p>
                <Link
                  href={ENQUIRE_HREF}
                  className="inline-flex min-h-11 items-center gap-2 bg-brand hover:bg-brand/90 text-white font-semibold text-sm px-5 py-3 rounded-full w-fit transition-colors duration-200"
                >
                  {copy.process.more} <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
              </motion.div>

              {/* Right — 5-step horizontal flow */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
                // Scrolls sideways on phones; focusable and named so a keyboard
                // can scroll it (axe scrollable-region-focusable).
                tabIndex={0}
                role="region"
                aria-label={copy.process.region}
                className="flex items-center gap-2 overflow-x-auto pb-2"
              >
                {processSteps.map((step, i) => (
                  <div key={i} className="flex items-center gap-2 shrink-0">
                    <div className="flex flex-col items-center gap-2">
                      <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 border-brand-border">
                        <SitePhoto
                          place={step.place}
                          fill
                          className="object-cover"
                          sizes="80px"
                        />
                        <div className="absolute inset-0 bg-dark/30" />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="font-serif font-bold text-white text-xs">{step.num}</span>
                        </div>
                      </div>
                      <p className="font-sans text-caption font-medium text-dark text-center leading-tight max-w-[72px]">
                        {step.label}
                      </p>
                    </div>
                    {/* arrow connector */}
                    {i < processSteps.length - 1 && (
                      <ArrowRight aria-hidden className="w-4 h-4 text-brand/40 shrink-0 mb-5" />
                    )}
                  </div>
                ))}
              </motion.div>

            </div>

            {/* The strip has no room for a record's step texts, so they follow it. */}
            {processSteps.some((step) => step.text) && (
              <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {processSteps.map((step, i) =>
                  step.text ? (
                    <li key={i} className="rounded-2xl border border-border bg-white p-5">
                      <h3 className="mb-1.5 font-serif text-sm font-bold text-dark">{step.label}</h3>
                      <p className="font-sans text-sm leading-relaxed text-body">{step.text}</p>
                    </li>
                  ) : null,
                )}
              </ol>
            )}
          </Container>
        </section>

        {/* ══════════════════════════════════════
            PRODUCTS — left: text | right: 4-product grid
        ══════════════════════════════════════ */}
        <section id="products" className="bg-white py-20 border-b border-border">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-14 items-center">

              {/* Left — text */}
              <motion.div {...FADE_UP}>
                <p className="eyebrow text-label mb-3">
                  {copy.products.eyebrow}
                </p>
                <h2
                  className="font-serif font-bold text-dark leading-[1.06] mb-5"
                  style={{ fontSize: "clamp(1.7rem, 2.8vw, 2.4rem)" }}
                >
                  {copy.products.heading}
                </h2>
                <p className="font-sans text-sm text-body leading-relaxed mb-8 max-w-sm">
                  {copy.products.text}
                </p>
                <Link href={category ? `/shop/${category.slug}` : "/shop"}
                  className="inline-flex min-h-11 items-center gap-2 bg-brand hover:bg-brand/90 text-white font-semibold text-sm px-5 py-3 rounded-full w-fit transition-colors duration-200"
                >
                  {copy.products.all} <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
              </motion.div>

              {/* Right — 4 product thumbnails */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {products.map((product, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ duration: 0.5, delay: i * 0.08, ease: EASE }}
                    className="flex flex-col items-center gap-3"
                  >
                    <div className="relative w-full rounded-xl overflow-hidden border border-border bg-cream" style={{ aspectRatio: "1/1" }}>
                      <SitePhoto
                        place={product.place}
                        override={product.image}
                        overrideAlt={product.label}
                        fill
                        className="object-cover"
                        sizes="(max-width:640px) 50vw, 25vw"
                      />
                    </div>
                    <div className="text-center">
                      <h3 className="font-sans text-sm sm:text-xs font-semibold text-dark leading-tight">{product.label}</h3>
                      {product.sub && <p className="text-caption text-muted mt-0.5">{product.sub}</p>}
                    </div>
                  </motion.div>
                ))}
              </div>

            </div>

            <LiveProduce category={category} products={shopProducts} className="mt-14" />
          </Container>
        </section>

        {/* ══════════════════════════════════════
            WHY CHOOSE KUYASH — dark green full-width band
        ══════════════════════════════════════ */}
        <section className="bg-dark2 py-16">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1.6fr] gap-12 items-center">

              {/* Left — headline + sub */}
              <motion.div
                initial={{ opacity: 0, x: -16 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.6, ease: EASE }}
              >
                <p className="eyebrow text-on-dark-label mb-4">
                  {copy.why.eyebrow}
                </p>
                <h2
                  className="font-serif font-bold text-white leading-[1.06] mb-5"
                  style={{ fontSize: "clamp(1.8rem, 3vw, 2.6rem)" }}
                >
                  {copy.why.heading}
                </h2>
                <p className="font-sans text-sm text-white/70 leading-relaxed max-w-xs mb-8">
                  {copy.why.text}
                </p>
                <Link
                  href={ENQUIRE_HREF}
                  className="inline-flex min-h-11 items-center gap-2 border border-brand-border bg-brand-bg/10 hover:bg-brand-bg/20 text-gold font-semibold text-sm px-5 py-3 rounded-full transition-colors duration-200"
                >
                  {copy.why.partner} <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
              </motion.div>

              {/* Right — 4 value icons */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {WHY_VALUES.map((val, i) => {
                  const Icon = val.icon;
                  return (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 14 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.4, delay: i * 0.08, ease: EASE }}
                      className="flex flex-col items-center gap-3 bg-dark border border-white/8 rounded-2xl px-4 py-6 text-center hover:border-brand-border transition-colors duration-200"
                    >
                      <div className="w-12 h-12 rounded-full bg-brand/15 border border-brand-border flex items-center justify-center">
                        <Icon aria-hidden className="w-5 h-5 text-accent" />
                      </div>
                      <p className="font-sans text-xs font-semibold text-white leading-tight">{val.label}</p>
                    </motion.div>
                  );
                })}
              </div>

            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            WHO WE SERVE — left: text | right: 4 customer photos
        ══════════════════════════════════════ */}
        <section className="bg-cream py-20 border-b border-border">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.8fr] gap-14 items-center">

              {/* Left — text */}
              <motion.div {...FADE_UP}>
                <p className="eyebrow text-label mb-3">
                  {copy.serve.eyebrow}
                </p>
                <h2
                  className="font-serif font-bold text-dark leading-[1.06] mb-5"
                  style={{ fontSize: "clamp(1.7rem, 2.8vw, 2.4rem)" }}
                >
                  {copy.serve.heading}
                </h2>
                <p className="font-sans text-sm text-body leading-relaxed max-w-sm">
                  {copy.serve.text}
                </p>
              </motion.div>

              {/* Right — 4 segment photos */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {SERVE_SEGMENTS.map((seg, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ duration: 0.5, delay: i * 0.08, ease: EASE }}
                    className="relative rounded-xl overflow-hidden group"
                    style={{ aspectRatio: "3/4" }}
                  >
                    <SitePhoto
                      place={seg.place}
                      fill
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      sizes="(max-width:640px) 50vw, 25vw"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-dark/80 via-dark/20 to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3">
                      <p className="font-sans text-xs font-semibold text-white leading-tight">{seg.label}</p>
                    </div>
                  </motion.div>
                ))}
              </div>

            </div>
          </Container>
        </section>

        <FaqSection faqs={faqs} />

        {/* ══════════════════════════════════════
            CTA BANNER — full-width, scenic bg
        ══════════════════════════════════════ */}
        <section className="relative py-20 overflow-hidden bg-brand">
          {/* leaf texture layer — subtle */}
          <div
            className="absolute inset-0 opacity-10"
            style={{
              backgroundImage: `url("${photo("services.paper-crate.cta").src}")`,
              backgroundSize: "cover",
              backgroundPosition: "center bottom",
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-brand/90 to-brand/70" />

          <div className="relative z-10">
            <Container>
              <div className="flex flex-col sm:flex-row items-center justify-between gap-8">
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.55, ease: EASE }}
                >
                  <h2
                    className="font-serif font-bold text-white leading-tight mb-2"
                    style={{ fontSize: "clamp(1.4rem, 2.5vw, 2rem)" }}
                  >
                    {copy.closing.heading}
                  </h2>
                  <p className="font-sans text-sm text-white/70">
                    {copy.closing.text}
                  </p>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.55, delay: 0.1, ease: EASE }}
                  className="shrink-0"
                >
                  <Link
                    href={ENQUIRE_HREF}
                    className="inline-flex min-h-11 items-center gap-2 bg-white hover:bg-cream text-brand font-semibold text-sm px-7 py-3.5 rounded-full transition-colors duration-200"
                  >
                    {copy.closing.contact} <ArrowRight aria-hidden className="h-4 w-4" />
                  </Link>
                </motion.div>
              </div>
            </Container>
          </div>
        </section>

      </main>
  );
}
