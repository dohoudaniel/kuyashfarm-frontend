"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { SitePhoto } from "@/components/site-photos/SitePhoto";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  CheckCircle2,
  Sprout,
  Sun,
  Droplets,
  BarChart3,
  Package,
  Cpu,
} from "lucide-react";
import {
  CROPS,
  CROP_PROCESS,
  CROP_BENEFITS,
  CROP_STATS,
  type Crop,
} from "@/lib/data/crop-production";
import { ease as EASE, fadeUp as _fadeUp, listItem } from "@/lib/tokens";
import { Container, SectionLabel, Heading } from "@/components/ui";
import { useShowcaseRecord } from "@/components/showcase/ShowcaseContext";
import { builtInAt, recordItems, recordStats, recordSteps } from "@/lib/showcase";
import { useStoreConfig } from "@/components/contact/StoreConfigContext";
import { farmFacts } from "@/lib/facts";

const EASE_ARR = EASE;
const fadeUp = (delay = 0) => _fadeUp(delay);

const CATEGORY_LABELS: Record<string, string> = {
  "field-crops": "Field Crops",
  "vegetables": "Vegetables",
  "fruits": "Fruits",
};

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
      onClick={onClick}
      className={`group w-full text-left rounded-2xl border transition-all duration-200 overflow-hidden ${
        active
          ? "border-brand shadow-md ring-1 ring-brand/20"
          : "border-border hover:border-brand-border"
      }`}
    >
      <div className="relative h-28 overflow-hidden">
        <SitePhoto
          place={crop.place}
          override={crop.image}
          overrideAlt={crop.name}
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
        <p className="text-caption font-sans text-gray-600 mt-0.5 line-clamp-1 leading-snug">
          {crop.tagline}
        </p>
      </div>
    </button>
  );
}

// ─── Crop detail panel ────────────────────────────────────────────────────────

function CropDetail({ crop }: { crop: Crop }) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={crop.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.3, ease: EASE_ARR }}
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
            priority
          />
          <div className="absolute inset-0 bg-linear-to-t from-dark/60 via-transparent to-transparent" />
          <div className="absolute bottom-0 left-0 p-5">
            <p className="eyebrow text-on-dark-label mb-1">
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
            { label: "Season", value: crop.season },
            {
              label: "Cycle",
              value:
                crop.cycleWeeks < 52
                  ? `~${crop.cycleWeeks} wks`
                  : `~${Math.round(crop.cycleWeeks / 52)} yrs`,
            },
            { label: "Yield / ha", value: crop.yieldPerHa },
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
            Growing Notes
          </p>
          <ul className="space-y-2">
            {crop.growingNotes.map((note, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-muted shrink-0 mt-0.5" />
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

export default function CropProductionPage() {
  // A published record replaces the hero's words and picture, the stats, the
  // growing process and the crop showcase; the rest of the page stays as
  // built (CMS-7). A record's crop takes its built-in counterpart's category,
  // so it shows under "All Crops" and one category tab.
  const record = useShowcaseRecord();
  // Farm-wide figures come from the facts staff fill in (HN-5): the size in
  // the heading, the area in use in the badge and the stats. Each is left out
  // when it is not set. The crop figures stay until step 4's template.
  const { farmSize, areaInUse } = farmFacts(useStoreConfig());
  const builtInStats = areaInUse
    ? [
        CROP_STATS[0]!,
        { value: areaInUse.value, label: "Hectares in use", description: "Across the whole farm" },
        ...CROP_STATS.slice(1),
      ]
    : CROP_STATS;
  const stats = recordStats(record, builtInStats, (stat) => ({ ...stat, description: "" }));
  const processSteps = recordSteps(record, CROP_PROCESS, (step, i) => ({
    phase: String(i + 1).padStart(2, "0"),
    title: step.title,
    description: step.text,
    icon: builtInAt(CROP_PROCESS, i)!.icon,
    duration: "",
  }));
  const crops = recordItems(record, CROPS, (item, i): Crop => {
    const builtIn = builtInAt(CROPS, i)!;
    return {
      id: `record-${i}`,
      name: item.name,
      category: builtIn.category,
      season: "",
      cycleWeeks: 0,
      yieldPerHa: "",
      icon: "",
      place: builtIn.place,
      galleryPlace: builtIn.galleryPlace,
      image: item.image,
      tagline: "",
      description: item.text,
      growingNotes: [],
      shopHref: builtIn.shopHref,
    };
  });

  const [activeCrop, setActiveCrop] = useState<Crop>(crops[0]);
  const [activeCategory, setActiveCategory] = useState<string>("all");

  const categories = [
    "all",
    ...Array.from(new Set(crops.map((c) => c.category))),
  ];
  const filteredCrops =
    activeCategory === "all"
      ? crops
      : crops.filter((c) => c.category === activeCategory);

  return (
    <>
      <main className="min-h-screen bg-cream">

        {/* ── HERO — landscape-led, daytime, top-anchored ──────────────── */}
        {/*
          Composition: wide farmland photography, minimal overlay (30%),
          headline sits at top-third (not bottom-anchored), reads in daylight.
          Character: bright, agricultural, grounded in the land.
          Distinct from every other page — the only hero with a light treatment.
        */}
        <section className="relative overflow-hidden min-h-[580px] h-[88vh]">
          <SitePhoto
            place="services.crop-vegetable.hero"
            override={record?.hero_image}
            fill
            className="object-cover object-center"
            priority
          />
          {/* Very light overlay — the land should read clearly */}
          <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, rgba(8,15,10,0.60) 0%, rgba(8,15,10,0.25) 45%, rgba(8,15,10,0.65) 100%)" }} />
          {/* left fade only */}
          <div className="absolute inset-0 bg-linear-to-r from-dark/30 to-transparent" />

          {/* back nav */}
          <div className="absolute top-24 left-0 right-0 z-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: EASE_ARR }}
              >
                <Link
                  href="/#services"
                  className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2.5 font-sans text-sm text-white backdrop-blur-md hover:bg-white/10 transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" /> All Services
                </Link>
              </motion.div>
            </div>
          </div>

          {/* TOP-THIRD anchor — different from every other service */}
          <div className="absolute inset-0 z-10 flex flex-col justify-start pt-40 pb-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
              <motion.div
                initial={{ opacity: 0, y: 32 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.9, delay: 0.1, ease: EASE_ARR }}
                className="max-w-2xl"
              >
                <p className="eyebrow text-on-dark-label mb-5">
                  Crop & Vegetable Production · Nasarawa State, Nigeria
                </p>
                <h1
                  className="font-serif font-bold text-white leading-[1.03] mb-6"
                  style={{ fontSize: "clamp(2.4rem, 4vw, 3.8rem)" }}
                >
                  {record ? (
                    record.title
                  ) : (
                    <>
                      {farmSize && (
                        <>
                          {farmSize.amount}.<br />
                        </>
                      )}
                      <span className="text-gold">Ten Crops. One System.</span>
                    </>
                  )}
                </h1>
                <p
                  className="font-sans text-white/70 leading-[1.9] max-w-lg mb-9"
                  style={{ fontSize: "clamp(0.9rem, 1.1vw, 1.05rem)" }}
                >
                  {record?.summary ||
                    "Grains, vegetables and fruits grown on integrated land in Nasarawa — drip-irrigated, sensor-monitored and dispatched cold-chain within 24 hours of harvest."}
                </p>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/shop/vegetables"
                    className="inline-flex items-center gap-2 bg-brand hover:bg-brand-hover text-white font-semibold text-sm px-6 py-3.5 rounded-full transition-colors duration-200"
                  >
                    Shop Our Produce <ArrowRight className="h-4 w-4" />
                  </Link>
                  <a
                    href="#crops"
                    className="inline-flex items-center gap-2 border border-white/30 bg-white/8 hover:bg-white/14 text-white font-semibold text-sm px-6 py-3.5 rounded-full backdrop-blur-sm transition-colors duration-200"
                  >
                    Explore Crops <ChevronDown className="h-4 w-4" />
                  </a>
                </div>
              </motion.div>
            </div>
          </div>

          {/* Bottom label strip — different compositional anchor point */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
            className="absolute bottom-0 left-0 right-0 z-10 border-t border-white/10 bg-dark/50 backdrop-blur-sm"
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
          </motion.div>
        </section>

        {/* ── STATS STRIP ──────────────────────────────────────────────── */}
        <section className="bg-dark border-b border-dark2">
          <Container>
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-dark2">
              {stats.map((stat, i) => (
                <motion.div
                  key={stat.label}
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
                  <p className="font-sans text-xs text-white/70 leading-relaxed">
                    {stat.description}
                  </p>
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
                <SectionLabel>Grown in Nasarawa</SectionLabel>
                <h2
                  className="font-serif font-bold text-dark leading-[1.08] mb-6"
                  style={{ fontSize: "clamp(2rem, 3.5vw, 3rem)" }}
                >
                  One farm. Three crop families. Zero middlemen.
                </h2>
                <p className="font-sans text-sm text-gray-500 leading-relaxed mb-8 max-w-md">
                  Every hectare at Kuyash is managed as part of a single closed-loop system — field crops rotate with vegetables, fruit trees shade the perimeter, and livestock manure feeds back into the beds. What leaves the farm is fresher, cheaper and more traceable than anything that passes through a wholesale market.
                </p>

                {/* three claim bars */}
                <div className="space-y-3">
                  {[
                    {
                      num: "01",
                      title: "Sensor-monitored soil",
                      body: "200+ IoT sensors track moisture and nutrients in real time. Irrigation fires automatically. No guesswork.",
                      accent: "#2d5f3f",
                    },
                    {
                      num: "02",
                      title: "Cold-chain within 24 hours",
                      body: "Produce is harvested, graded and dispatched the same day. Cold-chain vehicles reach Abuja, Kano and Lagos.",
                      accent: "#4a7a5a",
                    },
                    {
                      num: "03",
                      title: "Fully integrated loop",
                      body: "Crop residues feed our livestock. Manure composts back into beds. Nothing leaves the system as waste.",
                      accent: "#1a3d2b",
                    },
                  ].map((item, i) => (
                    <motion.div
                      key={item.num}
                      {...listItem(i * 0.07)}
                      className="flex gap-4 bg-white border border-border rounded-2xl px-5 py-4 hover:border-brand-border transition-colors duration-200"
                    >
                      <div
                        className="shrink-0 w-1 self-stretch rounded-full"
                        style={{ backgroundColor: item.accent }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span
                            className="eyebrow px-2 py-0.5 rounded-full text-white"
                            style={{ backgroundColor: item.accent }}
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
                transition={{ duration: 0.8, delay: 0.15, ease: EASE_ARR }}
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
                  <div className="absolute inset-0 bg-linear-to-t from-dark/60 via-transparent to-transparent" />
                  {/* floating stat badge */}
                  <div className="absolute bottom-5 left-5 right-5">
                    <div className="bg-dark/80 backdrop-blur-md border border-white/10 rounded-xl p-4 flex items-center justify-between">
                      {areaInUse && (
                        <>
                          <div>
                            <p className="eyebrow text-on-dark-label mb-1">Area in use</p>
                            <p className="font-serif font-bold text-white text-2xl leading-none">{areaInUse.amount}</p>
                          </div>
                          <div className="h-10 w-px bg-white/10" />
                        </>
                      )}
                      <div>
                        <p className="eyebrow text-on-dark-label mb-1">Active crop varieties</p>
                        <p className="font-serif font-bold text-white text-2xl leading-none">10</p>
                      </div>
                      <div className="h-10 w-px bg-white/10" />
                      <div>
                        <p className="eyebrow text-on-dark-label mb-1">Harvest to door</p>
                        <p className="font-serif font-bold text-white text-2xl leading-none">24h</p>
                      </div>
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
                    <p className="eyebrow whitespace-nowrap">Year-round</p>
                  </div>
                  <div className="w-px h-12 bg-brand/30" />
                  <div className="bg-white border border-border rounded-full px-3 py-1.5 shadow-sm">
                    <p className="eyebrow text-label whitespace-nowrap">Supply</p>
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
              <SectionLabel>What We Grow</SectionLabel>
              <Heading>10 Crops, One Integrated Farm</Heading>
              <p className="font-sans text-sm text-gray-500 leading-relaxed mt-4 max-w-xl">
                From staple grains and high-value vegetables to permanent fruit orchards — every crop plays a role in the same closed-loop system.
              </p>
            </motion.div>

            {/* category filters */}
            <div className="flex gap-2 flex-wrap mb-8">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`eyebrow px-4 py-2 rounded-full border transition-colors duration-200 ${
                    activeCategory === cat
                      ? "bg-brand border-brand text-white"
                      : "bg-white border-border text-gray-500 hover:border-brand-border hover:text-brand"
                  }`}
                >
                  {cat === "all" ? "All Crops" : CATEGORY_LABELS[cat]}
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
                    onClick={() => setActiveCrop(crop)}
                  />
                ))}
              </div>

              {/* detail panel */}
              <div className="bg-cream border border-border rounded-2xl p-6 lg:sticky lg:top-24">
                <CropDetail crop={activeCrop} />
              </div>
            </div>
          </Container>
        </section>

        {/* ── FARMING PROCESS ──────────────────────────────────────────── */}
        <section className="bg-dark2 py-24 border-b border-dark/40">
          <Container>
            <motion.div className="mb-14" {...fadeUp()}>
              <SectionLabel tone="dark">Seed to Harvest</SectionLabel>
              <Heading className="text-white">How We Grow</Heading>
              <p className="font-sans text-sm text-white/70 leading-relaxed mt-4 max-w-xl">
                Six repeatable stages underpin every crop we produce — from the soil audit that opens each season to the packhouse dispatch that closes it.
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
                    transition={{ duration: 0.45, delay: i * 0.06, ease: EASE_ARR }}
                    className="group flex items-start gap-4 bg-white/5 border border-white/8 hover:border-muted/40 rounded-2xl px-4 sm:px-6 py-5 transition-all duration-200"
                  >
                    <div className="shrink-0 flex flex-col items-center gap-1.5 pt-0.5">
                      <div className="w-10 h-10 rounded-xl bg-brand/20 border border-brand/30 group-hover:bg-brand group-hover:border-brand flex items-center justify-center transition-colors duration-200">
                        <Icon className="w-5 h-5 text-muted group-hover:text-white transition-colors duration-200" />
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

                    <div className="shrink-0 hidden sm:block text-right">
                      <p className="eyebrow text-on-dark-label mb-0.5">
                        Duration
                      </p>
                      <p className="font-sans text-xs font-semibold text-white/70 whitespace-nowrap">
                        {step.duration}
                      </p>
                    </div>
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
                <SectionLabel>Why Kuyash</SectionLabel>
                <Heading>What You Get When You Order From the Farm</Heading>
                <p className="font-sans text-sm text-gray-500 leading-relaxed mt-4 mb-8 max-w-md">
                  Most Nigerian produce travels through three to five intermediaries before it reaches a buyer. We cut that chain entirely — farm to your door, same day.
                </p>
                <div className="space-y-3">
                  {[
                    {
                      icon: Droplets,
                      title: "Drip-irrigated, sensor-guided",
                      body: "Every vegetable block runs on soil-moisture data. Automated valves deliver water precisely when and where the crop needs it — 60% less water than flood methods.",
                    },
                    {
                      icon: Package,
                      title: "Harvested to order, 24-hour delivery",
                      body: "We don't warehouse produce. Your order triggers the harvest. Cold-chain vehicles move from field to door the same day, reaching Abuja and Lagos.",
                    },
                    {
                      icon: Sprout,
                      title: "Certified seed, traceable batches",
                      body: "Every batch carries a field block ID, harvest date and variety. Improved certified seed varieties — selected for Nasarawa's climate and buyer quality standards.",
                    },
                    {
                      icon: BarChart3,
                      title: "Wholesale bulk pricing",
                      body: "Direct purchase from source means no distributor markup. Institutional buyers and food businesses access consistent supply at farm-gate prices.",
                    },
                  ].map((item, i) => {
                    const Icon = item.icon;
                    return (
                      <motion.div
                        key={item.title}
                        {...listItem(i * 0.06)}
                        className="flex gap-4 bg-white border border-border rounded-2xl px-5 py-4 hover:border-brand-border hover:shadow-sm transition-all duration-200"
                      >
                        <div className="shrink-0 w-9 h-9 rounded-xl bg-brand-bg border border-brand-border flex items-center justify-center mt-0.5">
                          <Icon className="w-4 h-4 text-brand" />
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
                transition={{ duration: 0.6, delay: 0.1, ease: EASE_ARR }}
                className="lg:pt-14"
              >
                <div className="grid grid-cols-2 gap-4 mb-6">
                  {[
                    {
                      icon: Droplets,
                      label: "Water Saved",
                      value: "60%",
                      note: "Drip vs flood irrigation",
                    },
                    {
                      icon: Package,
                      label: "Farm-to-Door",
                      value: "24 hrs",
                      note: "Cold-chain from harvest",
                    },
                    {
                      icon: Sprout,
                      label: "Crop Varieties",
                      value: "10",
                      note: "Grains, veg & fruits",
                    },
                    {
                      icon: BarChart3,
                      label: "Sensor Coverage",
                      value: "200+",
                      note: "IoT soil sensors on-farm",
                    },
                  ].map((item, i) => {
                    const Icon = item.icon;
                    return (
                      <motion.div
                        key={item.label}
                        {...listItem(i * 0.07)}
                        className="bg-white border border-border rounded-2xl p-5"
                      >
                        <div className="w-9 h-9 rounded-xl bg-brand-bg border border-brand-border flex items-center justify-center mb-4">
                          <Icon className="w-4 h-4 text-brand" />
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
                      <Cpu className="w-4 h-4 text-white" />
                    </div>
                    <div>
                      <p className="font-serif font-bold text-white text-sm mb-2">
                        The Integrated Cycle
                      </p>
                      <p className="font-sans text-xs text-white/70 leading-relaxed">
                        Crop residues feed our livestock. Livestock manure composts back into vegetable beds. Cassava peels become animal feed. Nothing leaves the system as waste — an integrated loop that cuts input costs and builds soil year on year.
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
              <SectionLabel>From Our Fields</SectionLabel>
              <Heading>The Farm in Colour</Heading>
              <p className="font-sans text-sm text-gray-500 leading-relaxed mt-3 max-w-md">
                Ten crops across three categories — grains, vegetables, fruits — grown together on a single integrated system in Nasarawa State.
              </p>
            </motion.div>

            {/* masonry-style grid: 5 col with two featured large tiles */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 auto-rows-[160px] gap-3">
              {CROPS.slice(0, 10).map((crop, i) => {
                const isFeatured = i === 0 || i === 5;
                return (
                  <motion.button
                    key={crop.id}
                    onClick={() => {
                      setActiveCrop(crop);
                      document
                        .getElementById("crops")
                        ?.scrollIntoView({ behavior: "smooth" });
                    }}
                    {...listItem(i * 0.04)}
                    className={`group relative rounded-2xl overflow-hidden border border-border hover:border-brand-border transition-all duration-300 ${
                      isFeatured ? "lg:row-span-2" : ""
                    }`}
                  >
                    <SitePhoto
                      place={crop.galleryPlace}
                      fill
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      sizes="(max-width:640px) 50vw,(max-width:1024px) 33vw,20vw"
                    />
                    <div className="absolute inset-0 bg-dark/0 group-hover:bg-dark/40 transition-colors duration-300" />
                    <div className="absolute inset-0 flex items-end p-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                      <div>
                        <p className="font-serif font-bold text-white text-sm leading-tight">
                          {crop.name}
                        </p>
                        <p className="eyebrow text-on-dark-label">
                          {CATEGORY_LABELS[crop.category]}
                        </p>
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </Container>
        </section>

        {/* ── CTA ──────────────────────────────────────────────────────── */}
        <section className="relative py-28 overflow-hidden bg-dark">
          {/* background image */}
          <SitePhoto
            place="services.crop-vegetable.cta"
            decorative
            fill
            className="object-cover object-center opacity-25"
          />
          <div className="absolute inset-0 bg-linear-to-br from-dark via-dark/80 to-dark2/60" />

          <div className="relative z-10">
            <Container>
              <div className="max-w-2xl">
                <motion.div {...fadeUp()}>
                  <SectionLabel tone="dark">Ready to Order?</SectionLabel>
                  <h2
                    className="font-serif font-bold text-white leading-[1.06] mb-5"
                    style={{ fontSize: "clamp(2rem, 4vw, 3.4rem)" }}
                  >
                    Fresh from the Field<br />
                    <span className="text-white/70">to Your Door</span>
                  </h2>
                  <p className="font-sans text-white/70 text-sm leading-relaxed max-w-md mb-10">
                    Order directly from the farm — grains, vegetables and fruits harvested to order and cold-chain delivered across Nigeria within 24 hours.
                  </p>
                  <div className="flex flex-col sm:flex-row items-start gap-3">
                    <Link
                      href="/shop/vegetables"
                      className="inline-flex items-center gap-2 bg-brand hover:bg-brand-hover text-white font-semibold text-sm px-7 py-3.5 rounded-full transition-colors duration-200"
                    >
                      Shop Produce <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      href="/contact"
                      className="inline-flex items-center gap-2 border border-white/20 bg-white/5 hover:bg-white/10 text-white font-semibold text-sm px-7 py-3.5 rounded-full backdrop-blur-sm transition-colors duration-200"
                    >
                      Wholesale Enquiry
                    </Link>
                  </div>
                </motion.div>
              </div>
            </Container>
          </div>
        </section>

      </main>
    </>
  );
}
