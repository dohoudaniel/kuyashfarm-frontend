"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { ArrowRight, BookOpen, Users, MapPin } from "lucide-react";
import { ease as EASE } from "@/lib/tokens";
import { Container } from "@/components/ui";
import { SitePhoto } from "@/components/site-photos/SitePhoto";
import { useStoreConfig } from "@/components/contact/StoreConfigContext";
import { farmFacts, sizedFarm } from "@/lib/facts";

/*
  Academy hero — human-centred educational composition.
  Right side: editorial photograph of training/education in action.
  Left side: headline + programmes + single CTA.
  All colours are Kuyash brand tokens only — no off-brand cyan/green/purple.
*/

export function AcademyHero() {
  // The farm's size from the facts staff fill in (HN-5). Without it, the copy
  // names the place and no number, and the size badge is not shown.
  const facts = farmFacts(useStoreConfig());
  const farm = sizedFarm(facts, "working farm");
  const PROGRAM_CARDS = [
    { icon: BookOpen, label: "Practical Farming", sub: "On-farm learning, all disciplines" },
    { icon: Users,    label: "Agribusiness",      sub: "Value chain, marketing & finance" },
    {
      icon: MapPin,
      label: "Nasarawa Campus",
      sub: facts.farmSizeAdjective ? `${facts.farmSizeAdjective} working farm` : "Working farm in Uke Karu",
    },
  ];
  return (
    <section className="relative bg-dark overflow-hidden min-h-screen">
      {/* Subtle brand glow — using only brand tokens */}
      <div className="absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full bg-brand/15 blur-[140px] z-0 pointer-events-none" />
      <div className="absolute -bottom-20 right-0 w-[400px] h-[400px] rounded-full bg-muted/10 blur-[100px] z-0 pointer-events-none" />

      {/* Content grid */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 min-h-screen">

        {/* LEFT — headline + programme cards */}
        <div className="flex flex-col justify-center px-6 sm:px-10 lg:px-16 pt-28 pb-16 lg:py-0">
          <motion.h1
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE }}
            className="font-serif font-bold text-white leading-[1.05]"
            style={{ fontSize: "clamp(2.8rem, 5vw, 5rem)" }}
          >
            Building
            <br />
            Africa&apos;s Next
            <br />
            <span className="text-gold">Generation</span>
            <br />
            of Farmers.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2, ease: EASE }}
            className="mt-6 text-white/70 leading-relaxed font-sans max-w-md"
            style={{ fontSize: "clamp(0.9rem, 1.2vw, 1.1rem)" }}
          >
            Practical agricultural education on our {farm} in Uke Karu, Nasarawa State — from crop production and agribusiness to fisheries and livestock management.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.35, ease: EASE }}
            className="mt-10 flex flex-wrap gap-4"
          >
            <Link
              href="/academy/programs"
              className="group inline-flex items-center gap-3 bg-brand text-white font-semibold px-7 py-3.5 rounded-full hover:bg-brand-hover transition-all duration-300 text-sm"
            >
              Explore Programs
              <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </motion.div>

          {/* Programme cards — brand colours only */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5, ease: EASE }}
            className="mt-12 flex flex-col gap-3"
          >
            {PROGRAM_CARDS.map((card, i) => {
              const Icon = card.icon;
              return (
                <motion.div
                  key={card.label}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5, delay: 0.6 + i * 0.1, ease: EASE }}
                  className="flex items-center gap-3 bg-white/5 border border-white/8 backdrop-blur-sm rounded-xl px-4 py-3 max-w-xs"
                >
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-brand/20 border border-brand-border/30">
                    <Icon className="w-4 h-4 text-muted" />
                  </div>
                  <div>
                    <p className="text-white text-xs font-semibold leading-tight">{card.label}</p>
                    <p className="text-white/70 text-caption mt-0.5">{card.sub}</p>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        </div>

        {/* RIGHT — editorial photograph */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.9, delay: 0.15, ease: EASE }}
          className="relative min-h-[400px] lg:min-h-0 overflow-hidden"
        >
          <SitePhoto
            place="academy.hero"
            fill
            priority
            className="object-cover object-center"
            sizes="(max-width:1024px) 100vw, 50vw"
          />
          {/* left-edge blend into dark */}
          <div className="absolute inset-0 bg-linear-to-r from-dark/80 via-dark/20 to-transparent" />
          <div className="absolute inset-0 bg-linear-to-t from-dark/60 via-transparent to-dark/20" />

          {/* The farm's size, only when staff have set it (HN-5). */}
          {facts.farmSize && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.65, ease: EASE }}
            className="absolute top-10 right-6 z-10 bg-gold rounded-2xl px-5 py-4 shadow-xl"
          >
            <p className="font-serif text-dark2 text-2xl font-bold leading-none">{facts.farmSize.amount}</p>
            <p className="text-dark2 text-xs mt-0.5 font-sans">Working farm campus</p>
          </motion.div>
          )}

          {/* Enrollment badge — brand colours only */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.75, ease: EASE }}
            className="absolute bottom-10 right-6 z-10 bg-dark/90 border border-brand-border/40 backdrop-blur-md rounded-2xl px-5 py-4"
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2 h-2 rounded-full bg-muted animate-pulse" />
              <span className="text-on-dark-label text-xs font-medium">Open enrolment</span>
            </div>
            <p className="text-white font-semibold text-sm">Next cohort: 2026</p>
          </motion.div>
        </motion.div>
      </div>

      {/* Scroll cue */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-2">
        <div className="w-px h-10 bg-linear-to-b from-transparent to-white/20" />
        <span className="eyebrow text-on-dark-label">Scroll</span>
      </div>
    </section>
  );
}
