"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, ChevronDown, Cpu } from "lucide-react";

import { ease as EASE, fadeUp, listItem } from "@kuyash/theme/tokens";
import { Container, Heading, SectionLabel } from "@kuyash/ui";

import {
  CATEGORY_LABELS,
  CROPS,
  CROP_PROCESS,
  CROP_STATS,
  DETAIL_LABELS,
  copy,
  type Crop,
} from "../../../data/service-pages/crop-vegetable-production";
import { builtInAt, recordFaqs, recordItems, recordStats, recordSteps } from "../../../lib/showcase";
import { SitePhoto } from "../../../site-photos/SitePhoto";
import type { ServicePageProps } from "../view";

import { BackLink, ENQUIRE_HREF, FaqSection, HeroVideoLink, LiveProduce, ShopLink, heroIn } from "./parts";

/**
 * Crop and vegetable production, as Ejiro designed it: a bright farmland hero
 * with its words in the top third, the crop explorer, the growing stages on
 * dark green, and a gallery in colour.
 *
 * A published record replaces the hero's words and picture, every figure, the
 * stages, the crops and the questions; the rest stays as built (CMS-7).
 */

// ─── Crop selector card ───────────────────────────────────────────────────────

function CropCard({
  crop,
  active,
  onClick,
}: {
  crop: Crop;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`group w-full text-left rounded-2xl border transition duration-200 overflow-hidden ${
        active
          ? "border-brand shadow-md ring-1 ring-brand/20"
          : "border-border hover:border-brand-border"
      }`}
    >
      <div className="relative h-28 overflow-hidden">
        <SitePhoto
          place={crop.place}
          override={crop.image}
          decorative
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          sizes="(max-width:640px) 50vw, (max-width:1024px) 33vw, 20vw"
        />
        <div
          className={`absolute inset-0 transition-colors duration-200 ${
            active ? "bg-brand/25" : "bg-dark/15 group-hover:bg-dark/25"
          }`}
        />
        <div className="absolute top-2 left-2">
          <span className="eyebrow bg-dark/65 text-white px-2 py-0.5 rounded-full backdrop-blur-sm">
            {CATEGORY_LABELS[crop.category] ?? crop.category}
          </span>
        </div>
      </div>
      <div
        className={`px-3 py-2.5 transition-colors duration-200 ${
          active ? "bg-brand-bg" : "bg-white"
        }`}
      >
        <p
          className={`font-serif font-bold text-sm leading-tight ${
            active ? "text-brand" : "text-dark"
          }`}
        >
          {crop.name}
        </p>
        {crop.tagline && (
          <p className="text-caption font-sans text-gray-600 mt-0.5 line-clamp-1 leading-snug">{crop.tagline}</p>
        )}
      </div>
    </button>
  );
}

// ─── Crop detail panel ────────────────────────────────────────────────────────

function CropDetail({ crop }: { crop: Crop }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={crop.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.3, ease: EASE }}
      >
        {/* image */}
        <div className="relative w-full aspect-video rounded-2xl overflow-hidden border border-border mb-7">
          <SitePhoto
            place={crop.place}
            override={crop.image}
            overrideAlt={crop.name}
            fill
            className="object-cover"
            sizes="(max-width:1024px) 100vw, 460px"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-dark/90 via-dark/40 to-transparent" />
          <div className="absolute bottom-0 left-0 p-5">
            <p className="eyebrow text-white mb-1">
              {CATEGORY_LABELS[crop.category]}
            </p>
            <h3
              className="font-serif font-bold text-white leading-tight"
              style={{ fontSize: "clamp(1.3rem, 2vw, 1.7rem)" }}
            >
              {crop.name}
            </h3>
          </div>
        </div>

        {/* meta row — a record's crop has none (CMS-7) */}
        {crop.season && (
        <div className="grid grid-cols-3 gap-2 mb-5">
          {[
            { label: DETAIL_LABELS.season, value: crop.season },
            {
              label: DETAIL_LABELS.cycle,
              value:
                crop.cycleWeeks < 52
                  ? `~${crop.cycleWeeks} wks`
                  : `~${Math.round(crop.cycleWeeks / 52)} yrs`,
            },
            { label: DETAIL_LABELS.yield, value: crop.yieldPerHa },
          ].map((m) => (
            <div
              key={m.label}
              className="bg-cream border border-border rounded-xl px-3 py-2.5"
            >
              <p className="eyebrow text-label mb-0.5">
                {m.label}
              </p>
              <p className="font-sans font-semibold text-dark text-xs leading-snug">
                {m.value}
              </p>
            </div>
          ))}
        </div>
        )}

        {/* description */}
        <p className="font-sans text-sm text-gray-500 leading-relaxed mb-5">
          {crop.description}
        </p>

        {/* growing notes */}
        {crop.growingNotes.length > 0 && (
        <div>
          <p className="eyebrow text-label mb-3">
            {DETAIL_LABELS.notes}
          </p>
          <ul className="space-y-2">
            {crop.growingNotes.map((note, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <CheckCircle2 aria-hidden className="w-3.5 h-3.5 text-muted shrink-0 mt-0.5" />
                <p className="font-sans text-xs text-gray-600 leading-relaxed">
                  {note}
                </p>
              </li>
            ))}
          </ul>
        </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export function CropProduction({ record, view, products }: ServicePageProps) {
  const { category } = view;
  const stats = recordStats(record, CROP_STATS, (stat) => ({ ...stat, description: "" }));
  const badge = recordStats(record, copy.intro.badge, (stat) => ({ label: stat.label, value: stat.value })).slice(0, 3);
  const tiles = recordStats(record, copy.why.tiles, (stat, i) => ({
    icon: builtInAt(copy.why.tiles, i)!.icon,
    label: stat.label,
    value: stat.value,
    note: "",
  })).slice(0, 4);
  const faqs = recordFaqs(record, [], (faq) => ({ q: faq.question, a: faq.answer }));
  const processSteps = recordSteps(record, CROP_PROCESS, (step, i) => ({
    phase: String(i + 1).padStart(2, "0"),
    title: step.title,
    description: step.text,
    icon: builtInAt(CROP_PROCESS, i)!.icon,
    duration: "",
  }));
  // A record's crop takes its built-in counterpart's family, so it shows under
  // "All Crops" and one of the family filters.
  const crops = recordItems(record, CROPS, (item, i): Crop => {
    const builtIn = builtInAt(CROPS, i)!;
    return {
      id: `record-${i}`,
      name: item.name,
      category: builtIn.category,
      season: "",
      cycleWeeks: 0,
      yieldPerHa: "",
      place: builtIn.place,
      galleryPlace: builtIn.galleryPlace,
      image: item.image,
      tagline: "",
      description: item.text,
      growingNotes: [],
    };
  });

  const [activeId, setActiveId] = useState(crops[0]!.id);
  const activeCrop = crops.find((crop) => crop.id === activeId) ?? crops[0]!;
  const [activeCategory, setActiveCategory] = useState<Crop["category"] | "all">("all");

  const categories = ["all" as const, ...new Set(crops.map((c) => c.category))];
  const filteredCrops =
    activeCategory === "all"
      ? crops
      : crops.filter((c) => c.category === activeCategory);

  return (
      <main className="min-h-screen bg-cream">

        {/* ── HERO — landscape-led, daytime, top-anchored ──────────────── */}
        {/*
          Composition: wide farmland photography, minimal overlay,
          headline sits at top-third (not bottom-anchored), reads in daylight.
          Character: bright, agricultural, grounded in the land.
          Distinct from every other page — the only hero with a light treatment.
        */}
        <section className="relative flex flex-col overflow-hidden min-h-[max(580px,88svh)]">
          <SitePhoto
            place="services.crop-vegetable.hero"
            override={view.heroImage}
            overrideAlt=""
            fill
            sizes="100vw"
            className="object-cover object-center"
            priority
          />
          {/* Very light overlay — the land should read clearly */}
          <div className="absolute inset-0 bg-gradient-to-b from-dark/60 via-dark/25 via-45% to-dark/65" />
          {/* left fade only */}
          <div className="absolute inset-0 bg-gradient-to-r from-dark/50 to-transparent to-65% max-sm:to-dark/40 max-sm:to-100%" />

          {/* back nav */}
          <div className="absolute top-24 left-0 right-0 z-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <motion.div
                {...heroIn(-10, 0, 0.5)}
              >
                <BackLink onPhoto />
              </motion.div>
            </div>
          </div>

          {/* TOP-THIRD anchor — different from every other service */}
          <div className="relative z-10 flex grow flex-col justify-start pt-40 pb-10">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
              <motion.div
                {...heroIn(32, 0.1, 0.9)}
                className="max-w-2xl"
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
                  className="font-sans text-white/90 leading-[1.9] max-w-lg mb-9"
                  style={{ fontSize: "clamp(0.9rem, 1.1vw, 1.05rem)" }}
                >
                  {record?.summary ||
                    copy.hero.lead}
                </p>
                <div className="flex flex-wrap gap-3">
                  <ShopLink category={category} className="inline-flex min-h-11 items-center gap-2 bg-brand hover:bg-brand-hover text-white font-semibold text-sm px-6 py-3.5 rounded-full transition-colors duration-200">
                    {copy.hero.shop}
                  </ShopLink>
                  <a
                    href="#crops"
                    className="inline-flex min-h-11 items-center gap-2 border border-white/30 bg-white/8 hover:bg-white/14 text-white font-semibold text-sm px-6 py-3.5 rounded-full backdrop-blur-sm transition-colors duration-200"
                  >
                    {copy.hero.explore} <ChevronDown aria-hidden className="h-4 w-4" />
                  </a>
                  <HeroVideoLink href={view.heroVideo} />
                </div>
              </motion.div>
            </div>
          </div>

          {/* Bottom label strip — different compositional anchor point */}
          <div
            className="relative z-10 border-t border-white/10 bg-dark/50 backdrop-blur-sm"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex flex-wrap items-center gap-6 py-4">
                {stats.map((s, i) => (
                  <div key={i} className="flex items-baseline gap-1.5">
                    <span className="font-serif font-bold text-white text-sm">{s.value}</span>
                    <span className="eyebrow text-on-dark-label">{s.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── STATS STRIP ──────────────────────────────────────────────── */}
        <section className="bg-dark border-b border-dark2">
          <Container>
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-dark2">
              {stats.map((stat, i) => (
                <motion.div
                  key={`${stat.label}-${i}`}
                  {...listItem(i * 0.07)}
                  className="px-4 md:px-8 py-7 md:py-10"
                >
                  <p
                    className="font-serif font-bold text-white mb-1"
                    style={{ fontSize: "clamp(1.8rem, 3vw, 2.6rem)" }}
                  >
                    {stat.value}
                  </p>
                  <p className="font-sans text-sm font-semibold text-white/70 mb-1">
                    {stat.label}
                  </p>
                  {stat.description && (
                    <p className="font-sans text-xs text-white/70 leading-relaxed">{stat.description}</p>
                  )}
                </motion.div>
              ))}
            </div>
          </Container>
        </section>

        {/* ── FARM INTRO ───────────────────────────────────────────────── */}
        <section className="bg-cream py-24 border-b border-border overflow-hidden">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center">

              {/* left — narrative */}
              <motion.div {...fadeUp()}>
                <SectionLabel>{copy.intro.eyebrow}</SectionLabel>
                <h2
                  className="font-serif font-bold text-dark leading-[1.08] mb-6"
                  style={{ fontSize: "clamp(2rem, 3.5vw, 3rem)" }}
                >
                  {copy.intro.heading}
                </h2>
                <p className="font-sans text-sm text-gray-500 leading-relaxed mb-8 max-w-md">
                  {copy.intro.text}
                </p>

                {/* three claim bars */}
                <div className="space-y-3">
                  {copy.intro.bars.map((item, i) => (
                    <motion.div
                      key={item.num}
                      {...listItem(i * 0.07)}
                      className="flex gap-4 bg-white border border-border rounded-2xl px-5 py-4 hover:border-brand-border transition-colors duration-200"
                    >
                      <div
                        className={`shrink-0 w-1 self-stretch rounded-full ${item.accent}`}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span
                            className={`eyebrow px-2 py-0.5 rounded-full text-white ${item.accent}`}
                          >
                            {item.title}
                          </span>
                          <span className="text-caption text-gray-500 tracking-widest">{item.num}</span>
                        </div>
                        <p className="font-sans text-xs text-gray-500 leading-relaxed">{item.body}</p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>

              {/* right — photo mosaic */}
              <motion.div
                initial={{ opacity: 0, x: 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.8, delay: 0.15, ease: EASE }}
                className="relative"
              >
                {/* main tall image */}
                <div className="relative aspect-[4/5] rounded-2xl overflow-hidden border border-border">
                  <SitePhoto
                    place="services.crop-vegetable.overview.main"
                    fill
                    className="object-cover object-center"
                    sizes="(max-width:1024px) 100vw, 50vw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-dark/60 via-transparent to-transparent" />
                  {/* floating stat badge */}
                  <div className="absolute bottom-5 left-3 right-3 sm:left-5 sm:right-5">
                    <div className="bg-dark/80 backdrop-blur-md border border-white/10 rounded-xl p-3 sm:p-4 flex items-center justify-between gap-1.5 sm:gap-3">
                      {badge.map((item, i) => (
                        <Fragment key={`${item.label}-${i}`}>
                          {i > 0 && <div className="h-10 w-px bg-white/10" />}
                          <div>
                            <p className="eyebrow text-on-dark-label mb-1">{item.label}</p>
                            <p className="font-serif font-bold text-white text-2xl leading-none">{item.value}</p>
                          </div>
                        </Fragment>
                      ))}
                    </div>
                  </div>
                </div>

                {/* small accent image — offset top-right */}
                <div className="absolute -top-6 -right-6 w-36 h-36 rounded-2xl overflow-hidden border-2 border-cream shadow-xl hidden lg:block">
                  <SitePhoto
                    place="services.crop-vegetable.overview.accent"
                    fill
                    className="object-cover"
                    sizes="144px"
                  />
                </div>

                {/* season indicator pill */}
                <div className="absolute -left-4 top-1/2 -translate-y-1/2 hidden lg:flex flex-col items-center gap-1">
                  <div className="bg-brand text-white rounded-full px-3 py-1.5 shadow-lg">
                    <p className="eyebrow whitespace-nowrap">{copy.intro.pills[0]}</p>
                  </div>
                  <div className="w-px h-12 bg-brand/30" />
                  <div className="bg-white border border-border rounded-full px-3 py-1.5 shadow-sm">
                    <p className="eyebrow text-label whitespace-nowrap">{copy.intro.pills[1]}</p>
                  </div>
                </div>
              </motion.div>

            </div>
          </Container>
        </section>

        {/* ── CROPS SHOWCASE ───────────────────────────────────────────── */}
        <section id="crops" className="bg-white py-24 border-b border-border">
          <Container>
            <motion.div className="mb-10" {...fadeUp()}>
              <SectionLabel>{copy.crops.eyebrow}</SectionLabel>
              <Heading>{copy.crops.heading(crops.length)}</Heading>
              <p className="font-sans text-sm text-gray-500 leading-relaxed mt-4 max-w-xl">
                {copy.crops.text}
              </p>
            </motion.div>

            {/* category filters */}
            <div className="flex gap-2 flex-wrap mb-8">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={activeCategory === cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`eyebrow min-h-11 px-4 py-2 rounded-full border transition-colors duration-200 ${
                    activeCategory === cat
                      ? "bg-brand border-brand text-white"
                      : "bg-white border-border text-gray-500 hover:border-brand-border hover:text-brand"
                  }`}
                >
                  {cat === "all" ? copy.crops.all : CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>

            {/* card grid LEFT, detail panel RIGHT */}
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_460px] gap-8 items-start">
              {/* card grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {filteredCrops.map((crop) => (
                  <CropCard
                    key={crop.id}
                    crop={crop}
                    active={activeCrop.id === crop.id}
                    onClick={() => setActiveId(crop.id)}
                  />
                ))}
              </div>

              {/* detail panel */}
              <div className="bg-cream border border-border rounded-2xl p-6 lg:sticky lg:top-24">
                <CropDetail crop={activeCrop} />
              </div>
            </div>

            <LiveProduce category={category} products={products} className="mt-16 border-t border-border pt-10" />
          </Container>
        </section>

        {/* ── FARMING PROCESS ──────────────────────────────────────────── */}
        <section className="bg-dark2 py-24 border-b border-dark/40">
          <Container>
            <motion.div className="mb-14" {...fadeUp()}>
              <SectionLabel tone="dark">{copy.process.eyebrow}</SectionLabel>
              <Heading className="text-white">{copy.process.heading}</Heading>
              <p className="font-sans text-sm text-white/70 leading-relaxed mt-4 max-w-xl">
                {copy.process.text}
              </p>
            </motion.div>

            <div className="space-y-3">
              {processSteps.map((step, i) => {
                const Icon = step.icon;
                return (
                  <motion.div
                    key={step.phase}
                    initial={{ opacity: 0, x: -16 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ duration: 0.45, delay: i * 0.06, ease: EASE }}
                    className="group flex items-start gap-4 bg-white/5 border border-white/8 hover:border-muted/40 rounded-2xl px-4 sm:px-6 py-5 transition duration-200"
                  >
                    <div className="shrink-0 flex flex-col items-center gap-1.5 pt-0.5">
                      <div className="w-10 h-10 rounded-xl bg-brand/20 border border-brand/30 group-hover:bg-brand group-hover:border-brand flex items-center justify-center transition-colors duration-200">
                        <Icon aria-hidden className="w-5 h-5 text-muted group-hover:text-white transition-colors duration-200" />
                      </div>
                      <span className="text-caption text-white/70 tracking-[0.15em]">
                        {step.phase}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3 className="font-serif font-bold text-white text-base mb-1">
                        {step.title}
                      </h3>
                      <p className="font-sans text-sm text-white/70 leading-relaxed">
                        {step.description}
                      </p>
                    </div>

                    {step.duration && (
                    <div className="shrink-0 hidden sm:block text-right">
                      <p className="eyebrow text-on-dark-label mb-0.5">
                        {copy.process.duration}
                      </p>
                      <p className="font-sans text-xs font-semibold text-white/70 whitespace-nowrap">
                        {step.duration}
                      </p>
                    </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </Container>
        </section>

        {/* ── WHY KUYASH ───────────────────────────────────────────────── */}
        <section className="bg-cream py-24 border-b border-border">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-start">

              {/* left: narrative + differentiator cards */}
              <motion.div {...fadeUp()}>
                <SectionLabel>{copy.why.eyebrow}</SectionLabel>
                <Heading>{copy.why.heading}</Heading>
                <p className="font-sans text-sm text-gray-500 leading-relaxed mt-4 mb-8 max-w-md">
                  {copy.why.text}
                </p>
                <div className="space-y-3">
                  {copy.why.cards.map((item, i) => {
                    const Icon = item.icon;
                    return (
                      <motion.div
                        key={item.title}
                        {...listItem(i * 0.06)}
                        className="flex gap-4 bg-white border border-border rounded-2xl px-5 py-4 hover:border-brand-border hover:shadow-sm transition duration-200"
                      >
                        <div className="shrink-0 w-9 h-9 rounded-xl bg-brand-bg border border-brand-border flex items-center justify-center mt-0.5">
                          <Icon aria-hidden className="w-4 h-4 text-brand" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-serif font-bold text-dark text-sm mb-1">{item.title}</p>
                          <p className="font-sans text-xs text-gray-500 leading-relaxed">{item.body}</p>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>

              {/* right: differentiator stats */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
                className="lg:pt-14"
              >
                <div className="grid grid-cols-2 gap-4 mb-6">
                  {tiles.map((item, i) => {
                    const Icon = item.icon;
                    return (
                      <motion.div
                        key={`${item.label}-${i}`}
                        {...listItem(i * 0.07)}
                        className="bg-white border border-border rounded-2xl p-5"
                      >
                        <div className="w-9 h-9 rounded-xl bg-brand-bg border border-brand-border flex items-center justify-center mb-4">
                          <Icon aria-hidden className="w-4 h-4 text-brand" />
                        </div>
                        <p
                          className="font-serif font-bold text-dark mb-0.5"
                          style={{ fontSize: "clamp(1.6rem, 2.5vw, 2rem)" }}
                        >
                          {item.value}
                        </p>
                        <p className="font-sans text-xs font-semibold text-dark mb-0.5">
                          {item.label}
                        </p>
                        <p className="font-sans text-caption text-gray-500 leading-snug">
                          {item.note}
                        </p>
                      </motion.div>
                    );
                  })}
                </div>

                {/* integrated cycle callout */}
                <div className="bg-dark rounded-2xl p-6">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-brand flex items-center justify-center shrink-0 mt-0.5">
                      <Cpu aria-hidden className="w-4 h-4 text-white" />
                    </div>
                    <div>
                      <p className="font-serif font-bold text-white text-sm mb-2">
                        {copy.why.cycle.title}
                      </p>
                      <p className="font-sans text-xs text-white/70 leading-relaxed">
                        {copy.why.cycle.text}
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </Container>
        </section>

        {/* ── GALLERY ──────────────────────────────────────────────────── */}
        <section className="bg-white py-24 border-b border-border">
          <Container>
            <motion.div className="mb-10" {...fadeUp()}>
              <SectionLabel>{copy.gallery.eyebrow}</SectionLabel>
              <Heading>{copy.gallery.heading}</Heading>
              <p className="font-sans text-sm text-gray-500 leading-relaxed mt-3 max-w-md">
                {copy.gallery.text}
              </p>
            </motion.div>

            {/* masonry-style grid: 5 col with two featured large tiles */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 auto-rows-[160px] gap-3">
              {crops.slice(0, 10).map((crop, i) => {
                const isFeatured = i === 0 || i === 5;
                return (
                  <motion.div key={crop.id} {...listItem(i * 0.04)} className={isFeatured ? "lg:row-span-2" : ""}>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveId(crop.id);
                      setActiveCategory("all");
                      // The page's own scroll behaviour, which reduced motion turns off.
                      document.getElementById("crops")?.scrollIntoView();
                    }}
                    className="group relative block h-full w-full rounded-2xl overflow-hidden border border-border hover:border-brand-border transition duration-300"
                  >
                    <SitePhoto
                      place={crop.galleryPlace}
                      override={crop.image}
                      overrideAlt=""
                      decorative
                      fill
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      sizes="(max-width:640px) 50vw,(max-width:1024px) 33vw,20vw"
                    />
                    <div className="absolute inset-0 bg-dark/0 group-hover:bg-dark/40 group-focus-visible:bg-dark/40 transition-colors duration-300" />
                    <div className="absolute inset-0 bg-gradient-to-t from-dark/80 to-transparent opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-300" />
                    <div className="absolute inset-0 flex items-end p-3">
                      <div>
                        <p className="font-serif font-bold text-white text-sm leading-tight opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-300">
                          {crop.name}
                        </p>
                        <p className="eyebrow text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-300">
                          {CATEGORY_LABELS[crop.category]}
                        </p>
                      </div>
                    </div>
                  </button>
                  </motion.div>
                );
              })}
            </div>
          </Container>
        </section>

        <FaqSection faqs={faqs} />

        {/* ── CTA ──────────────────────────────────────────────────────── */}
        <section className="relative py-28 overflow-hidden bg-dark">
          {/* background image */}
          <SitePhoto
            place="services.crop-vegetable.cta"
            decorative
            fill
            sizes="100vw"
            className="object-cover object-center opacity-25"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-dark via-dark/80 to-dark2/60" />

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
                    <ShopLink category={category} className="inline-flex min-h-11 items-center gap-2 bg-brand hover:bg-brand-hover text-white font-semibold text-sm px-7 py-3.5 rounded-full transition-colors duration-200">
                      {copy.closing.shop}
                    </ShopLink>
                    <Link
                      href={ENQUIRE_HREF}
                      className="inline-flex min-h-11 items-center gap-2 border border-white/20 bg-white/5 hover:bg-white/10 text-white font-semibold text-sm px-7 py-3.5 rounded-full backdrop-blur-sm transition-colors duration-200"
                    >
                      {copy.closing.enquire}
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
