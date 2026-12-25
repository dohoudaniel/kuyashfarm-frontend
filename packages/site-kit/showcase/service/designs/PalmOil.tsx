"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, ChevronDown } from "lucide-react";

import { ease as EASE, fadeUp, listItem } from "@kuyash/theme/tokens";
import { Container, Heading, SectionLabel, cx } from "@kuyash/ui";

import {
  DIFFERENTIATORS,
  PROCESS,
  PRODUCTS,
  STATS,
  copy,
} from "../../../data/service-pages/palm-oil-production";
import { builtInAt, recordFaqs, recordItems, recordStats, recordSteps } from "../../../lib/showcase";
import { SitePhoto } from "../../../site-photos/SitePhoto";
import { useSitePhotos } from "../../../site-photos/SitePhotosContext";
import type { ServicePageProps } from "../view";

import { BackLink, Disclosure, ENQUIRE_HREF, FaqSection, HeroVideoLink, LiveProduce, heroIn } from "./parts";

/**
 * Palm oil production, as Ejiro designed it: a dark editorial panel beside
 * warm photography, the value chain as a wheel of three photographs, and the
 * milling stages as an accordion. Sold by enquiry, not in the shop, unless a
 * record gives the page a shop category.
 *
 * A published record replaces the hero's words and picture, every figure, the
 * stages, the products and the questions; the rest, the wheel included, stays
 * as built (CMS-7).
 */

export function PalmOil({ record, view, products: shopProducts }: ServicePageProps) {
  const [openStep, setOpenStep] = useState<number | null>(0);

  const { category } = view;
  // The value chain wheel paints photographs into SVG patterns (CMS-8).
  const photo = useSitePhotos();
  const stats = recordStats(record, STATS, (stat) => ({ ...stat, note: "" }));
  const badge = recordStats(record, [copy.hero.badge], (stat) => ({ value: stat.value, label: stat.label }))[0]!;
  const faqs = recordFaqs(record, [], (faq) => ({ q: faq.question, a: faq.answer }));
  const processSteps = recordSteps(record, PROCESS, (step, i) => ({
    phase: String(i + 1).padStart(2, "0"),
    title: step.title,
    duration: "",
    icon: builtInAt(PROCESS, i)!.icon,
    description: step.text,
  }));
  const products = recordItems(record, PRODUCTS, (item, i) => ({
    name: item.name,
    tag: "",
    description: item.text,
    specs: [],
    place: builtInAt(PRODUCTS, i)!.place,
    override: item.image,
  }));

  return (
      <main className="min-h-screen bg-cream">

        {/* ══════════════════════════════════════
            01 — HERO — amber editorial split
            Left: dark panel with process chain summary + headline.
            Right: warm product photography.
            Character: industrial precision, amber warmth.
            Distinct from: Livestock (panorama), Poultry (dark split, left text),
                           Fish (bottom-anchor + stats), Crop (light overlay landscape).
        ══════════════════════════════════════ */}
        <section className="relative overflow-hidden min-h-[580px]">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] min-h-[580px]">

            {/* LEFT — dark editorial panel with amber warmth */}
            <div
              className="relative z-10 flex flex-col justify-center px-6 sm:px-10 lg:px-14 py-28 lg:py-20"
              style={{
                background:
                  "linear-gradient(135deg, color-mix(in srgb, var(--dark2) 25%, var(--dark)) 0%, var(--dark2) 60%, color-mix(in srgb, var(--dark2) 20%, var(--dark)) 100%)",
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
                  style={{ fontSize: "clamp(2.2rem, 3.5vw, 3.6rem)" }}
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
                  className="font-sans text-white/70 leading-[1.85] max-w-sm mb-10"
                  style={{ fontSize: "clamp(0.875rem, 1.1vw, 1rem)" }}
                >
                  {record?.summary || copy.hero.lead}
                </p>
                <div className="flex flex-wrap gap-3">
                  <a
                    href="#value-chain"
                    className="inline-flex min-h-11 items-center gap-2 bg-gold hover:bg-gold/90 text-dark font-semibold text-sm px-6 py-3.5 rounded-full transition-colors duration-200"
                  >
                    {copy.hero.chain} <ChevronDown aria-hidden className="h-4 w-4" />
                  </a>
                  <Link
                    href={ENQUIRE_HREF}
                    className="inline-flex min-h-11 items-center gap-2 border border-white/25 bg-white/5 hover:bg-white/10 text-white font-semibold text-sm px-6 py-3.5 rounded-full backdrop-blur-sm transition-colors duration-200"
                  >
                    {copy.hero.enquire}
                  </Link>
                  <HeroVideoLink href={view.heroVideo} />
                </div>
              </motion.div>

              {/* Value chain summary strip */}
              <motion.div
                {...heroIn(16, 0.5, 0.6)}
                className="mt-12 pt-8 border-t border-white/10"
              >
                <p className="eyebrow text-on-dark-label mb-4">{copy.hero.chainTitle}</p>
                <div className="flex flex-wrap items-center gap-2">
                  {copy.hero.chainSteps.map((step, i, arr) => (
                    <span key={step} className="flex items-center gap-2">
                      <span className="font-sans text-caption font-medium text-white/70">{step}</span>
                      {i < arr.length - 1 && <span aria-hidden className="text-gold/40 text-xs">→</span>}
                    </span>
                  ))}
                </div>
              </motion.div>
            </div>

            {/* RIGHT — warm photography */}
            <div
              className="relative min-h-[360px] lg:min-h-0 overflow-hidden"
            >
              <SitePhoto
                place="services.palm-oil.hero"
                override={view.heroImage}
            overrideAlt=""
                fill
                priority
                className="object-cover object-center"
                sizes="(max-width:1024px) 100vw, 55vw"
              />
              {/* amber warmth overlay */}
              <div className="absolute inset-0 bg-gradient-to-r from-[color-mix(in_srgb,var(--earth-brown)_12%,var(--dark))]/60 to-transparent to-40%" />
              <div className="absolute inset-0 bg-gradient-to-t from-dark/50 to-transparent to-50%" />
              {/* stat badge bottom-right */}
              <motion.div
                {...heroIn(12, 0.6, 0.6)}
                className="absolute bottom-6 right-6 z-10 bg-dark/80 backdrop-blur-sm border border-gold/20 rounded-2xl px-5 py-4"
              >
                <p className="font-serif font-bold text-gold text-2xl leading-none mb-0.5">{badge.value}</p>
                <p className="eyebrow text-on-dark-label">{badge.label}</p>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ══════════════════════════════════════
            02 — STATS STRIP
        ══════════════════════════════════════ */}
        <section className="bg-dark border-b border-dark2">
          <Container>
            <div className="grid grid-cols-2 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none divide-x divide-y lg:divide-y-0 divide-dark2">
              {stats.map((s, i) => (
                <motion.div
                  key={`${s.label}-${i}`}
                  {...listItem(i * 0.07)}
                  className="px-4 md:px-8 py-7 md:py-10"
                >
                  <p
                    className="font-serif font-bold text-white mb-1"
                    style={{ fontSize: "clamp(1.8rem, 3vw, 2.6rem)" }}
                  >
                    {s.value}
                  </p>
                  <p className="font-sans text-sm font-semibold text-white/70 mb-0.5">{s.label}</p>
                  {s.note && <p className="font-sans text-xs text-white/70">{s.note}</p>}
                </motion.div>
              ))}
            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            03 — INTRODUCING KUYASH PALM OIL
        ══════════════════════════════════════ */}
        <section className="bg-white py-24 border-b border-border">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
              <motion.div {...fadeUp()}>
                <SectionLabel>{copy.operation.eyebrow}</SectionLabel>
                <Heading>{copy.operation.heading}</Heading>
                <p className="font-sans text-sm text-gray-500 leading-relaxed mt-5 mb-6 max-w-md">
                  {copy.operation.text[0]}
                </p>
                <p className="font-sans text-sm text-gray-500 leading-relaxed max-w-md">
                  {copy.operation.text[1]}
                </p>
                <div className="mt-8 flex flex-col gap-3">
                  {copy.operation.points.map((item, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <CheckCircle2 aria-hidden className="w-4 h-4 text-muted shrink-0" />
                      <p className="font-sans text-sm text-gray-600">{item}</p>
                    </div>
                  ))}
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.7, delay: 0.1, ease: EASE }}
                className="relative"
              >
                <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-border">
                  <SitePhoto
                    place="services.palm-oil.intro"
                    fill
                    className="object-cover"
                    sizes="(max-width:1024px) 100vw, 50vw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-dark/50 via-transparent to-transparent" />
                  <div className="absolute bottom-0 left-0 p-6">
                    <p className="eyebrow text-on-dark-label mb-1">
                      {copy.operation.place}
                    </p>
                    <p className="font-serif font-bold text-white text-sm">
                      {copy.operation.caption}
                    </p>
                  </div>
                </div>
                {/* floating accent card */}
                <div className="absolute -bottom-6 -left-6 hidden lg:block bg-dark rounded-2xl px-6 py-5 shadow-xl">
                  <p className="eyebrow text-on-dark-label mb-1">{copy.operation.float.label}</p>
                  <p className="font-serif font-bold text-white text-sm">{copy.operation.float.value}</p>
                </div>
              </motion.div>
            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            04 — INTEGRATED VALUE CHAIN WHEEL
        ══════════════════════════════════════ */}
        <section id="value-chain" className="bg-cream py-24 border-b border-border overflow-hidden">
          <Container>

            {/* ── section heading — centred ── */}
            <motion.div className="text-center mb-16 max-w-2xl mx-auto" {...fadeUp()}>
              <SectionLabel>{copy.chain.eyebrow}</SectionLabel>
              <Heading>{copy.chain.heading}</Heading>
              <p className="font-sans text-sm text-gray-500 leading-relaxed mt-4">
                {copy.chain.text}
              </p>
            </motion.div>

            {/* ── body: callouts LEFT — wheel RIGHT ── */}
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_540px] gap-10 xl:gap-16 items-center">

              {/* ── LEFT: numbered callouts ── */}
              <motion.div
                initial={{ opacity: 0, x: -24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.7, ease: EASE }}
                className="space-y-0 divide-y divide-border"
              >
                {copy.chain.stages.map((item, i) => (
                  <motion.div
                    key={item.num}
                    {...listItem(i * 0.12)}
                    className="flex items-start gap-6 py-7"
                  >
                    {/* left accent bar */}
                    <div
                      className={`shrink-0 w-1 self-stretch rounded-full ${item.accent}`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        <span
                          className={`eyebrow px-2.5 py-1 rounded-full text-white ${item.accent}`}
                        >
                          {item.label}
                        </span>
                        <span className="text-caption text-gray-500 tracking-widest">{item.num}</span>
                      </div>
                      <h3 className="font-serif font-bold text-dark text-[1.05rem] mb-2 leading-snug">{item.title}</h3>
                      <p className="font-sans text-sm text-gray-500 leading-relaxed">{item.body}</p>
                    </div>
                  </motion.div>
                ))}
              </motion.div>

              {/* ── RIGHT: circular wheel ── */}
              <motion.div
                initial={{ opacity: 0, scale: 0.93, rotate: -4 }}
                whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.9, delay: 0.15, ease: EASE }}
                className="flex items-center justify-center"
              >
                <div className="relative w-full max-w-[540px] aspect-square">
                  <svg
                    viewBox="0 0 540 540"
                    className="w-full h-full drop-shadow-xl"
                    role="img"
                    aria-label={copy.chain.wheel.label}
                  >
                    <defs>
                      {/*
                        Photos mapped via userSpaceOnUse so coordinates match
                        the 540×540 viewBox directly — centred at (270,270).
                        Each image fills the full circle area; the clipPath
                        cuts each one to its pie segment.
                      */}

                      {/* ── clip paths (pie thirds, r=232) ── */}
                      {/* Upstream: top-right third  — 270° → 30° (clock) */}
                      <clipPath id="vc-clip-up">
                        <path d="M270,270 L270,38 A232,232 0 0,1 469,386 Z" />
                      </clipPath>
                      {/* Processing: bottom third — 30° → 150° */}
                      <clipPath id="vc-clip-pr">
                        <path d="M270,270 L469,386 A232,232 0 0,1 71,386 Z" />
                      </clipPath>
                      {/* Downstream: top-left third — 150° → 270° */}
                      <clipPath id="vc-clip-dn">
                        <path d="M270,270 L71,386 A232,232 0 0,1 270,38 Z" />
                      </clipPath>

                      {/* ── photo fills — userSpaceOnUse, centred in circle ── */}
                      {/* Upstream: green plantation / field at sunrise — warm green */}
                      <pattern id="vc-img-up" patternUnits="userSpaceOnUse" x="38" y="38" width="464" height="464">
                        <image
                          href={photo("services.palm-oil.value-chain.upstream").src}
                          x="0" y="0" width="464" height="464"
                          preserveAspectRatio="xMidYMid slice"
                        />
                      </pattern>
                      {/* Processing: dark seed/grain texture — deep warm brown */}
                      <pattern id="vc-img-pr" patternUnits="userSpaceOnUse" x="38" y="38" width="464" height="464">
                        <image
                          href={photo("services.palm-oil.value-chain.processing").src}
                          x="0" y="0" width="464" height="464"
                          preserveAspectRatio="xMidYMid slice"
                        />
                      </pattern>
                      {/* Downstream: golden oil / amber bottle — warm honey tones */}
                      <pattern id="vc-img-dn" patternUnits="userSpaceOnUse" x="38" y="38" width="464" height="464">
                        <image
                          href={photo("services.palm-oil.value-chain.downstream").src}
                          x="0" y="0" width="464" height="464"
                          preserveAspectRatio="xMidYMid slice"
                        />
                      </pattern>

                      {/* ── colour overlays as separate <rect> clipped — painted after photo ── */}

                    </defs>

                    {/* ── BACKGROUND disc ── */}
                    <circle cx="270" cy="270" r="270" fill="var(--brand-bg)" />

                    {/* ── UPSTREAM segment (top-right, 270°→30°) ── */}
                    <path d="M270,270 L270,38 A232,232 0 0,1 469,386 Z"
                      fill="url(#vc-img-up)" />
                    {/* brand-green overlay — moderate, lets warm field tones show */}
                    <path d="M270,270 L270,38 A232,232 0 0,1 469,386 Z"
                      fill="var(--brand)" fillOpacity="0.50" />

                    {/* ── PROCESSING segment (bottom, 30°→150°) ── */}
                    <path d="M270,270 L469,386 A232,232 0 0,1 71,386 Z"
                      fill="url(#vc-img-pr)" />
                    {/* near-black overlay — maximum dark, clearly distinct from flanking segments */}
                    <path d="M270,270 L469,386 A232,232 0 0,1 71,386 Z"
                      fill="var(--dark)" fillOpacity="0.65" />

                    {/* ── DOWNSTREAM segment (top-left, 150°→270°) ── */}
                    <path d="M270,270 L71,386 A232,232 0 0,1 270,38 Z"
                      fill="url(#vc-img-dn)" />
                    {/* light muted-green overlay — amber/gold photo still reads through */}
                    <path d="M270,270 L71,386 A232,232 0 0,1 270,38 Z"
                      fill="var(--muted)" fillOpacity="0.38" />

                    {/* ── Divider spokes — white hairlines from hub to rim ── */}
                    <line x1="270" y1="270" x2="270" y2="38"
                      stroke="white" strokeWidth="1.5" strokeOpacity="0.55" />
                    <line x1="270" y1="270" x2="469" y2="386"
                      stroke="white" strokeWidth="1.5" strokeOpacity="0.55" />
                    <line x1="270" y1="270" x2="71" y2="386"
                      stroke="white" strokeWidth="1.5" strokeOpacity="0.55" />

                    {/* ── Segment labels — group-rotate so text stays readable ── */}
                    {/*
                      Strategy: rotate the whole <g> around the SVG centre (270,270)
                      so a text element placed at (270, 108) ends up in the right wedge,
                      then counter-rotate the text itself so it stays upright.
                      r=140 from centre → y=270-140=130 when "pointing up".
                    */}
                    {/*
                      Segment mid-angles in SVG convention (0°=right, cw):
                        Upstream:   330°  — top-right
                        Processing:  90°  — bottom
                        Downstream: 210°  — top-left

                      Text is placed at (270, 108) = r=162 (clear of the hub at our 12px floor) pointing straight up (SVG 270°).
                      To move it to target angle T: group-rotate by (T - 270°), counter-rotate text by -(T - 270°).
                        Upstream:    rotate(60,  270,270) / rotate(-60,  270,108)
                        Processing:  rotate(180, 270,270) / rotate(-180, 270,108)
                        Downstream:  rotate(300, 270,270) / rotate(-300, 270,108)
                    */}
                    <g transform="rotate(60, 270, 270)">
                      <text x="270" y="108" textAnchor="middle"
                        transform="rotate(-60, 270, 108)"
                        className="font-sans text-[20px] font-semibold tracking-normal sm:text-[14px] sm:tracking-[1.5px]"
                        fill="white">{copy.chain.wheel.upstream}</text>
                    </g>

                    <g transform="rotate(180, 270, 270)">
                      <text x="270" y="108" textAnchor="middle"
                        transform="rotate(-180, 270, 108)"
                        className="font-sans text-[20px] font-semibold tracking-normal sm:text-[14px] sm:tracking-[1.5px]"
                        fill="white">{copy.chain.wheel.processing}</text>
                    </g>

                    <g transform="rotate(300, 270, 270)">
                      <text x="270" y="108" textAnchor="middle"
                        transform="rotate(-300, 270, 108)"
                        className="font-sans text-[20px] font-semibold tracking-normal sm:text-[14px] sm:tracking-[1.5px]"
                        fill="white">{copy.chain.wheel.downstream}</text>
                    </g>

                    {/* ── Outer rim rings ── */}
                    <circle cx="270" cy="270" r="232"
                      fill="none" stroke="white" strokeWidth="1.5" strokeOpacity="0.25" />
                    <circle cx="270" cy="270" r="246"
                      fill="none" stroke="var(--brand-border)" strokeWidth="1.5" />
                    <circle cx="270" cy="270" r="258"
                      fill="none" stroke="var(--brand-border)" strokeWidth="1" strokeDasharray="3 8" strokeOpacity="0.5" />


                    {/* ── Centre hub ── */}
                    <circle cx="270" cy="270" r="104"
                      fill="none" stroke="var(--brand)" strokeWidth="14" strokeOpacity="0.15" />
                    <circle cx="270" cy="270" r="92" fill="var(--dark)" />
                    <circle cx="270" cy="270" r="92"
                      fill="none" stroke="white" strokeWidth="1" strokeOpacity="0.1" />

                    {/* hub text */}
                    <text x="270" y="250"
                      textAnchor="middle"
                      className="font-serif text-[20px] font-bold sm:text-[12.5px]" fill="var(--color-on-dark-label)" letterSpacing="2"
                    >{copy.chain.wheel.hub[0]}</text>
                    <text x="270" y="276"
                      textAnchor="middle"
                      className="font-serif text-[24px] font-bold sm:text-[16px]" fill="white"
                    >{copy.chain.wheel.hub[1]}</text>
                    <line x1="238" y1="284" x2="302" y2="284"
                      stroke="white" strokeWidth="0.8" strokeOpacity="0.2" />
                    <text x="270" y="306"
                      textAnchor="middle"
                      className="font-sans text-[20px] font-semibold sm:text-[12.5px]" fill="var(--color-on-dark-label)" letterSpacing="1"
                    >{copy.chain.wheel.hub[2]}</text>
                  </svg>
                </div>
              </motion.div>

            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            05 — PRODUCTION PROCESS ACCORDION
        ══════════════════════════════════════ */}
        <section className="bg-cream py-24 border-b border-border">
          <Container>
            <motion.div className="mb-14" {...fadeUp()}>
              <SectionLabel>{copy.process.eyebrow}</SectionLabel>
              <Heading>{copy.process.heading}</Heading>
              <p className="font-sans text-sm text-gray-500 leading-relaxed mt-4 max-w-xl">
                {copy.process.text(processSteps.length)}
              </p>
            </motion.div>

            <div className="space-y-3">
              {processSteps.map((step, i) => {
                const Icon = step.icon;
                const isOpen = openStep === i;
                return (
                  <motion.div
                    key={step.phase}
                    initial={{ opacity: 0, x: -16 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ duration: 0.45, delay: i * 0.06, ease: EASE }}
                    className={`rounded-2xl border transition duration-200 overflow-hidden ${
                      isOpen ? "border-brand-border" : "border-border hover:border-brand-border"
                    }`}
                  >
                    <Disclosure
                      open={isOpen}
                      onToggle={() => setOpenStep(isOpen ? null : i)}
                      buttonClassName="flex items-start gap-4 bg-white px-5 sm:px-7 py-5"
                      panelClassName="bg-cream border-t border-border px-5 py-5 pl-[76px] sm:px-7"
                      header={
                        <>
                          <span className="shrink-0 flex flex-col items-center gap-1.5 pt-0.5">
                            <span
                              className={cx(
                                "w-10 h-10 rounded-xl border flex items-center justify-center transition-colors duration-200",
                                isOpen ? "bg-brand border-brand" : "bg-brand-bg border-brand-border",
                              )}
                            >
                              <Icon
                                aria-hidden
                                className={cx("w-5 h-5 transition-colors duration-200", isOpen ? "text-white" : "text-brand")}
                              />
                            </span>
                            <span className="text-caption text-muted tracking-[0.15em]">{step.phase}</span>
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="block font-serif font-bold text-dark text-base leading-tight">{step.title}</span>
                            {step.duration && (
                              <span className="block font-sans text-sm sm:text-xs text-muted mt-0.5">{step.duration}</span>
                            )}
                          </span>
                          <ChevronDown
                            aria-hidden
                            className={cx("shrink-0 w-4 h-4 text-muted transition-transform duration-200 mt-1", isOpen && "rotate-180")}
                          />
                        </>
                      }
                    >
                      <p className="font-sans text-sm text-gray-500 leading-relaxed">{step.description}</p>
                    </Disclosure>
                  </motion.div>
                );
              })}
            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            06 — PRODUCTS
        ══════════════════════════════════════ */}
        <section className="bg-white py-24 border-b border-border">
          <Container>
            <motion.div className="mb-12" {...fadeUp()}>
              <SectionLabel>{copy.products.eyebrow}</SectionLabel>
              <Heading>{copy.products.heading}</Heading>
              <p className="font-sans text-sm text-gray-500 leading-relaxed mt-4 max-w-xl">
                {copy.products.text(products.length)}
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {products.map((product, i) => (
                <motion.div
                  key={product.name}
                  {...listItem(i * 0.08)}
                  className="group bg-cream border border-border hover:border-brand-border rounded-2xl overflow-hidden transition duration-200"
                >
                  <div className="relative h-48 overflow-hidden">
                    <SitePhoto
                      place={product.place}
                      override={product.override}
                      overrideAlt={product.name}
                      fill
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      sizes="(max-width:768px) 100vw, 33vw"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-dark/60 to-transparent" />
                    {/* a record's product has no tag (CMS-7) */}
                    {product.tag && (
                    <span className="absolute top-3 left-3 eyebrow bg-dark/65 backdrop-blur-sm text-white px-2.5 py-1 rounded-full">
                      {product.tag}
                    </span>
                    )}
                  </div>
                  <div className="p-6">
                    <h3 className="font-serif font-bold text-dark text-base mb-2">{product.name}</h3>
                    <p className="font-sans text-xs text-gray-500 leading-relaxed mb-5">{product.description}</p>
                    {product.specs.length > 0 && (
                    <ul className="space-y-1.5 mb-6">
                      {product.specs.map((spec) => (
                        <li key={spec} className="flex items-center gap-2">
                          <div className="w-1 h-1 rounded-full bg-muted shrink-0" />
                          <p className="eyebrow text-label">{spec}</p>
                        </li>
                      ))}
                    </ul>
                    )}
                    <Link
                      href={ENQUIRE_HREF}
                      aria-label={`${copy.products.enquire} about ${product.name}`}
                      className="inline-flex min-h-11 items-center gap-2 text-brand hover:text-brand-hover font-semibold text-xs font-sans transition-colors duration-200"
                    >
                      {copy.products.enquire} <ArrowRight aria-hidden className="h-3 w-3" />
                    </Link>
                  </div>
                </motion.div>
              ))}
            </div>

            <LiveProduce category={category} products={shopProducts} className="mt-14" />
          </Container>
        </section>

        {/* ══════════════════════════════════════
            07 — WHY KUYASH
        ══════════════════════════════════════ */}
        <section className="bg-cream py-24 border-b border-border">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-start">

              <motion.div {...fadeUp()}>
                <SectionLabel>{copy.why.eyebrow}</SectionLabel>
                <Heading>{copy.why.heading}</Heading>
                <p className="font-sans text-sm text-gray-500 leading-relaxed mt-4 mb-8 max-w-md">
                  {copy.why.text}
                </p>
                <div className="space-y-4">
                  {DIFFERENTIATORS.map((d, i) => {
                    const Icon = d.icon;
                    return (
                      <motion.div
                        key={d.title}
                        {...listItem(i * 0.06)}
                        className="flex items-start gap-4 bg-white border border-border rounded-2xl px-5 py-5"
                      >
                        <div className="w-9 h-9 rounded-xl bg-brand-bg border border-brand-border flex items-center justify-center shrink-0 mt-0.5">
                          <Icon aria-hidden className="w-4 h-4 text-brand" />
                        </div>
                        <div>
                          <h3 className="font-serif font-bold text-dark text-sm mb-1">{d.title}</h3>
                          <p className="font-sans text-xs text-gray-500 leading-relaxed">{d.body}</p>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>

              {/* photo stack */}
              <motion.div
                initial={{ opacity: 0, x: 24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.7, delay: 0.1, ease: EASE }}
                className="lg:pt-14 space-y-4"
              >
                <div className="relative aspect-[16/9] rounded-2xl overflow-hidden border border-border">
                  <SitePhoto
                    place="services.palm-oil.why.wide"
                    fill
                    className="object-cover"
                    sizes="(max-width:1024px) 100vw, 50vw"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="relative aspect-square rounded-2xl overflow-hidden border border-border">
                    <SitePhoto
                      place="services.palm-oil.why.left"
                      fill
                      className="object-cover"
                      sizes="25vw"
                    />
                  </div>
                  <div className="relative aspect-square rounded-2xl overflow-hidden border border-border">
                    <SitePhoto
                      place="services.palm-oil.why.right"
                      fill
                      className="object-cover"
                      sizes="25vw"
                    />
                  </div>
                </div>
              </motion.div>

            </div>
          </Container>
        </section>

        <FaqSection faqs={faqs} />

        {/* ══════════════════════════════════════
            08 — CTA
        ══════════════════════════════════════ */}
        <section className="relative py-28 overflow-hidden bg-dark">
          <SitePhoto
            place="services.palm-oil.cta"
            decorative
            fill
            sizes="100vw"
            className="object-cover object-center opacity-20"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-dark via-dark/85 to-dark2/60" />

          <div className="relative z-10">
            <Container>
              <div className="max-w-2xl">
                <motion.div {...fadeUp()}>
                  <SectionLabel tone="dark">{copy.closing.eyebrow}</SectionLabel>
                  <h2
                    className="font-serif font-bold text-white leading-[1.06] mb-5"
                    style={{ fontSize: "clamp(2rem, 4vw, 3.4rem)" }}
                  >
                    {copy.closing.heading[0]}<br />
                    <span className="text-white/70">{copy.closing.heading[1]}</span>
                  </h2>
                  <p className="font-sans text-white/70 text-sm leading-relaxed max-w-md mb-10">
                    {copy.closing.text}
                  </p>
                  <div className="flex flex-col sm:flex-row items-start gap-3">
                    <Link
                      href={ENQUIRE_HREF}
                      className="inline-flex min-h-11 items-center gap-2 bg-brand hover:bg-brand-hover text-white font-semibold text-sm px-7 py-3.5 rounded-full transition-colors duration-200"
                    >
                      {copy.closing.enquire} <ArrowRight aria-hidden className="h-4 w-4" />
                    </Link>
                    <Link
                      href={category ? `/shop/${category.slug}` : "/shop"}
                      className="inline-flex min-h-11 items-center gap-2 border border-white/20 bg-white/5 hover:bg-white/10 text-white font-semibold text-sm px-7 py-3.5 rounded-full backdrop-blur-sm transition-colors duration-200"
                    >
                      {copy.closing.shop}
                    </Link>
                  </div>
                </motion.div>
              </div>
            </Container>
          </div>
        </section>

      </main>
  );
}
