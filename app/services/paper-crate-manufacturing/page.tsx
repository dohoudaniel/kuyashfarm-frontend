"use client";

import { motion } from "framer-motion";
import { SitePhoto } from "@/components/site-photos/SitePhoto";
import { useSitePhotos } from "@/components/site-photos/SitePhotosContext";
import Link from "next/link";
import {
  ArrowRight,
  ArrowLeft,
  Leaf,
  ShieldCheck,
  Package,
  Handshake,
  Recycle,
} from "lucide-react";
import { ease as EASE } from "@/lib/tokens";
import { Container } from "@/components/ui";
import { useShowcaseRecord } from "@/components/showcase/ShowcaseContext";
import { builtInAt, recordItems, recordSteps } from "@/lib/showcase";

const FADE_UP = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.6, ease: EASE },
} as const;

/* ── Products ── */
const PRODUCTS = [
  {
    label: "Standard Egg Trays",
    sub: "30 Eggs",
    place: "services.paper-crate.products.standard",
  },
  {
    label: "Large Egg Trays",
    sub: "Tray / Flat",
    place: "services.paper-crate.products.large",
  },
  {
    label: "Stackable Trays",
    sub: "60 Eggs",
    place: "services.paper-crate.products.stackable",
  },
  {
    label: "Custom Designs",
    sub: "Available on Request",
    place: "services.paper-crate.products.custom",
  },
];

/* ── 5-step process ── */
const PROCESS_STEPS = [
  {
    num: "1",
    label: "Recycled Paper",
    place: "services.paper-crate.process.recycled-paper",
  },
  {
    num: "2",
    label: "Pulping",
    place: "services.paper-crate.process.pulping",
  },
  {
    num: "3",
    label: "Moulding",
    place: "services.paper-crate.process.moulding",
  },
  {
    num: "4",
    label: "Drying",
    place: "services.paper-crate.process.drying",
  },
  {
    num: "5",
    label: "Finished Crates",
    place: "services.paper-crate.process.finished",
  },
];

/* ── Who we serve ── */
const SERVE_SEGMENTS = [
  {
    label: "Poultry Farms",
    place: "services.paper-crate.serve.poultry-farms",
  },
  {
    label: "Egg Distributors",
    place: "services.paper-crate.serve.distributors",
  },
  {
    label: "Wholesale Buyers",
    place: "services.paper-crate.serve.wholesale",
  },
  {
    label: "Retailers",
    place: "services.paper-crate.serve.retailers",
  },
];

/* ── Why choose us ── */
const WHY_VALUES = [
  { icon: ShieldCheck, label: "Premium Quality" },
  { icon: Package,     label: "Reliable Supply" },
  { icon: Recycle,     label: "Eco-Conscious Solutions" },
  { icon: Handshake,   label: "Long-Term Partnership" },
];

export default function PaperCrateManufacturingPage() {
  // A published record replaces the hero's words and picture, the process
  // strip (titles only; the strip has no room for a step's text) and the
  // products; the rest of the page stays as built (CMS-7).
  const record = useShowcaseRecord();
  const photo = useSitePhotos();
  const processSteps = recordSteps(record, PROCESS_STEPS, (step, i) => ({
    num: String(i + 1),
    label: step.title,
    place: builtInAt(PROCESS_STEPS, i)!.place,
  }));
  const products = recordItems<(typeof PRODUCTS)[number] & { image?: string | null }>(record, PRODUCTS, (item, i) => ({
    label: item.name,
    sub: "",
    place: builtInAt(PRODUCTS, i)!.place,
    image: item.image,
  }));

  return (
    <>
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
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, ease: EASE }}
              className="relative min-h-[360px] lg:min-h-0 overflow-hidden order-2 lg:order-1"
            >
              <SitePhoto
                place="services.paper-crate.hero"
                override={record?.hero_image}
                fill
                priority
                className="object-cover object-center"
                sizes="(max-width:1024px) 100vw, 54vw"
              />
              {/* right-edge blend into dark panel */}
              <div className="absolute inset-0 bg-linear-to-r from-transparent via-transparent to-cream/60 lg:to-cream/40" />
              {/* subtle bottom fade */}
              <div className="absolute inset-0 bg-linear-to-t from-dark/20 via-transparent to-transparent" />
              {/* product spec badge */}
              <motion.div
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.65, ease: EASE }}
                className="absolute top-1/2 -translate-y-1/2 left-6 z-10 hidden lg:block"
              >
                <div className="bg-dark/85 backdrop-blur-sm border border-white/10 rounded-2xl px-5 py-4">
                  <p className="font-serif font-bold text-gold text-xl leading-none mb-0.5">30-egg</p>
                  <p className="font-mono text-caption uppercase tracking-[0.15em] text-white/70">Standard Tray</p>
                </div>
              </motion.div>
              {/* recycled label */}
              <div className="absolute bottom-6 left-6 z-10">
                <span className="inline-flex items-center gap-1.5 font-mono text-caption uppercase tracking-[0.18em] text-white/60 bg-dark/50 backdrop-blur-sm px-3 py-1.5 rounded-full border border-white/10">
                  <Recycle className="w-3 h-3" /> 100% Recycled Paper
                </span>
              </div>
            </motion.div>

            {/* RIGHT — dark editorial text column */}
            <div
              className="relative z-10 flex flex-col justify-center px-6 sm:px-10 lg:px-12 py-28 lg:py-20 order-1 lg:order-2"
              style={{ background: "linear-gradient(160deg, #1a3d2b 0%, #0d1a12 50%, #080f0a 100%)" }}
            >
              {/* back nav */}
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: EASE }}
                className="mb-10"
              >
                <Link
                  href="/#services"
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 font-sans text-sm text-white backdrop-blur-md hover:bg-white/10 transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" /> All Services
                </Link>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 32 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.85, delay: 0.1, ease: EASE }}
              >
                <p className="font-mono text-caption uppercase tracking-[0.3em] text-muted mb-5">
                  Paper Crate Manufacturing · Kuyash Integrated Farm Ltd
                </p>
                <h1
                  className="font-serif font-bold text-white leading-[1.03] mb-6"
                  style={{ fontSize: "clamp(2.2rem, 3.8vw, 3.6rem)" }}
                >
                  {record ? (
                    record.title
                  ) : (
                    <>
                      Protecting Every Egg.<br />
                      <span className="text-gold">Packaging a Better Future.</span>
                    </>
                  )}
                </h1>
                <p
                  className="font-sans text-white/60 leading-[1.85] mb-10 max-w-sm"
                  style={{ fontSize: "clamp(0.875rem, 1.1vw, 1rem)" }}
                >
                  {record?.summary ||
                    "We manufacture quality molded-paper egg crates designed to support poultry farms, egg distributors, and businesses across the egg supply chain."}
                </p>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/contact"
                    className="inline-flex items-center gap-2 bg-brand hover:bg-brand/90 text-white font-semibold text-sm px-6 py-3.5 rounded-full transition-colors duration-200"
                  >
                    Explore Our Products <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/contact"
                    className="inline-flex items-center gap-2 border border-white/25 bg-white/5 hover:bg-white/10 text-white font-semibold text-sm px-6 py-3.5 rounded-full backdrop-blur-sm transition-colors duration-200"
                  >
                    Request a Bulk Quote
                  </Link>
                </div>

                {/* specific trust claims replacing generic badges */}
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.5, ease: EASE }}
                  className="mt-10 flex flex-wrap gap-5 border-t border-white/10 pt-8"
                >
                  {[
                    { icon: Leaf,        label: "Made from 100% Recycled Paper" },
                    { icon: ShieldCheck, label: "30-egg standard tray fit" },
                    { icon: Package,     label: "Bulk supply, Nasarawa + nationwide" },
                  ].map((badge, i) => {
                      const Icon = badge.icon;
                      return (
                        <div key={i} className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-white/8 border border-white/15 flex items-center justify-center">
                            <Icon className="w-3.5 h-3.5 text-gold" />
                          </div>
                          <span className="font-sans text-xs font-medium text-white/60">{badge.label}</span>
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
                <p className="font-mono text-caption uppercase tracking-[0.25em] text-brand mb-3">
                  About Kuyash
                </p>
                <h2
                  className="font-serif font-bold text-dark leading-[1.07] mb-5"
                  style={{ fontSize: "clamp(1.6rem, 2.5vw, 2.2rem)" }}
                >
                  A Modern Manufacturing Solution for the Egg Industry
                </h2>
                <p className="font-sans text-sm text-body leading-relaxed mb-6 max-w-prose">
                  Kuyash Paper Crate Manufacturing is a dedicated department of Kuyash Integrated
                  Farm Ltd, producing high-quality paper crates that keep eggs safe, fresh and
                  well-presented. Turning waste paper into reliable packaging at scale.
                </p>
                <Link
                  href="/about"
                  className="inline-flex items-center gap-2 bg-brand hover:bg-brand/90 text-white font-semibold text-sm px-5 py-3 rounded-full w-fit transition-colors duration-200"
                >
                  Learn More About Us <ArrowRight className="h-4 w-4" />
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
                  <Recycle className="w-6 h-6 text-brand" />
                </div>
                <div>
                  <p className="font-serif font-bold text-dark text-lg mb-2">Sustainable Packaging</p>
                  <p className="font-sans text-sm text-body leading-relaxed">
                    Turning recycled paper into reliable packaging for a greener tomorrow.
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
                <p className="font-mono text-caption uppercase tracking-[0.25em] text-brand mb-3">
                  Our Process
                </p>
                <h2
                  className="font-serif font-bold text-dark leading-[1.06] mb-5"
                  style={{ fontSize: "clamp(1.7rem, 2.8vw, 2.4rem)" }}
                >
                  From Paper to Premium Egg Crates
                </h2>
                <p className="font-sans text-sm text-body leading-relaxed mb-8 max-w-sm">
                  A streamlined, efficient process that guarantees strength, quality and
                  consistency in every crate — from raw material intake to finished product.
                </p>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 bg-brand hover:bg-brand/90 text-white font-semibold text-sm px-5 py-3 rounded-full w-fit transition-colors duration-200"
                >
                  Discover Our Process <ArrowRight className="h-4 w-4" />
                </Link>
              </motion.div>

              {/* Right — 5-step horizontal flow */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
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
                      <ArrowRight className="w-4 h-4 text-brand/40 shrink-0 mb-5" />
                    )}
                  </div>
                ))}
              </motion.div>

            </div>
          </Container>
        </section>

        {/* ══════════════════════════════════════
            PRODUCTS — left: text | right: 4-product grid
        ══════════════════════════════════════ */}
        <section className="bg-white py-20 border-b border-border">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-14 items-center">

              {/* Left — text */}
              <motion.div {...FADE_UP}>
                <p className="font-mono text-caption uppercase tracking-[0.25em] text-brand mb-3">
                  Our Products
                </p>
                <h2
                  className="font-serif font-bold text-dark leading-[1.06] mb-5"
                  style={{ fontSize: "clamp(1.7rem, 2.8vw, 2.4rem)" }}
                >
                  High-Quality Paper Egg Crates
                </h2>
                <p className="font-sans text-sm text-body leading-relaxed mb-8 max-w-sm">
                  Durable, reliable and cost-effective egg crates for farms, distributors
                  and retailers — in standard and custom configurations.
                </p>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 bg-brand hover:bg-brand/90 text-white font-semibold text-sm px-5 py-3 rounded-full w-fit transition-colors duration-200"
                >
                  View All Products <ArrowRight className="h-4 w-4" />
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
                      <p className="font-sans text-xs font-semibold text-dark leading-tight">{product.label}</p>
                      <p className="font-mono text-caption text-muted mt-0.5">{product.sub}</p>
                    </div>
                  </motion.div>
                ))}
              </div>

            </div>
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
                <p className="font-mono text-caption uppercase tracking-[0.25em] text-brand-border mb-4">
                  Why Choose Kuyash
                </p>
                <h2
                  className="font-serif font-bold text-white leading-[1.06] mb-5"
                  style={{ fontSize: "clamp(1.8rem, 3vw, 2.6rem)" }}
                >
                  Your Trusted Partner in Paper Packaging
                </h2>
                <p className="font-sans text-sm text-white/70 leading-relaxed max-w-xs mb-8">
                  We combine innovation, quality and sustainability to deliver packaging
                  solutions you can rely on.
                </p>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 border border-brand-border bg-brand-bg/10 hover:bg-brand-bg/20 text-gold font-semibold text-sm px-5 py-3 rounded-full transition-colors duration-200"
                >
                  Partner With Us <ArrowRight className="h-4 w-4" />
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
                        <Icon className="w-5 h-5 text-brand" style={{ color: "#7ec69a" }} />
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
                <p className="font-mono text-caption uppercase tracking-[0.25em] text-brand mb-3">
                  Who We Serve
                </p>
                <h2
                  className="font-serif font-bold text-dark leading-[1.06] mb-5"
                  style={{ fontSize: "clamp(1.7rem, 2.8vw, 2.4rem)" }}
                >
                  Supporting Growth Across the Egg Industry
                </h2>
                <p className="font-sans text-sm text-body leading-relaxed max-w-sm">
                  We supply poultry farms, egg distributors, wholesalers and retailers with
                  crates built to protect product and present it well at every point of the supply chain.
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
                    Ready to Place a Bulk Order?
                  </h2>
                  <p className="font-sans text-sm text-white/70">
                    Contact our team today for a competitive quote and reliable supply.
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
                    href="/contact"
                    className="inline-flex items-center gap-2 bg-white hover:bg-cream text-brand font-semibold text-sm px-7 py-3.5 rounded-full transition-colors duration-200"
                  >
                    Contact Us <ArrowRight className="h-4 w-4" />
                  </Link>
                </motion.div>
              </div>
            </Container>
          </div>
        </section>

      </main>
    </>
  );
}
