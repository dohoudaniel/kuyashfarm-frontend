"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, FlaskConical, Layers, Thermometer, PackageCheck } from "lucide-react";
import { ease as EASE, fadeUp as _fadeUp } from "@/lib/tokens";
import { Button, Container, SectionLabel } from "@/components/ui";
import { useShowcaseRecord } from "@/components/showcase/ShowcaseContext";
import { builtInAt, recordStats, recordSteps } from "@/lib/showcase";

const fadeUp = (delay = 0) => _fadeUp(delay);

/* ─── Data ──────────────────────────────────────────────────────── */

const PROCESS_STEPS = [
  {
    num: "01",
    label: "Sorting & Cleaning",
    icon: Layers,
    desc: "Only mature, uniform groundnuts sourced from our farm enter the line. Foreign matter, shrivelled kernels and aflatoxin-risk batches are removed before processing begins.",
  },
  {
    num: "02",
    label: "Cold-Press Extraction",
    icon: Thermometer,
    desc: "Mechanical cold-pressing extracts oil without heat or solvents — preserving natural flavour compounds, vitamin E and polyunsaturated fatty acids that high-heat refining destroys.",
  },
  {
    num: "03",
    label: "Natural Filtration",
    icon: FlaskConical,
    desc: "Oil is passed through gravity and pressure filters to achieve clarity and remove fine particulates. No bleaching earth, deodorising chemicals or artificial clarifiers are used.",
  },
  {
    num: "04",
    label: "Lab-Tested Packaging",
    icon: PackageCheck,
    desc: "Each batch is tested for free fatty acid content, peroxide value, moisture and colour before sealing in food-grade containers. Batch numbers are printed on every unit.",
  },
];

const SPECS = [
  { label: "Extraction method", value: "Cold-press mechanical" },
  { label: "FFA content", value: "< 0.5%" },
  { label: "Peroxide value", value: "< 2 meq O₂/kg" },
  { label: "Moisture", value: "< 0.1%" },
  { label: "Smoke point", value: "~232 °C" },
  { label: "Shelf life", value: "18 months sealed" },
];

/* ─── Page ──────────────────────────────────────────────────────── */

export default function GroundnutOilPage() {
  // A published record replaces the hero's words and picture, the spec strip
  // and the process; the rest of the page stays as built (CMS-7).
  const record = useShowcaseRecord();
  const specs = recordStats(record, SPECS, (stat) => ({ label: stat.label, value: stat.value }));
  const processSteps = recordSteps(record, PROCESS_STEPS, (step, i) => ({
    num: String(i + 1).padStart(2, "0"),
    label: step.title,
    icon: builtInAt(PROCESS_STEPS, i)!.icon,
    desc: step.text,
  }));

  return (
    <>
      <main>

        {/* ══ HERO — dark, editorial, product-first ══════════════════ */}
        <section className="relative min-h-[85vh] flex items-end overflow-hidden bg-dark">

          {/* background image — farm field at golden hour */}
          <Image
            src={record?.hero_image ?? "/images/stock/wheat-field-sunset.webp"}
            alt=""
            fill
            className="object-cover object-center opacity-30"
            priority
          />

          {/* left-side vertical label */}
          <div className="absolute left-6 top-1/2 -translate-y-1/2 hidden lg:flex flex-col items-center gap-3">
            <div className="w-px h-16 bg-white/20" />
            <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-white/70 [writing-mode:vertical-rl] rotate-180">
              Kuyash · Nasarawa State
            </p>
            <div className="w-px h-16 bg-white/20" />
          </div>

          <Container className="relative pb-20 pt-32">
            <div className="max-w-2xl">
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: EASE }}
              >
                <SectionLabel className="text-white/70 border-white/15">Cold-Press Production</SectionLabel>
                <h1
                  className="mt-5 mb-6 font-serif font-bold text-white leading-[1.03]"
                  style={{ fontSize: "clamp(3rem, 6vw, 5rem)" }}
                >
                  {record ? (
                    record.title
                  ) : (
                    <>
                      Groundnut Oil.<br />
                      <span className="text-gold">Nothing Else.</span>
                    </>
                  )}
                </h1>
                <p className="mb-10 font-sans text-sm leading-relaxed max-w-md text-white/60">
                  {record?.summary ||
                    "Cold-pressed from farm-grown groundnuts. No solvents, no heat treatment, no additives. Every bottle carries a batch number traceable to the nuts it was pressed from."}
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.2, ease: EASE }}
                className="flex flex-wrap gap-3"
              >
                <Button href="/contact" variant="gold" size="sm">
                  Request Wholesale Pricing <ArrowRight className="h-4 w-4" />
                </Button>
                <a
                  href="#process"
                  className="inline-flex items-center gap-2 font-sans text-sm font-semibold text-white/70 border border-white/20 rounded-full px-5 py-2.5 hover:border-white/40 hover:text-white transition-all duration-200"
                >
                  See How It&apos;s Made
                </a>
              </motion.div>
            </div>

            {/* product spec strip */}
            <motion.div
              {...fadeUp(0.35)}
              className="mt-16 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px border border-white/10 rounded-2xl overflow-hidden"
            >
              {specs.map((s) => (
                <div key={s.label} className="bg-white/5 backdrop-blur-sm px-4 py-4">
                  <p className="font-mono text-[9px] uppercase tracking-widest text-white/70 mb-1">{s.label}</p>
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
                <SectionLabel>How It&apos;s Made</SectionLabel>
                <h2
                  className="mt-4 font-serif font-bold text-dark leading-[1.05]"
                  style={{ fontSize: "clamp(2rem, 3.5vw, 3rem)" }}
                >
                  Four steps from<br />groundnut to bottle.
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
                        <Icon className="w-6 h-6 text-gold" />
                        <span className="absolute -top-2.5 -right-2.5 font-mono text-[9px] font-bold bg-brand text-white rounded-full w-5 h-5 flex items-center justify-center">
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
              <Image
                src="/images/stock/unsplash-1474979266404-7eaacbcd87c5.webp"
                alt="Cold-pressed groundnut oil — amber, unrefined"
                fill
                className="object-cover object-center"
              />
              {/* overlay badge */}
              <div className="absolute bottom-6 left-6">
                <div className="inline-flex items-center gap-2 bg-dark/70 backdrop-blur-md border border-white/10 rounded-xl px-4 py-3">
                  <div className="w-2 h-2 rounded-full bg-gold shrink-0" />
                  <p className="font-mono text-[10px] uppercase tracking-widest text-white">
                    Cold-Pressed · Additive-Free · Batch-Traced
                  </p>
                </div>
              </div>
            </div>

            {/* right — narrative */}
            <div className="flex flex-col justify-center px-8 py-16 md:px-14 lg:px-16 bg-white">
              <motion.div {...fadeUp(0)}>
                <SectionLabel>The Product</SectionLabel>
                <h2
                  className="mt-4 mb-5 font-serif font-bold text-dark leading-[1.04]"
                  style={{ fontSize: "clamp(2rem, 3vw, 2.6rem)" }}
                >
                  Pure Goodness.<br />Real Value.
                </h2>
                <p className="mb-8 font-sans text-sm leading-relaxed text-gray-600 max-w-sm">
                  Most groundnut oil on the Nigerian market is solvent-extracted and refined with high heat — a process that strips flavour and degrades nutrients to extend shelf life. Ours isn&apos;t.
                </p>
                <p className="mb-10 font-sans text-sm leading-relaxed text-gray-600 max-w-sm">
                  Cold-pressing keeps the natural nutty aroma, vitamin E content and healthy fat profile intact. It costs more to make and it shows in the taste.
                </p>

                {/* differentiation checklist */}
                <div className="space-y-3">
                  {[
                    "No solvent extraction — purely mechanical",
                    "No bleaching, deodorising or hydrogenation",
                    "No preservatives or artificial additives",
                    "SON-compliant facility, batch-tested output",
                    "Available in 1L, 5L, 25L and drum quantities",
                  ].map((item, i) => (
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
                  <SectionLabel>Quality Standards</SectionLabel>
                  <h2
                    className="mt-4 font-serif font-bold text-dark leading-[1.05]"
                    style={{ fontSize: "clamp(1.8rem, 3vw, 2.4rem)" }}
                  >
                    How We Guarantee Purity
                  </h2>
                </motion.div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {[
                    {
                      badge: "SON Certified",
                      title: "Standards Organisation of Nigeria",
                      desc: "Our production process and product specifications comply with SON quality standards for edible vegetable oils.",
                    },
                    {
                      badge: "Cold-Press Only",
                      title: "No Heat. No Solvents.",
                      desc: "Mechanical pressing without chemicals or high heat. Natural nutrients and flavour compounds are preserved.",
                    },
                    {
                      badge: "Lab Tested",
                      title: "Every Batch Tested",
                      desc: "FFA content, peroxide value, moisture and colour checked before packaging. Certificates available on request.",
                    },
                    {
                      badge: "Zero Additives",
                      title: "Additive-Free",
                      desc: "No preservatives, colourants or flavour enhancers. Pure groundnut oil from our farm to your facility.",
                    },
                    {
                      badge: "GMP Compliant",
                      title: "Hygienic Facility",
                      desc: "Good Manufacturing Practice guidelines for food safety, hygiene and traceability throughout production.",
                    },
                    {
                      badge: "Known Origins",
                      title: "Traceable Sourcing",
                      desc: "Every batch traced to our farm or verified partner farms, with batch numbers printed on every unit.",
                    },
                  ].map((item, i) => (
                    <motion.div
                      key={item.badge}
                      {...fadeUp(i * 0.06)}
                      className="rounded-2xl border border-border p-5 bg-white hover:border-brand-border hover:shadow-sm transition-all duration-200"
                    >
                      <span className="inline-block mb-3 rounded-full bg-brand-bg px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-brand">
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
                    <p className="font-mono text-[9px] uppercase tracking-widest text-white/70 mb-3">For Buyers</p>
                    <p className="font-serif font-bold text-white text-lg mb-3 leading-snug">
                      Need a Certificate of Analysis?
                    </p>
                    <p className="font-sans text-white/70 text-sm leading-relaxed mb-6">
                      We provide batch test reports for all commercial orders on request. Contact us with your order reference.
                    </p>
                    <Button href="/contact" variant="gold" size="sm" className="w-full justify-center">
                      Request a CoA <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="rounded-2xl border border-border p-6 bg-white">
                    <p className="font-mono text-[9px] uppercase tracking-widest text-muted mb-3">Packaging Options</p>
                    <div className="space-y-2.5">
                      {[
                        { size: "1 L", use: "Retail / household" },
                        { size: "5 L",   use: "Small commercial kitchen" },
                        { size: "25 L",  use: "Food service & bakeries" },
                        { size: "Drum",  use: "Industrial / bulk orders" },
                      ].map((p) => (
                        <div key={p.size} className="flex items-center justify-between py-2 border-b border-border last:border-0">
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

        {/* ══ SECTION 5: PARTNER CTA ═══════════════════════════════ */}
        <section className="relative py-28 overflow-hidden bg-dark">
          <Image
            src="/images/stock/wheat-field-sunset.webp"
            alt=""
            fill
            className="object-cover object-center opacity-20"
          />
          <Container className="relative">
            <div className="max-w-2xl">
              <motion.div {...fadeUp(0)}>
                <SectionLabel className="text-white/70 border-white/15">Wholesale & Partnership</SectionLabel>
                <h2
                  className="mt-5 mb-5 font-serif font-bold text-white leading-[1.04]"
                  style={{ fontSize: "clamp(2.2rem, 4vw, 3.5rem)" }}
                >
                  Looking for a reliable<br />cooking oil supplier?
                </h2>
                <p className="mb-8 font-sans text-sm leading-relaxed text-white/60 max-w-md">
                  We supply cold-pressed groundnut oil to restaurants, food manufacturers, bakeries and distributors across Nigeria. Volume pricing and regular supply contracts available.
                </p>
                <div className="flex flex-wrap gap-3">
                  <Button href="/contact" variant="gold" size="sm">
                    Talk to Our Sales Team <ArrowRight className="h-4 w-4" />
                  </Button>
                  <Link
                    href="/shop"
                    className="inline-flex items-center gap-2 font-sans text-sm font-semibold text-white/70 border border-white/20 rounded-full px-5 py-2.5 hover:border-white/40 hover:text-white transition-all duration-200"
                  >
                    Browse the Shop
                  </Link>
                </div>
              </motion.div>
            </div>
          </Container>
        </section>

      </main>
    </>
  );
}
